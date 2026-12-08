const account = document.querySelector("#account");
const category = document.querySelector("#category");
const statusMessage = document.querySelector("#status");
const products = document.querySelector("#products");

// A way to format currency consistently across the catalog.
// This ensures that all prices are displayed in Canadian dollars consistently.\
// first parameter specifies the locale (en-CA for English, Canada).
// The second parameter is an options object where we define the style as "currency" and the currency as "CAD".
const currency = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
});

// utility function to run fetch and parse JSON responses.
async function getJson(url, options) {
  const response = await fetch(url, options);

  // status 401 = Unauthorized, user needs to log in.
  if (response.status === 401) {
    window.location.assign("/login");
  }
  if (!response.ok) throw new Error("Could not load the bookstore.");

  return response.json();
}

let catalogRequest;

async function loadCatalog() {
  // This checks if there is any current catalog request and aborts it before making a new one.
  catalogRequest?.abort();
  // Create a new AbortController for the current request.
  // AbortController is a built-in browser API that allows us to abort fetch requests.
  catalogRequest = new AbortController();

  // Clear the current list of products and show a loading message.
  // replace Children removes all child elements from the products list (built in function for elements)
  products.replaceChildren();
  statusMessage.textContent = "Loading catalog…";

  try {
    const query = new URLSearchParams({ category: category.value });
    const items = await getJson(`/api/products/catalog?${query}`, {
      signal: catalogRequest.signal,
    });
    for (const item of items) {
      const row = document.createElement("li");
      row.textContent = `${item.name} · ${currency.format(item.price)}`;
      products.append(row);
    }
    statusMessage.textContent = items.length
      ? ""
      : "No products in this category.";
  } catch (error) {
    if (error.name !== "AbortError") statusMessage.textContent = error.message;
  }
}

getJson("/api/me")
  .then(({ username, role }) => {
    account.textContent = `Signed in as ${username} (${role})`;
  })
  .catch((error) => {
    account.textContent = error.message;
  });

category.addEventListener("change", loadCatalog);
loadCatalog();
