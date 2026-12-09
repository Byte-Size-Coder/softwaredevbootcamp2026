const express = require("express");
const ProductModel = require("../models/Product");
const { requireAuthentication, requireAdmin } = require("../middleware");

const router = express.Router();
// runs before any route gets called to ensure the user is authenticated
router.use(requireAuthentication);

router.get("/catalog", async (req, res) => {
  const { category } = req.query;

  if (category !== undefined && typeof category !== "string") {
    return res.status(400).json({ error: "Choose a single category." });
  }

  const filter = category ? { category } : {};
  const products = await ProductModel.find(filter).sort({ name: 1, _id: 1 });
  return res.json(products);
});

router.post("/", requireAdmin, async (req, res) => {
  const { name, category, price } = req.body;

  try {
    const product = await ProductModel.create({ name, category, price });
    return res.status(201).json(product);
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

module.exports = router;
