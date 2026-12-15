document.addEventListener('DOMContentLoaded', function () {
  const bookForm = document.getElementById('book-table-form');
  if (!bookForm) return;

  const confirmation = document.getElementById('book-confirmation');
  const dateInput = document.getElementById('book-date');
  const submitButton = bookForm.querySelector('button[type="submit"]');
  const isLocalPreview = ['localhost', '127.0.0.1'].includes(window.location.hostname)
    && window.location.port !== '3000';
  const bookingEndpoint = isLocalPreview
    ? 'http://localhost:3000/api/bookings'
    : '/api/bookings';

  if (dateInput) {
    const today = new Date();
    today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    dateInput.min = today.toISOString().slice(0, 10);
  }

  bookForm.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (submitButton) submitButton.disabled = true;
    if (confirmation) {
      confirmation.classList.add('d-none');
      confirmation.classList.remove('alert-danger');
      confirmation.classList.add('alert-success');
    }

    const payload = {
      name: document.getElementById('book-name').value.trim(),
      phone: document.getElementById('book-phone').value.trim(),
      email: document.getElementById('book-email').value.trim(),
      persons: document.getElementById('book-persons').value,
      date: document.getElementById('book-date').value
    };

    try {
      const response = await fetch(bookingEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!(response.headers.get('content-type') || '').includes('application/json')) {
        throw new Error('予約サーバーから正しい応答がありません。npm start を実行し、http://localhost:3000 から開いてください。');
      }

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || '予約を登録できませんでした。');
      }

      if (!result.bookingId) {
        throw new Error('予約番号を受け取れませんでした。');
      }

      bookForm.reset();
      if (window.jQuery && jQuery.fn && jQuery.fn.niceSelect) {
        jQuery('#book-persons').niceSelect('update');
      }

      if (confirmation) {
        confirmation.textContent = `席の予約が完了しました！予約番号: #${result.bookingId}（${result.persons}名 / ${result.date}）`;
        confirmation.classList.remove('d-none');
      }
    } catch (error) {
      const message = error instanceof TypeError
        ? '予約サーバーに接続できません。プロジェクトフォルダーで npm start を実行してください。'
        : error.message;
      if (confirmation) {
        confirmation.textContent = `予約に失敗しました: ${message}`;
        confirmation.classList.remove('d-none', 'alert-success');
        confirmation.classList.add('alert-danger');
      } else {
        alert(`予約に失敗しました: ${message}`);
      }
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
});
