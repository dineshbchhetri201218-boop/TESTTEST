// 現在の年を表示（要素が存在する場合のみ）
function displayCurrentYear() {
    const yearElement = document.querySelector("#displayYear");
    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }
}

// Isotope フィルターとレイアウトの初期化
function initIsotopeFilter() {
    const $grid = $(".grid");
    if (!$grid.length || typeof $.fn.isotope !== "function") {
        return;
    }

    $grid.isotope({
        itemSelector: ".all",
        percentPosition: false,
        layoutMode: "fitRows"
    });

    $(".filters_menu li").on("click", function () {
        const $this = $(this);
        $(".filters_menu li").removeClass("active");
        $this.addClass("active");

        const searchForm = document.querySelector(".nav-search-form");
        const searchInput = searchForm && searchForm.querySelector(".nav-search-input");
        const searchButton = searchForm && searchForm.querySelector(".nav_search-btn");
        const emptyMessage = document.querySelector(".search-empty-message");
        if (searchInput) searchInput.value = "";
        if (searchForm) searchForm.classList.remove("is-open");
        if (searchButton) searchButton.setAttribute("aria-expanded", "false");
        if (emptyMessage) emptyMessage.hidden = true;

        const filterValue = $this.attr("data-filter");
        $grid.isotope({ filter: filterValue });
    });
}

function initMenuSearch() {
    const form = document.querySelector(".nav-search-form");
    if (!form) return;

    const input = form.querySelector(".nav-search-input");
    const button = form.querySelector(".nav_search-btn");
    const gridElement = document.querySelector(".grid");
    const emptyMessage = document.querySelector(".search-empty-message");
    if (!input || !button) return;

    const $grid = gridElement ? $(gridElement) : null;
    const normalize = (value) => value.normalize("NFKC").toLocaleLowerCase("ja");
    const matches = (item, query) => {
        const cartButton = item.querySelector(".add-to-cart-btn");
        const searchableText = [
            item.textContent,
            item.className,
            cartButton && cartButton.dataset.name
        ].filter(Boolean).join(" ");
        return normalize(searchableText).includes(query);
    };

    const applySearch = () => {
        const query = normalize(input.value.trim());
        if (!gridElement) {
            if (query) {
                window.location.href = `menu.html?search=${encodeURIComponent(input.value.trim())}`;
            }
            return;
        }

        const items = Array.from(gridElement.querySelectorAll(".all"));
        const resultCount = query ? items.filter((item) => matches(item, query)).length : items.length;

        if (typeof $.fn.isotope === "function") {
            $grid.isotope({
                filter: query ? function () {
                    return matches(this, query);
                } : "*"
            });
        } else {
            items.forEach((item) => {
                item.hidden = Boolean(query) && !matches(item, query);
            });
        }

        $(".filters_menu li").removeClass("active");
        if (!query) $(".filters_menu li").first().addClass("active");
        if (emptyMessage) emptyMessage.hidden = resultCount > 0;
    };

    const initialQuery = new URLSearchParams(window.location.search).get("search");
    if (initialQuery && gridElement) {
        input.value = initialQuery;
        form.classList.add("is-open");
        button.setAttribute("aria-expanded", "true");

        const applyInitialSearch = () => {
            window.requestAnimationFrame(() => {
                applySearch();
                gridElement.scrollIntoView({ behavior: "smooth", block: "start" });
            });
        };
        if (document.readyState === "complete") {
            applyInitialSearch();
        } else {
            window.addEventListener("load", applyInitialSearch, { once: true });
        }
    }

    form.addEventListener("submit", (event) => {
        event.preventDefault();

        if (!form.classList.contains("is-open")) {
            form.classList.add("is-open");
            button.setAttribute("aria-expanded", "true");
            input.focus();
            return;
        }

        if (!input.value.trim()) {
            input.focus();
            return;
        }

        applySearch();
        if (gridElement) {
            gridElement.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    });

    input.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        input.value = "";
        applySearch();
        form.classList.remove("is-open");
        button.setAttribute("aria-expanded", "false");
        button.focus();
    });

    input.addEventListener("input", () => {
        if (gridElement) applySearch();
    });
}

// Nice Select の初期化
function initNiceSelect() {
    if (typeof $.fn.niceSelect === "function") {
        $("select").niceSelect();
    }
}

// Google マップの初期化
function myMap() {
    const mapElement = document.getElementById("googleMap");
    if (!mapElement || typeof google === "undefined" || !google.maps) {
        return;
    }

    const mapProp = {
        center: new google.maps.LatLng(40.712775, -74.005973),
        zoom: 18
    };

    new google.maps.Map(mapElement, mapProp);
}

// クライアントセクションの Owl Carousel 初期化
function initClientCarousel() {
    const $carousel = $(".client_owl-carousel");
    if (!$carousel.length || typeof $.fn.owlCarousel !== "function") {
        return;
    }

    $carousel.owlCarousel({
        loop: true,
        margin: 0,
        dots: false,
        nav: true,
        autoplay: true,
        autoplayHoverPause: true,
        navText: [
            '<i class="fa fa-angle-left" aria-hidden="true"></i>',
            '<i class="fa fa-angle-right" aria-hidden="true"></i>'
        ],
        responsive: {
            0: {
                items: 1
            },
            768: {
                items: 2
            },
            1000: {
                items: 2
            }
        }
    });
}

// DOM 読み込み完了時の処理
$(function () {
    displayCurrentYear();
    initNiceSelect();
    initClientCarousel();
    initIsotopeFilter();
    initMenuSearch();
});