const mongoose = require("mongoose");
const crypto = require("crypto");
const { promisify } = require("util");

const deriveKey = promisify(crypto.scrypt);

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

async function createUser(username, password) {
  // generate a random salt for the user
  // run the encryption function to create the hash
  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = await deriveKey(password, salt, 64);

  try {
    await User.create({
      username,
      salt,
      passwordHash: passwordHash.toString("hex"),
    });

    return true;
  } catch (error) {
    console.error(error);
    return false;
  }
}

async function findUserByUsername(filterUsername) {
  return User.findOne({ username: filterUsername }).exec();
}

async function verifyPassword(user, password) {
  const candidate = await deriveKey(password, user.salt, 64);
  const storedHash = Buffer.from(user.passwordHash, "hex");

  return crypto.timingSafeEqual(candidate, storedHash);
}

async function findUserById(id) {
  const user = await User.findById(id).select("username").exec();

  if (user) {
    return { id: user._id, username: user.username };
  }
}

module.exports = {
  User,
  createUser,
  findUserByUsername,
  verifyPassword,
  findUserById,
};
