const express = require("express");
const mongoose = require("mongoose");
const path = require("node:path");

const app = express();
const port = 3000;

app.use(express.urlencoded({ extended: false }));

app.get("/", (req, res) => {
  res.redirect("/login");
});

app.get("/login", (req, res) => {
  res.sendFile(path.join(__dirname, "login.html"));
});

app.get("/signup", (req, res) => {
  res.sendFile(path.join(__dirname, "signup.html"));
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
