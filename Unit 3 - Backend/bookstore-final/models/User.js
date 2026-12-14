const mongoose = require("mongoose");
const crypto = require("crypto");
const { promisify } = require("util");

// promisify lets us await scrypt, which normally reports results via a callback.
const deriveKey = promisify(crypto.scrypt);

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    match: /^[a-z0-9_]{3,20}$/,
    unique: true,
  },
  role: { type: String, enum: ["customer", "admin"], default: "customer" },

  // A sparse index skips documents that omit this field. This lets local
  // accounts omit provider IDs while enforcing uniqueness for OAuth accounts.
  googleId: { type: String, unique: true, sparse: true },
  githubId: { type: String, unique: true, sparse: true },

  // Only local accounts need password fields. In required(), this is the user document.
  salt: {
    type: String,
    required() {
      return !this.googleId && !this.githubId;
    },
  },
  passwordHash: {
    type: String,
    required() {
      return !this.googleId && !this.githubId;
    },
  },
});

const User = mongoose.model("User", userSchema);

async function createUser(username, password, role = "customer") {
  // scrypt derives a one-way password hash. A unique salt makes identical passwords hash differently.
  const salt = crypto.randomBytes(16).toString("hex");
  const passwordHash = await deriveKey(password, salt, 64);

  try {
    await User.create({
      username,
      role,
      salt,
      passwordHash: passwordHash.toString("hex"),
    });

    return true;
  } catch (error) {
    // MongoDB reports a duplicate unique key with code 11000.
    if (error.code === 11000) return false;
    throw error;
  }
}

async function findUserByUsername(filterUsername) {
  return User.findOne({ username: filterUsername }).exec();
}

async function verifyPassword(user, password) {
  // OAuth-only accounts do not have a local password.
  if (!user.salt || !user.passwordHash) return false;
  const candidate = await deriveKey(password, user.salt, 64);
  const storedHash = Buffer.from(user.passwordHash, "hex");

  // Compare raw bytes. timingSafeEqual requires both buffers to have equal length.
  return storedHash.length === candidate.length && crypto.timingSafeEqual(candidate, storedHash);
}

async function findUserById(id) {
  // select limits the fields MongoDB returns. Mongoose also includes _id by default.
  const user = await User.findById(id).select("username role").exec();

  if (user) {
    return { id: user._id, username: user.username, role: user.role };
  }
}

async function findOrCreateProviderUser(provider, providerId, prefix) {
  if (typeof provider !== "string" || typeof providerId !== "string") {
    throw new Error("Invalid provider or providerId");
  }

  // Square brackets compute the property name, such as googleId or githubId.
  const filter = { [`${provider}Id`]: providerId };

  const username = `${prefix}_${crypto.randomBytes(8).toString("hex")}`;

  try {
    // An upsert finds an existing account or inserts one in a single operation.
    // $setOnInsert gives new accounts a username and role while preserving existing values.
    // returnDocument: "after" gives Passport the account after the operation.
    return await User.findOneAndUpdate(
      filter,
      { $setOnInsert: { username, role: "customer" } },
      { upsert: true, returnDocument: "after" },
    ).exec();
  } catch (error) {
    // Two first logins can race. The unique index ensures they share one account.
    if (error.code === 11000) {
      const existing = await User.findOne(filter);
      if (existing) return existing;
    }
    throw error;
  }
}

function findOrCreateGoogleUser(googleId) {
  return findOrCreateProviderUser("google", googleId, "g");
}

function findOrCreateGithubUser(githubId) {
  return findOrCreateProviderUser("github", githubId, "git");
}

module.exports = {
  User,
  createUser,
  findUserByUsername,
  verifyPassword,
  findUserById,
  findOrCreateGoogleUser,
  findOrCreateGithubUser,
};
