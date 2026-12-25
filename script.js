
const $ = (id) => document.getElementById(id);
const toCents = (price) => Math.round(price * 100);
const money = (cents) => `$${(cents / 100).toFixed(2)}`;

function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
}
function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { }
}

let products = [];
let category = "all";
let wishlistOnly = false;
let cart = load("cart", []);
let wishlist = load("wishlist", []);

async function fetchProducts() {
    try {
        const res = await fetch("https://fakestoreapi.com/products");
        if (!res.ok) throw new Error(res.status);
        products = await res.json();
        const highest = Math.ceil(Math.max(...products.map((p) => p.price)));
        $("price").max = highest;
        $("price").value = highest;
        renderFilters();
        renderProducts();
    } catch {
        $("status").textContent = "Products couldn't load. Check your connection and refresh.";
    }
}

function renderFilters() {
    const categories = ["all", ...new Set(products.map((p) => p.category))];
    $("filters").innerHTML = categories.map((c) =>
        `<button data-category="${c}" aria-pressed="${c === category}">${c}</button>`
    ).join("");
}

function heartButton(id) {
    const saved = wishlist.includes(id);
    return `<button class="heart" data-wish="${id}" aria-pressed="${saved}"
    aria-label="${saved ? "Remove from" : "Add to"} wishlist">${saved ? "♥" : "♡"}</button>`;
}
//toast msg and star rating

let toastTimer;

function showToast(message) {
    const toast = $("toast");
    clearTimeout(toastTimer);
    if (toast.matches(":popover-open")) toast.hidePopover();
    toast.textContent = message;
    toast.showPopover(); // appears above open popups too
    toastTimer = setTimeout(() => toast.hidePopover(), 2000);
}

function starRating({ rate, count }) {
    const full = Math.round(rate);
    return `<p class="stars" aria-label="Rated ${rate} out of 5">
    ${"★".repeat(full)}${"☆".repeat(5 - full)} <small>(${count})</small>
</p>`;
}

// Search, category, price, wishlist and sorting
function renderProducts() {
    const term = $("search").value.trim().toLowerCase();
    const max = Number($("price").value);
    const list = products.filter((p) =>
        (category === "all" || p.category === category) &&
        p.title.toLowerCase().includes(term) &&
        p.price <= max &&
        (!wishlistOnly || wishlist.includes(p.id))
    );

    const sorters = {
        low: (a, b) => a.price - b.price,
        high: (a, b) => b.price - a.price,
        rating: (a, b) => b.rating.rate - a.rating.rate
    };
    const sorter = sorters[$("sort").value];
    if (sorter) list.sort(sorter);

    $("priceValue").textContent = `$${max}`;
    $("status").textContent = list.length ? "" : "No products match. Try changing your filters.";
    $("grid").innerHTML = list.map((p) => `
    <article class="product">
    ${heartButton(p.id)}
    <button class="link" data-view="${p.id}" aria-label="View details">
        <img src="${p.image}" alt="" loading="lazy">
    </button>
    <button class="link" data-view="${p.id}"><strong class="title">${p.title}</strong></button>
        ${starRating(p.rating)}
    <div class="row">
        <strong>${money(toCents(p.price))}</strong>
        <button class="primary" data-add="${p.id}">Add to cart</button>
    </div>
    </article>`).join("");
}

// Product detail popup
function showDetail(id) {
    const p = products.find((item) => item.id === id);
    $("detailBody").innerHTML = `
    <img src="${p.image}" alt="">
    <h2>${p.title}</h2>
    <p>Rated ${p.rating.rate} out of 5 (${p.rating.count} reviews)</p>
    <p>${p.description}</p>
    <div class="row">
    <strong>${money(toCents(p.price))}</strong>
    ${heartButton(p.id)}
    <button class="primary" data-add="${p.id}">Add to cart</button>
    </div>`;
    if (!$("detail").open) $("detail").showModal();
}

// Wishlist
function toggleWish(id) {
    wishlist = wishlist.includes(id)
        ? wishlist.filter((x) => x !== id)
        : [...wishlist, id];
    save("wishlist", wishlist);
    $("wishCount").textContent = wishlist.length;
    renderProducts();
    showToast(wishlist.includes(id) ? "Saved to wishlist" : "Removed from wishlist");
}

