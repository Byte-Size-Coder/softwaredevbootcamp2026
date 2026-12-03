const express = require("express");
const mongoose = require("mongoose");
const productsRouter = require("./routes/routesProducts");
const ordersRouter = require("./routes/routesOrders");
const usersRouter = require("./routes/routesUsers");

const path = require("node:path");

const app = express();

const port = 3000;

function logRequest(req, res, next) {
  console.log(`${req.method} ${req.path}`);
  next();
}

// middleware to parse JSON request bodies and converts to a javascript object
// middleware is a function that runs before the route handler
// Must have this line before all your routes if you are expecting JSON request bodies
app.use(express.json());

app.use("/assets", express.static(path.join(__dirname, "assets")));

app.use(logRequest);

// data
// products
// users
// orders

//https://localhost:3000/products
app.use("/products", productsRouter);
app.use("/orders", ordersRouter);
app.use("/users", usersRouter);

// middleware to catch all routes and return a 404 error if no route matches
app.use((req, res, next) => {
  res.status(404).json({ error: "Route not found" });
});

//centralized error handling middleware

// giving this middleware 4 parameters tells Express that this is an error handling middleware
// by passing next(error) from a route or another middleware, this error handling middleware will run
app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      error:
        "Invalid JSON - The body you sent on this request is not correct json format",
    });
  }

  if (error.code === "DATABASE_VALIDATION_ERROR") {
    return res
      .status(400)
      .json({ error: "Validation error from database - " + error.message });
  }

  if (error.code === "INVALID_PRODUCT_ID") {
    return res.status(400).json({ error: "Invalid product ID" });
  }

  if (error.code === "TEST_ERROR") {
    return res.status(400).json({ error: "This is a test error" });
  }
});

async function startServer() {
  await mongoose.connect("mongodb://127.0.0.1:27017/campus_bookstore");
  console.log(`Connected to MongoDB database`);

  app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
  });
}

startServer().catch(() => {
  console.error("Could not connect to MongoDb. Check that it is running");
  process.exitCode = 1;
});
