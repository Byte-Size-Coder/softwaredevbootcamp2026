# Winter Café Challenge

Your campus café wants a pickup page for the last week of classes. A customer should be able to browse the menu, sign in, place an order and come back later to see their own order history. Give your café a name and invent your own menu.

**Your demo goal** — Place an order as Alex, then sign in as Sam. Show that Sam cannot see Alex’s order. Restart Node, sign back in as Alex and find the original receipt.

| Unit | What you'll build |
| --- | --- |
| 1 · HTML and CSS | A responsive menu, labelled forms and a private order history |
| 2 · JavaScript | DOM updates, event handlers, validation and asynchronous requests |
| 3 · Node and Express | MongoDB storage, session login and routes that check who owns each order |

Keep the scope small. Support one product per order with a quantity, and skip payment. You can adapt the session and login code from the [Campus Bookstore](../../Unit%203%20-%20Backend/bookstore-final/) and seed two test accounts instead of building a signup page.

## 1. Open for business

- Create a project folder. Run `npm init -y` and `npm install express mongoose`.
- Create `app.js` at the project root. Inside `public/`, create `index.html`, `style.css` and `script.js`.
- Link the stylesheet and load the browser script with `defer`. Add your café name to the page.
- In `app.js`, set up Express, serve `public` with `express.static` and listen on port 3000. Run `node app.js`.

