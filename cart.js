document.addEventListener('DOMContentLoaded', function () {
  const STORAGE_KEY = 'funkee_cart_v1';
  let cart = [];

  try {
    cart = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(cart)) cart = [];
  } catch (e) {
    cart = [];
  }

  const currentPrices = new Map(
    Array.from(document.querySelectorAll('.add-to-cart-btn'), (button) => [
      button.dataset.id,
      Number(button.dataset.price)
    ])
  );
  cart.forEach((item) => {
    const currentPrice = currentPrices.get(item.id);
    if (currentPrice !== undefined) item.price = currentPrice;
  });

  // Cart & Order DOM elements
  const cartCountEl = document.getElementById('cart-count');
  const cartItemsContainers = [
    document.getElementById('cart-items-container'),
    document.getElementById('order-cart-items-container')
  ].filter(Boolean);
  const cartTotalEls = [
    document.getElementById('cart-total'),
    document.getElementById('order-cart-total')
  ].filter(Boolean);
  const clearCartBtns = document.querySelectorAll('#clear-cart-btn, .clear-cart-btn');
  const orderForm = document.getElementById('order-form');
  const orderConfirmation = document.getElementById('order-confirmation');

  function formatYen(amount) {
    const num = Number(amount) || 0;
    return `${Math.round(num).toLocaleString('ja-JP')}円`;
  }

  function saveAndRender() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    renderCart();
  }

  function renderCart() {
    const totalQty = cart.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
    const totalPrice = cart.reduce(
      (sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0),
      0
    );

    if (cartCountEl) {
      cartCountEl.textContent = totalQty;
    }
    cartTotalEls.forEach((element) => {
      element.textContent = formatYen(totalPrice);
    });

    const itemsHtml = cart.length === 0
      ? '<p class="text-muted mb-0">カートに商品は入っていません。</p>'
      : cart.map(
          (item, idx) => `
        <div class="d-flex justify-content-between align-items-center py-2 border-bottom">
          <div>
            <strong>${item.name}</strong>
            <div class="small text-muted">${formatYen(item.price)} / 個</div>
          </div>
          <div class="d-flex align-items-center">
            <button type="button" class="btn btn-sm btn-outline-secondary qty-dec" data-idx="${idx}">-</button>
            <span class="mx-2">${item.qty}</span>
            <button type="button" class="btn btn-sm btn-outline-secondary qty-inc" data-idx="${idx}">+</button>
            <button type="button" class="btn btn-sm btn-link text-danger ml-2 qty-rem" data-idx="${idx}">削除</button>
          </div>
        </div>
      `
      )
      .join('');
    cartItemsContainers.forEach((element) => {
      element.innerHTML = itemsHtml;
    });
  }

  // Add item to cart when clicking a menu item's cart button
  document.querySelectorAll('.add-to-cart-btn').forEach((btn) => {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      const id = this.getAttribute('data-id');
      const name = this.getAttribute('data-name');
      const price = parseFloat(this.getAttribute('data-price')) || 0;

      if (!id || !name) return;

      const existing = cart.find((item) => item.id === id);
      if (existing) {
        existing.qty += 1;
        existing.price = price;
      } else {
        cart.push({ id, name, price, qty: 1 });
      }
      saveAndRender();
    });
  });

  // Quantity controls and remove button inside modal
  cartItemsContainers.forEach((container) => {
    container.addEventListener('click', function (e) {
      const target = e.target.closest('button');
      if (!target) return;

      const idx = parseInt(target.getAttribute('data-idx'), 10);
      if (Number.isNaN(idx) || !cart[idx]) return;

      if (target.classList.contains('qty-inc')) {
        cart[idx].qty += 1;
      } else if (target.classList.contains('qty-dec')) {
        cart[idx].qty -= 1;
        if (cart[idx].qty <= 0) cart.splice(idx, 1);
      } else if (target.classList.contains('qty-rem')) {
        cart.splice(idx, 1);
      }
      saveAndRender();
    });
  });

  // Clear entire cart
  clearCartBtns.forEach((button) => {
    button.addEventListener('click', function () {
      cart = [];
      saveAndRender();
    });
  });

  // Submit order to /api/orders (with fallback if backend is not running)
  if (orderForm) {
    orderForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (cart.length === 0) {
        alert('注文する前にカートに商品を追加してください。');
        return;
      }

      const submitBtn = orderForm.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      const totalAmount = cart.reduce(
        (sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 0),
        0
      );

      const payload = {
        customer: {
          name: document.getElementById('customer-name').value.trim(),
          phone: document.getElementById('customer-phone').value.trim(),
          address: document.getElementById('customer-address').value.trim()
        },
        items: cart.map((item) => ({ id: item.id, name: item.name, price: item.price, qty: item.qty }))
      };

      try {
        let data;
        try {
          const res = await fetch('/api/orders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (!res.ok) {
            throw new Error('Server error');
          }
          data = await res.json();
        } catch (_apiErr) {
          // Fallback for frontend-only / static preview
          data = {
            orderId: 'LOCAL-' + Date.now().toString().slice(-6),
            total: totalAmount
          };
        }

        cart = [];
        saveAndRender();
        orderForm.reset();

        if (orderConfirmation) {
          orderConfirmation.textContent = `注文が完了しました！注文番号: #${data.orderId} / 合計: ${formatYen(data.total ?? totalAmount)}`;
          orderConfirmation.classList.remove('d-none');
        }
      } catch (err) {
        alert('注文処理に失敗しました: ' + err.message);
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  renderCart();
});