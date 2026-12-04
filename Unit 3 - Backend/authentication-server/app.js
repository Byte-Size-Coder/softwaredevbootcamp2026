const express = require("express");
const mongoose = require("mongoose");
const path = require("node:path");
const session = require("express-session");

const passport = require("passport");
const { Strategy: LocalStrategy } = require("passport-local");

const {
  User,
  createUser,
  findUserByUsername,
  verifyPassword,
  findUserById,
} = require("./users");

const app = express();
const port = 3000;

const sessionCookieName = "sessionId";
const sessionSecret = "your_session_secret";

function requireLogin(req, res, next) {
  if (req.isAuthenticated()) {
    return next();
  }

  return res.redirect("/login");
}

passport.use(
  new LocalStrategy(async (username, password, done) => {
    try {
      if (
        typeof username !== "string" ||
        typeof password !== "string" ||
        password.length < 8 ||
        password.length > 128
      ) {
        return done(null, false);
      }

      const user = await findUserByUsername(username);

      if (!user) {
        return done(null, false);
      }

      const isValid = await verifyPassword(user, password);

      if (!isValid) {
        return done(null, false);
      }

      return done(null, { id: user._id, username: user.username });
    } catch (error) {
      return done(error);
    }
  }),
);

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await findUserById(id);
    return done(null, user);
  } catch (error) {
    return done(error);
  }
});

app.use(express.urlencoded({ extended: false }));

app.use(
  session({
    name: sessionCookieName,
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: false,
      maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
    },
  }),
);

app.use(passport.initialize());
app.use(passport.session());

app.get("/", requireLogin, (req, res) => {
  res.redirect("/dashboard");
});

app.get("/login", (req, res) => {
  res.sendFile(path.join(__dirname, "login.html"));
});

app.post(
  "/login",
  passport.authenticate("local", {
    failureRedirect: "/login?error=1",
  }),
  (req, res) => {
    res.redirect("/dashboard");
  },
);

app.get("/signup", (req, res) => {
  res.sendFile(path.join(__dirname, "signup.html"));
});

app.post("/signup", async (req, res, next) => {
  const { username, password } = req.body;

  if (typeof username !== "string" || typeof password !== "string") {
    return res.redirect(303, "/signup?error=invalid");
  }

  try {
    const created = await createUser(username, password);

    if (!created) {
      return res.redirect(303, "/signup?error=taken");
    }

    return res.redirect(303, "/login?signup=success");
  } catch (error) {
    return next(error);
  }
});

app.get("/dashboard", requireLogin, (req, res) => {
  res.send(`
        <h1>Dashboard</h1>
        <p>You are signed in as ${req.user.username}</p>
    `);
});

async function startServer() {
  await mongoose.connect("mongodb://127.0.0.1:27017/authentication_database");
  console.log(`Connected to MongoDB database`);

  app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
  });
}

startServer().catch(() => {
  console.error("Could not connect to MongoDb. Check that it is running");
  process.exitCode = 1;
});
