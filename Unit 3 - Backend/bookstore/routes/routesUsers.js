const express = require("express");

const UserModel = require("../models/User");

const router = express.Router();

router.post("/", async (req, res) => {
  const { name, email, address } = req.body;

  try {
    const user = await UserModel.create({ name, email, address });
    res.status(201).json(user);
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ error: error.message });
    }

    if (error.code === 11000) {
      return res
        .status(409)
        .json({ error: "A user with that email already exists." });
    }

    console.error(error);
    res.status(500).json({ error: "Could not create user." });
  }
});

// route to get all users
router.get("/", (req, res) => {
  res.json({ message: "Get all users" });
});

// route to get a single user by ID
router.get("/:id", (req, res) => {
  const userId = parseInt(req.params.id);
  res.json({ message: `Get user with ID ${userId}` });
});

// CRUD
// Create (post request)
// Read (get request)
// Update (put request)
// Delete (delete request)

module.exports = router;
