const express = require("express");
const passport = require("passport");
const { Strategy: GoogleStrategy } = require("passport-google-oauth20");
const { Strategy: GithubStrategy } = require("passport-github2");

const {
  findOrCreateGoogleUser,
  findOrCreateGithubUser,
} = require("../models/User");

const router = express.Router();

function verifyWith(findOrCreateUser) {
  return async (_accessToken, _refreshToken, profile, done) => {
    try {
      const user = await findOrCreateUser(profile.id);

      console.log(user);

      return done(null, { id: user.id });
    } catch (error) {
      return done(error);
    }
  };
}

function addProviderRoutes(provider, startOptions, configued) {
  if (!configued) {
    router.get([`${provider}`, `${provider}/callback`], (req, res, next) => {
      return res.redirect("/login?error=oauth_unavailable");
    });
    return;
  }

  console.log(`Configuring OAuth provider: ${provider}`);

  // Starts the authentication process with the specified provider
  router.get(`/${provider}`, passport.authenticate(provider, startOptions));

  // This is when the provider redirects back to our application after authentication (either failed or sucess)
  router.get(
    `/${provider}/callback`,
    passport.authenticate(provider, {
      failureRedirect: "/login?error=oauth_failed",
      successRedirect: "/catalog",
    }),
  );
}

const google = {
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: process.env.GOOGLE_CALLBACK_URL,
  state: true,
};

const googleConfigured =
  google.clientID && google.clientSecret && google.callbackURL;

passport.use(new GoogleStrategy(google, verifyWith(findOrCreateGoogleUser)));

addProviderRoutes("google", { scope: ["profile"] }, googleConfigured);

const github = {
  clientID: process.env.GITHUB_CLIENT_ID,
  clientSecret: process.env.GITHUB_CLIENT_SECRET,
  callbackURL: process.env.GITHUB_CALLBACK_URL,
  state: true,
};

const githubConfigured =
  github.clientID && github.clientSecret && github.callbackURL;

passport.use(new GithubStrategy(github, verifyWith(findOrCreateGithubUser)));

addProviderRoutes("github", { scope: ["user:email"] }, githubConfigured);

module.exports = router;
