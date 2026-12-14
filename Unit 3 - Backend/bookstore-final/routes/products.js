const express = require("express");
const mongoose = require("mongoose");
const Product = require("../models/Product");
const { requireAuthentication, requireAdmin } = require("../middleware");

const router = express.Router();

// Both roles can read the catalog. Every handler below requires a signed-in user.
router.use(requireAuthentication);

// Express matches routes in declaration order, so /catalog goes before /:id.
router.get(["/", "/catalog"], async (req, res) => {
  // In /catalog?category=books&page=2, the values after ? come from req.query.
  // Repeating a parameter can produce an array, so check types before conversion.
  const { category, filterCategory = category, minPrice, maxPrice, page = "1", limit = "5" } = req.query;
  const values = [category, filterCategory, minPrice, maxPrice, page, limit];
  if (values.some((value) => value !== undefined && typeof value !== "string")) {
    return res.status(400).json({ error: "Supply a single value for each filter." });
  }

  const pageNumber = Number(page);
  const pageSize = Number(limit);
  // With five items per page, page 1 skips zero items and page 2 skips five.
  const offset = (pageNumber - 1) * pageSize;
  if (!Number.isSafeInteger(pageNumber) || pageNumber < 1 ||
      !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100 ||
      !Number.isSafeInteger(offset)) {
    return res.status(400).json({ error: "Use a positive page and a limit from 1 to 100." });
  }

  // An empty filter matches every product. Adding a category or price limits the result.
  // MongoDB's $gte and $lte operators include the minimum and maximum themselves.
  const filter = {};
  if (filterCategory) filter.category = filterCategory;
  const price = {};
  for (const [input, operator] of [[minPrice, "$gte"], [maxPrice, "$lte"]]) {
    if (input === undefined || input === "") continue;
    const bound = Number(input);
    if (!input.trim() || !Number.isFinite(bound) || bound < 0) {
      return res.status(400).json({ error: "Price filters must be nonnegative numbers." });
    }
    price[operator] = bound;
  }
  if (price.$gte !== undefined && price.$lte !== undefined && price.$gte > price.$lte) {
    return res.status(400).json({ error: "minPrice cannot exceed maxPrice." });
  }
  if (Object.keys(price).length) filter.price = price;

  // Sorting by ID breaks ties so products of the same price have a consistent order.
  // Run both queries together. One returns the current page, and the other
  // counts every matching product so the browser can show the number of pages.
  const [items, totalItems] = await Promise.all([
    Product.find(filter).sort({ price: 1, _id: 1 }).skip(offset).limit(pageSize),
    Product.countDocuments(filter),
  ]);
  return res.json({
    items,
    totalItems,
    totalPages: Math.ceil(totalItems / pageSize),
    page: pageNumber,
    limit: pageSize,
  });
});

router.get("/:id", async (req, res) => {
  // :id captures part of the URL as req.params.id. A badly formatted ID is
  // a 400, while a valid ID with no matching document is a 404.
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return res.status(400).json({ error: "Invalid product ID." });
  }
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ error: "Product not found." });
  return res.json(product);
});

// Hiding the form in the browser helps the UI. This middleware enforces the actual rule.
router.post("/", requireAdmin, async (req, res) => {
  // Select the fields we accept. Mongoose then checks the model rules, such as
  // whether the name is blank or the price has too many decimal places.
  const { name, category, price } = req.body ?? {};
  if (typeof name !== "string" || typeof category !== "string" || !Number.isFinite(price)) {
    return res.status(400).json({ error: "Provide a name, category, and numeric price." });
  }

  try {
    const product = await Product.create({ name, category, price });
    return res.status(201).json(product);
  } catch (error) {
    if (error.name !== "ValidationError") throw error;
    return res.status(400).json({ error: error.message });
  }
});

module.exports = router;