**Checkpoint** — Open [localhost:3000](http://localhost:3000) through Express. Confirm that your heading appears, a CSS rule takes effect and a message from your script appears in the browser console.

## 2. Create your café database

Create a separate MongoDB database called `winter_cafe` and connect to it with Mongoose before Express starts listening. Sketch how users, products and orders relate to each other. Which information will you need to find all the orders belonging to one customer?

Sketch two different items you might sell. Before writing any code, think through these questions.

- What would a customer need to know to choose between the two?
- If two items have similar names or come in different sizes, how will the server know which one was ordered?
- How will you store a price so the server can calculate a total and the browser can display it?
- Which details belong on every product? Which are useful only for certain items?

Choose your own property names and data types. Build a Mongoose product model and use a seed script or MongoDB Compass to add a few menu items. Be ready to explain one detail you included and one you decided to leave out.

Add a `GET /api/products` route that queries MongoDB and returns the products as JSON. Restart Node after changing server code.

**Checkpoint** — Visit [the products route](http://localhost:3000/api/products). Can you see every product before writing any browser JavaScript to display it?

## 3. Design one menu card

Use a header, a main section and a heading for the menu. Add a message area with `aria-live="polite"` and a container for the cards. Build one temporary card with the details you think customers need, including the price and a **Choose** button. Use Grid or Flexbox, readable contrast and a visible keyboard focus style.

**Checkpoint** — Narrow the browser window. Can you read the card and reach the button with Tab without scrolling sideways?

## 4. Generate every card with JavaScript

Remove the temporary card. In `script.js`, write a `loadMenu()` function that runs on page load.

1. Display a loading message and use `fetch('/api/products')`.
2. Check `response.ok`, then read the JSON with `await response.json()`.
3. Loop through the products. Use `createElement`, `textContent` and `append` to build each card. Display prices in dollars with two decimal places.
4. Make each **Choose** button remember which product was selected and show the choice on the page.
5. Show a helpful message if the menu is empty or the request fails.

**Checkpoint** — Change a price in MongoDB and refresh the page. Show the updated price, then choose two different items in turn. The selection should follow your clicks.

## 5. Let customers sign in and out

- Create a user model and save two test accounts in MongoDB. Use the bookstore’s password hashing approach. Keep passwords and hashes out of API responses.
- Add a labelled login form and a logout button. Adapt the bookstore’s Passport local strategy and session middleware. Install the dependencies you use and keep your session secret in an untracked `.env` file.
- Provide a way for the page to check who is signed in after a refresh. Show the current username and end the session on logout.

**Checkpoint** — Try an incorrect password, then sign in successfully. Refresh the page and show that you’re still signed in. Log out and switch accounts.

## 6. Build the order form

Show the selected item beside a labelled quantity input and a **Place order** button. Use `type="number"`, `min="1"`, `step="1"` and a default of 1. Disable submission until an item is selected. Reserve space for the receipt.

**Checkpoint** — Choose one item, then another. Which one will the form submit?

## 7. Save orders for the signed-in customer

Design a Mongoose order model. How will you link each order to its owner? If the café changes its prices tomorrow, how will you keep yesterday’s receipt accurate?

Register `express.json()` and session middleware before your routes. Require login on both routes below. Return `401` if there’s no signed-in user.

| Request | Expected result |
| --- | --- |
| `POST /api/orders` | Save an order in MongoDB for the signed-in user and return the receipt with status `201` |
| `GET /api/orders` | Query MongoDB for the signed-in user’s orders only, newest first. Return an empty array if they have none. |

Use the authenticated user’s ID from the server session for both saving and querying orders. Ignore any owner ID supplied by the browser. Filtering the list in browser JavaScript would expose other customers’ data in the network response.

For a new order, accept a product identifier and quantity. Look up the product in MongoDB. Reject an invalid or unknown product or a quantity that isn’t a positive integer with `400` before saving. Calculate the total using the database price and save the purchase details needed to reproduce the receipt.

**Checkpoint** — Open [your orders route](http://localhost:3000/api/orders) while signed out and check for `401`. Sign in with a new account and check for an empty list.

## 8. Connect the form to the server

- Listen for the form's `submit` event and call `event.preventDefault()`.
- Convert the quantity with `Number()`. Send the selected product identifier and quantity as JSON in a `POST` request to `/api/orders` with `Content-Type: application/json`.
- Read the response body. If `response.ok` is false, show the server's error. If the server is unreachable, show a retry message.
- On success, use the returned receipt to show the order number, item, quantity and dollar total without reloading the page.

**Checkpoint** — Open DevTools → Network. Submit once and find the POST request. Point out the two fields the browser sent and the total Express returned.

## 9. Build My Orders

Fetch `GET /api/orders` after login, on a signed-in page refresh and after a successful purchase. Show each order’s date, item, quantity and original total. Give first-time customers a helpful empty state. Clear the history and receipt on logout or account change.

**Checkpoint** — Place two orders. Does the newest appear first? Change a menu price and check that the old receipt still shows what you paid.

## 10. Test your application

Use two test accounts, Alex and Sam, and switch between them as you work through the checklist.

- [ ] Place an order for two items of the same kind. Check the math and confirm exactly one new order was saved.
- [ ] As Alex, place an order. Log out and confirm both order routes return `401` and the receipt disappears.
- [ ] Sign in as Sam. Check the page and the Network response for `GET /api/orders`. Neither should contain Alex’s order. Place a different order as Sam.
- [ ] Restart Node and sign back in as Alex. Confirm Alex’s order is still there and Sam’s is absent.
- [ ] While signed in, send a POST request with quantity `0`, then with a product identifier that doesn’t exist. Both requests should return `400` and leave the order count unchanged.
- [ ] Explain where the price comes from and why the server checks quantity even when the form already does.

## Optional extensions

- **Menu filter** — Decide how to group your products, then add a filter dropdown and an All option. Filter the loaded products without reloading the page.
- **Sold out** — Give each product a stock count. Reject orders that exceed stock, reduce stock after a successful order and update the menu.
- **Live subtotal** — Update the estimated total whenever the customer changes the product or quantity. Check that it matches the receipt calculated by Express.
- **Favourite items** — Let customers star menu items and save their favourites in MongoDB. Switch accounts to verify that each customer sees only their own favourites.
- **Order again** — Add a button to each past order that fills in the order form. Show the current price and let the customer confirm before placing a new order. What happens if the item is no longer available?
- **Monthly spending** — Let customers choose a month and see how many orders they placed and how much they spent. Use their saved receipt totals so menu price changes don’t affect the result.
- **Shopping cart** — Let customers add several different items, change quantities and remove items before checkout. Have Express calculate the total and save the entire cart as one order with an itemized receipt.
