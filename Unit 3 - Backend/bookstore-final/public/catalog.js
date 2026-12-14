// This script runs in the browser. querySelector finds the HTML elements that
// receive event listeners or display data from the Express API.
const filters = document.querySelector("#filters");
const products = document.querySelector("#products");
const statusMessage = document.querySelector("#status");
const previous = document.querySelector("#previous");
const next = document.querySelector("#next");
const productForm = document.querySelector("#new-product");
const productStatus = document.querySelector("#product-status");
const currency = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" });
let currentPage = 1;
let catalogRequest;

async function getJson(url, options) {
  // Fetch sends the session cookie with same-origin requests.
  // Fetch can resolve for an HTTP error such as 403. Check response.ok
  // so that callers can handle those responses in their catch blocks.
  const response = await fetch(url, options);
  if (response.status === 401) window.location.assign("/login");
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Could not load the bookstore.");
  return data;
}

async function loadCatalog(page) {
  // Only the latest filter or page request should update the catalog.
  catalogRequest?.abort();
  const request = new AbortController();
  catalogRequest = request;
  previous.disabled = true;
  next.disabled = true;
  statusMessage.textContent = "Loading catalog…";

  try {
    // FormData reads fields by their name attributes. URLSearchParams formats
    // and encodes them as the query string the server reads through req.query.
    const query = new URLSearchParams(new FormData(filters));
    query.set("page", page);
    const data = await getJson(`/api/products/catalog?${query}`, { signal: request.signal });
    if (request.signal.aborted) return;
    currentPage = data.page;
    products.replaceChildren();
    for (const item of data.items) {
      const row = document.createElement("li");
      // textContent displays a product name as text, even if it contains HTML characters.
      row.textContent = `${item.name} · ${item.category} · ${currency.format(item.price)}`;
      products.append(row);
    }
    statusMessage.textContent = data.totalItems
      ? `Page ${data.page} of ${data.totalPages}`
      : "No products match these filters.";
    previous.disabled = currentPage <= 1;
    next.disabled = currentPage >= data.totalPages;
  } catch (error) {
    if (!request.signal.aborted) statusMessage.textContent = error.message;
  }
}

async function loadOrders() {
  const ordersList = document.querySelector("#orders");
  const orderStatus = document.querySelector("#order-status");
  try {
    // The server uses the signed-in user from the session to filter this list.
    const orders = await getJson("/api/orders");
    orderStatus.textContent = orders.length ? "" : "You have no orders.";
    for (const order of orders) {
      const row = document.createElement("li");
      const button = document.createElement("button");
      const details = document.createElement("ul");
      button.type = "button";
      button.textContent = `View order ${order._id}`;
      // Fetch the populated order details when the user opens this order.
      // Each listener keeps a reference to its own order and details list.
      button.addEventListener("click", async () => {
        try {
          const detail = await getJson(`/api/orders/${order._id}`);
          details.replaceChildren();
          orderStatus.textContent = "";
          for (const item of detail.items) {
            const line = document.createElement("li");
            line.textContent = `${item.quantity} × ${item.product?.name ?? "Product unavailable"} at ${currency.format(item.unitPrice)} each`;
            details.append(line);
          }
        } catch (error) {
          orderStatus.textContent = error.message;
        }
      });
      row.append(button, details);
      ordersList.append(row);
    }
  } catch (error) {
    orderStatus.textContent = error.message;
  }
}

// Load the account first so we know which controls to display. The server
// still checks authorization when a request reaches the product route.
getJson("/api/me")
  .then(({ username, role }) => {
    document.querySelector("#account").textContent = `Signed in as ${username} (${role})`;
    document.querySelector("#admin").hidden = role !== "admin";
    loadCatalog(1);
    loadOrders();
  })
  .catch((error) => {
    document.querySelector("#account").textContent = error.message;
  });

filters.addEventListener("submit", (event) => {
  // Let JavaScript fetch the results in place instead of letting the form navigate.
  event.preventDefault();
  loadCatalog(1);
});
previous.addEventListener("click", () => loadCatalog(currentPage - 1));
next.addEventListener("click", () => loadCatalog(currentPage + 1));

productForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = productForm.querySelector("button");
  submit.disabled = true;
  const { name, category, price } = Object.fromEntries(new FormData(productForm));
  // Even a number input returns a string through FormData. Convert it to
  // a number before sending the JSON body that the product API expects.
  try {
    await getJson("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, category, price: Number(price) }),
    });
    productForm.reset();
    productStatus.textContent = "Product created.";
    loadCatalog(1);
  } catch (error) {
    productStatus.textContent = error.message;
  } finally {
    // Re-enable the button whether the request succeeded or failed.
    submit.disabled = false;
  }
});
