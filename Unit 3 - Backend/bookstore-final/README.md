# Campus Bookstore Final

This Unit 3 reference project combines Express routes and MongoDB models from the bookstore lesson with Passport sign-in, session cookies, roles, and order ownership.

## Run the project

Use Node.js 22.14 or later and a running MongoDB instance.

```powershell
cd 'Unit 3 - Backend/bookstore-final'
npm ci
Copy-Item .env.example .env
npm run seed
npm start
```

Open the [local bookstore](http://localhost:3000). The default database is `campus_bookstore_final`. The seed script targets this dedicated database on localhost and accepts a `SEED_MONGO_PORT` override. If you use that override, set `MONGODB_URI` in `.env` to the same instance.

| Username | Password | What to try |
| --- | --- | --- |
| `maya` | `bookstore-demo` | Browse the catalog and open Maya's example order |
| `jordan` | `bookstore-demo` | Confirm that Jordan sees a different order |
| `bookadmin` | `bookstore-demo` | Create a product using the catalog form |

The seed script prints the example order IDs. Sign in as Maya and request Jordan's ID at `/api/orders/<id>` to see the ownership check return `404`. New accounts start with an empty order list. Use the seeded accounts to practice reading orders.

## Enable Google and GitHub

Create one Google OAuth web application and one GitHub OAuth App for this project. Copy each client ID and secret into `.env`. Register the exact redirect URL for each provider and restart the server.

| Provider | Redirect URL |
| --- | --- |
| Google | `http://localhost:3000/auth/google/callback` |
| GitHub | `http://localhost:3000/auth/github/callback` |

Use the same host and port when opening the bookstore and registering callbacks. If the Google app is in testing mode, add your Google account as a test user. Each provider is optional, so you can run the local lesson with both credential pairs blank. Keep `.env` private.

## Follow a request through the code

1. In `app.js`, signup creates a customer and Passport Local checks a username and password. In `routes/oauth.js`, Google and GitHub redirect back with an OAuth response. Passport checks state and uses the provider's profile ID to find or create a customer.
2. After login, Passport serializes the MongoDB user ID into the server-side session. The browser keeps a signed session cookie. On the next request, Passport deserializes the ID and populates `req.user` with the current username and role.
3. In `middleware.js`, an unauthenticated request gets `401` and a signed-in customer attempting to create a product gets `403`.
4. In `routes/orders.js`, the current user's ID scopes both order queries. Order detail populates the product name and category while keeping the price saved on the order.
5. In `public/catalog.js`, the browser calls those APIs and shows the creation form to admins. The API performs its own role check on every creation request.

| Method and path | Access | Response |
| --- | --- | --- |
| `GET /api/me` | Signed in | Current username and role |
| `GET /api/products/catalog` | Signed in | Paginated catalog with optional `category`, `minPrice`, and `maxPrice` filters |
| `GET /api/products/:id` | Signed in | One product |
| `POST /api/products` | Admin | Created product from a JSON body such as `{"name":"Notebook","category":"stationery","price":5.99}` |
| `GET /api/orders` | Signed in | Orders belonging to the signed-in user |
| `GET /api/orders/:id` | Owner | One order with product names |

Run `npm test` for the access checks. This classroom project uses Express's in-memory session store, so restarting the process signs everyone out. The demo accounts and session setup are intended for local practice.
