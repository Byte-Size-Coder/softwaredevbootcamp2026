const mongoose = require("mongoose");
const { User, createUser } = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");

const accounts = [
  { username: "maya", role: "customer" },
  { username: "jordan", role: "customer" },
  { username: "bookadmin", role: "admin" },
];
const products = [
  { name: "Campus Web Handbook", category: "books", price: 19.99 },
  { name: "MongoDB Field Guide", category: "books", price: 24.99 },
  { name: "Grid Notebook", category: "stationery", price: 5.99 },
];

async function seed() {
  // Seed classroom credentials only into the dedicated local database.
  const port = process.env.SEED_MONGO_PORT || "27017";
  if (!/^\d+$/.test(port)) throw new Error("Invalid SEED_MONGO_PORT.");
  await mongoose.connect(`mongodb://127.0.0.1:${port}/campus_bookstore_authz`, {
    serverSelectionTimeoutMS: 5000,
  });
  try {
    await User.init();
    for (const { username, role } of accounts) {
      if (!(await User.exists({ username }))) {
        await createUser(username, "bookstore-demo", role);
      }
    }

    const catalog = [];
    for (const product of products) {
      catalog.push(await Product.findOneAndUpdate(
        { name: product.name, category: product.category },
        { $setOnInsert: product },
        { upsert: true, returnDocument: "after" },
      ));
    }

    for (const [index, username] of ["maya", "jordan"].entries()) {
      const user = await User.findOne({ username });
      const product = catalog[index];
      const order = await Order.findOneAndUpdate(
        { user: user._id, "items.product": product._id },
        { $setOnInsert: {
          user: user._id,
          items: [{ product: product._id, unitPrice: product.price, quantity: 1 }],
        } },
        { upsert: true, returnDocument: "after" },
      );
      console.log(`${username}'s order: ${order.id}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch((error) => {
  console.error("Could not seed the bookstore:", error.message);
  process.exitCode = 1;
});