// Cart actions
function addToCart(id) {
    const item = cart.find((i) => i.id === id);
    if (item) item.qty++;
    else {
        const { title, price, image } = products.find((p) => p.id === id);
        cart.push({ id, title, price, image, qty: 1 });
    }
    renderCart();
}

function removeFromCart(id) {
    cart = cart.filter((i) => i.id !== id);
    renderCart();
    showToast("Added to cart");
}

function updateQuantity(id, qty) {
    if (qty < 1) return removeFromCart(id);
    cart.find((i) => i.id === id).qty = qty;
    renderCart();
}

function calculateTotal() {
    return cart.reduce((sum, i) => sum + toCents(i.price) * i.qty, 0);
}

function renderCart() {
    $("cartItems").innerHTML = cart.length ? cart.map((i) => `
    <li>
    <img src="${i.image}" alt="">
    <div>
        <p>${i.title}</p>
        <strong>${money(toCents(i.price) * i.qty)}</strong>
        <div class="qty" data-id="${i.id}">
        <button data-action="dec" aria-label="Decrease quantity">−</button>
        <span>${i.qty}</span>
        <button data-action="inc" aria-label="Increase quantity">+</button>
        <button data-action="remove" class="remove">Remove</button>
        </div>
    </div>
    </li>`).join("") : "<li>Your cart is empty.</li>";

    $("badge").textContent = cart.reduce((n, i) => n + i.qty, 0);
    $("total").textContent = money(calculateTotal());
    $("checkoutBtn").disabled = !cart.length;
    save("cart", cart);
}

// Dark mode
function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    $("themeBtn").textContent = theme === "dark" ? "Light mode" : "Dark mode";
}

$("themeBtn").addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    setTheme(next);
    save("theme", next);
});

// Events
$("search").addEventListener("input", renderProducts);
$("price").addEventListener("input", renderProducts);
$("sort").addEventListener("change", renderProducts);

$("filters").addEventListener("click", (e) => {
    if (!e.target.dataset.category) return;
    category = e.target.dataset.category;
    renderFilters();
    renderProducts();
});

$("wishBtn").addEventListener("click", () => {
    wishlistOnly = !wishlistOnly;
    $("wishBtn").setAttribute("aria-pressed", wishlistOnly);
    renderProducts();
});

function handleProductClick(e) {
    const button = e.target.closest("button");
    if (!button) return;
    const { add, view, wish } = button.dataset;
    if (add) addToCart(Number(add));
    if (view) showDetail(Number(view));
    if (wish) {
        toggleWish(Number(wish));
        if ($("detail").open) showDetail(Number(wish));
    }
}
$("grid").addEventListener("click", handleProductClick);
$("detailBody").addEventListener("click", handleProductClick);

$("cartItems").addEventListener("click", (e) => {
    const { action } = e.target.dataset;
    if (!action) return;
    const id = Number(e.target.parentElement.dataset.id);
    const { qty } = cart.find((i) => i.id === id);
    if (action === "remove") removeFromCart(id);
    else updateQuantity(id, action === "inc" ? qty + 1 : qty - 1);
});

$("openCart").addEventListener("click", () => $("drawer").showModal());

[$("drawer"), $("detail")].forEach((dialog) =>
    dialog.addEventListener("click", (e) => {
        if (e.target === dialog) dialog.close();
    })
);

$("checkoutBtn").addEventListener("click", () => {
    $("drawer").close();
    $("orderForm").hidden = false;
    $("confirmation").hidden = true;
    $("payTotal").textContent = money(calculateTotal());
    $("checkout").showModal();
});

$("cancelOrder").addEventListener("click", () => {
    $("checkout").close();
    $("drawer").showModal();
});

$("orderForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = new FormData(e.target).get("name");
    $("confirmText").textContent =
        `Thanks, ${name}. Your order for ${money(calculateTotal())} has been placed.`;
    cart = [];
    renderCart();
    e.target.reset();
    e.target.hidden = true;
    $("confirmation").hidden = false;
});

const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
setTheme(load("theme", systemDark ? "dark" : "light"));
$("wishCount").textContent = wishlist.length;
renderCart();
fetchProducts();