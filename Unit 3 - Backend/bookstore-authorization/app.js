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

// configure passport for local authentication strategy (username and password)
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

// how passport serializes and deserializes user information into our  session.
passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  try {
    return done(null, (await findUserById(id)) || false);
  } catch (error) {
    return done(error);
  }
});

// ability to parse incoming request bodies (URL-encoded (form data) and JSON)
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// serve static assets from the "public" directory under the "/assets" path
// example, if url has /assets/{file}, it will serve the file from the "public" directory in our project
app.use("/assets", express.static(path.join(__dirname, "public")));

// configure session management for this application
app.use(
  session({
    name: cookieName,
    secret: randomBytes(32).toString("hex"),
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "lax" },
  }),
);

// start passport authentication middleware
// have passport apart of session handling
app.use(passport.initialize());
app.use(passport.session());

// home endpoint, we want to take the user to catalog
// in catalog we will check if user is logged in and handle accordingly
app.get("/", (req, res) => res.redirect("/catalog"));

// login route logic
// show login page
// handle login form submission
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
  const { username, password } = req.body;
  if (
    typeof username !== "string" ||
    !/^[a-z0-9_]{3,20}$/.test(username) ||
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 128
  ) {
    return res.redirect(303, "/signup?error=invalid");
  }

  const created = await createUser(username, password);
  return res.redirect(
    303,
    created ? "/login?signup=success" : "/signup?error=taken",
  );
});

// logging user out
// request has logout function with a callback
// inside the callback, we handle any errors and destroy the session
// send user back to login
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
  const { username, role } = req.user;
  res.json({ username, role });
});

app.use("/auth", oauth);
app.use("/api/products", products);
app.use("/api/orders", orders);

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON." });
  }
  console.error(error);
  return res.status(500).json({ error: "Something went wrong." });
});

const mongoUri =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/campus_bookstore_authz";
mongoose
  .connect(mongoUri, { serverSelectionTimeoutMS: 5000 })
  .then(async () => {
    await User.init();

    app.listen(port, () =>
      console.log(`Bookstore at http://localhost:${port}`),
    );
  })
  .catch((error) => {
    console.error("Could not start the bookstore:", error.message);
    process.exitCode = 1;
  });
