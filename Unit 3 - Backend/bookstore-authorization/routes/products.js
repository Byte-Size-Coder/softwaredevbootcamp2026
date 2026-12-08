const express = require("express");
const Product = require("../models/Product");
const { requireAuthentication } = require("../middleware");

const router = express.Router();
router.use(requireAuthentication);

router.get("/catalog", async (req, res) => {
  const { category } = req.query;

  if (category !== undefined && typeof category !== "string") {
    return res.status(400).json({ error: "Choose a single category." });
  }

  const filter = category ? { category } : {};
  const products = await Product.find(filter).sort({ name: 1, _id: 1 });
  return res.json(products);
});

router.post("/", (req, res) => {
  // Lesson: require the admin role before validating and creating a book.
  res.status(501).json({ error: "Book creation is a lesson exercise." });
});

module.exports = router;
