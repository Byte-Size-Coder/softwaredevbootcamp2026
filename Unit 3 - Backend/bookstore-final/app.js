// packages (third-party modules) installed
const express = require("express");
const mongoose = require("mongoose");
const session = require("express-session");
const passport = require("passport");
const { Strategy } = require("passport-local");

// built in node modules
const { randomBytes } = require("node:crypto");
const path = require("node:path");

// local modules (custom code for this application)
const {
  User,
  createUser,
  findUserByUsername,
  verifyPassword,
  findUserById,
} = require("./models/User");
const { requireAuthentication } = require("./middleware");
const products = require("./routes/products");
const orders = require("./routes/orders");
const oauth = require("./routes/oauth");

const app = express();
const port = process.env.PORT || 3000;
const cookieName = "bookstore.sid";

// A Passport strategy defines how we verify someone's identity. The local
// strategy reads the username and password fields submitted to POST /login.
// Call done(null, false) for invalid credentials, done(null, user) for a
// successful login, or done(error) if something like a database query fails.
passport.use(
  new Strategy(async (username, password, done) => {
    try {
      if (password.length < 8 || password.length > 128)
        return done(null, false);

      const user = await findUserByUsername(username);
      if (!user || !(await verifyPassword(user, password)))
        return done(null, false);

      return done(null, { id: user._id });
    } catch (error) {
      return done(error);
    }
  }),
);

// Serialization runs at login and saves the user ID in the server-side session.
// On later requests, deserialization looks up that ID and sets req.user.
// Reloading the account picks up role changes and keeps credentials out of req.user.
passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  try {
    return done(null, (await findUserById(id)) || false);
  } catch (error) {
    return done(error);
  }
});

// Middleware runs in registration order. These parsers must run before login
// and API handlers so they can read form fields or JSON from req.body.
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// serve static assets from the "public" directory under the "/assets" path
// example, if url has /assets/{file}, it will serve the file from the "public" directory in our project
app.use("/assets", express.static(path.join(__dirname, "public")));

// The browser keeps a cookie containing a signed session ID. The session data
// lives on the server, and the ID lets Express find it on the next request.
app.use(
  session({
    name: cookieName,
    // The secret signs the session cookie. The development fallback changes on restart.
    secret: process.env.SESSION_SECRET || randomBytes(32).toString("hex"),
    resave: false,
    // Wait until a route stores something, such as a login or OAuth state,
    // before saving an otherwise empty session.
    saveUninitialized: false,
    // httpOnly keeps browser JavaScript from reading the cookie. Lax lets
    // the browser send it when the OAuth provider redirects here with a GET.
    cookie: { httpOnly: true, sameSite: "lax" },
  }),
);

// Express restores req.session first. Passport can then read the user ID
// from that session before our route handlers need req.user.
app.use(passport.initialize());
app.use(passport.session());

// Browsers send Fetch Metadata on form submissions and fetch requests.
// Reject cross-origin writes before they can affect an existing session.
app.use((req, res, next) => {
  const site = req.get("Sec-Fetch-Site");
  if (req.method === "POST" && site && site !== "same-origin" && site !== "none") {
    return res.status(403).json({ error: "Submit this request from the bookstore." });
  }
  return next();
});

// home endpoint, we want to take the user to catalog
// in catalog we will check if user is logged in and handle accordingly
app.get("/", (req, res) => res.redirect("/catalog"));

// GET displays the form, while POST verifies the submitted credentials.
// Passport calls the final handler only after a successful local login.
app.get("/login", (req, res) =>
  res.sendFile(path.join(__dirname, "login.html")),
);
app.post(
  "/login",
  passport.authenticate("local", {
    failureRedirect: "/login?error=1",
  }),
  (req, res) => res.redirect(303, "/catalog"),
);

// show signup page
// handle signup form submission
app.get("/signup", (req, res) =>
  res.sendFile(path.join(__dirname, "signup.html")),
);
app.post("/signup", async (req, res) => {
  // The browser form can be bypassed, so the server validates the fields too.
  // ?? supplies an empty object when the request has no parsed body.
  const { username, password } = req.body ?? {};
  if (
    typeof username !== "string" ||
    !/^[a-z0-9_]{3,20}$/.test(username) ||
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  ) {
    return res.redirect(303, "/signup?error=invalid");
  }

  // Public signup always uses the default customer role.
  const created = await createUser(username, password);
  return res.redirect(
    303,
    created ? "/login?signup=success" : "/signup?error=taken",
  );
});

// Passport clears the login. Then we remove the server-side session and
// clear the browser's cookie. A 303 tells the browser to follow with GET /login.
app.post("/logout", (req, res, next) => {
  req.logout((error) => {
    if (error) return next(error);

    req.session.destroy((sessionError) => {
      if (sessionError) return next(sessionError);

      res.clearCookie(cookieName);
      return res.redirect(303, "/login");
    });
  });
});

app.get("/catalog", (req, res) => {
  if (!req.isAuthenticated()) return res.redirect("/login");

  return res.sendFile(path.join(__dirname, "public", "catalog.html"));
});

app.get("/api/me", requireAuthentication, (req, res) => {
  // The catalog uses this small response to display the account and its role.
  const { username, role } = req.user;
  res.json({ username, role });
});

// Mounting a router adds a prefix to every path it defines. For example,
// /catalog inside the products router becomes /api/products/catalog.
app.use("/auth", oauth);
app.use("/api/products", products);
app.use("/api/orders", orders);

// Express recognizes error middleware by its four parameters. Place it after
// the routes so it can catch errors passed by next(error) or async handlers.
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON." });
  }
  console.error(error);
  return res.status(500).json({ error: "Something went wrong." });
});

async function start() {
  const mongoUri =
    process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/campus_bookstore_final";
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    // Build the unique account indexes before accepting signup or OAuth requests.
    await User.init();
    app.listen(Number(port), () =>
      console.log(`Bookstore at http://localhost:${port}`),
    );
  } catch (error) {
    console.error("Could not start the bookstore:", error.message);
    await mongoose.disconnect();
    process.exitCode = 1;
  }
}

// Importing the Express app in tests leaves database and HTTP startup to the caller.
if (require.main === module) start();
module.exports = app;
