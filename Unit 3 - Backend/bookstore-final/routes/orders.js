const express = require("express");
const mongoose = require("mongoose");
const { requireAuthentication } = require("../middleware");
const OrderModel = require("../models/Order");

const router = express.Router();

router.use(requireAuthentication);

router.get("/", async (req, res) => {
  // Passport supplies the owner ID. A query parameter cannot change whose orders are listed.
  const orders = await OrderModel.find({ user: req.user.id });

  return res.json(orders);
});

router.get("/:id", async (req, res) => {
  const incomingId = req.params.id;

  if (!mongoose.isObjectIdOrHexString(incomingId)) {
    return res.status(400).json({ error: "Invalid order ID." });
  }

  // Match ID and owner together. Returning 404 also keeps other users' order IDs private.
  // populate replaces each product ID in this response with the matching
  // product's name and category. unitPrice still comes from the order item.
  const order = await OrderModel.findOne({ _id: incomingId, user: req.user.id })
    .populate("items.product", "name category");

  if (!order) {
    return res.status(404).json({ error: "Order not found." });
  }

  return res.json(order);
});

module.exports = router;
