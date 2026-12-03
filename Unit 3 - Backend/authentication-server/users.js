const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    match: /^[a-z0-9_]{3,20}$/,
    unique: true,
  },
  salt: { type: String, required: true },
  passwordHash: { type: String, required: true },
});

const User = mongoose.model("User", userSchema);

module.exports = {
  User,
};
