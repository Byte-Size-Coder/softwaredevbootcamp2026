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
  role: { type: String, enum: ["customer", "admin"], default: "customer" },

  googleId: { type: String, unique: true, sparse: true },
  githubId: { type: String, unique: true, sparse: true },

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
  // generate a random salt for the user
  // run the encryption function to create the hash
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
    if (error.code === 11000) return false;
    throw error;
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
  const user = await User.findById(id).select("username role").exec();

  if (user) {
    return { id: user._id, username: user.username, role: user.role };
  }
}

async function findOrCreateProviderUser(provider, providerId, prefix) {
  if (typeof provider !== "string" || typeof providerId !== "string") {
    throw new Error("Invalid provider or providerId");
  }

  const filter = { [`${provider}Id`]: providerId };

  console.log("filter: " + filter[`${provider}Id`]);

  const username = `${prefix}_${crypto.randomBytes(8).toString("hex")}`;

  console.log(username);

  try {
    // upsert means find the matching account or inser (creat new) if it doesnt exist
    // $setOnInsert sets the fields only if a new document is inserted (not when updating an existing one)
    return User.findOneAndUpdate(
      filter,
      { $setOnInsert: { username, role: "customer" } },
      { upsert: true, returnDocument: "after" },
    ).exec();
  } catch (error) {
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
