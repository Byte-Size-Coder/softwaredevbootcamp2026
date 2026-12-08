const express = require("express");
const { requireAuthentication } = require("../middleware");

const router = express.Router();

router.use(requireAuthentication);

router.get("/", (req, res) => {
  // Lesson: query orders using the signed-in user's ID as the owner.
  res.status(501).json({ error: "My orders is a lesson exercise." });
});

router.get("/:id", (req, res) => {
  // Lesson: validate the ID, load the order, and check its owner before returning it.
  res.status(501).json({ error: "Order details is a lesson exercise." });
});

module.exports = router;
