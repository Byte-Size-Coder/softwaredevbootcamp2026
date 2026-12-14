const express = require("express");
const passport = require("passport");
const { Strategy: GoogleStrategy } = require("passport-google-oauth20");
const { Strategy: GithubStrategy } = require("passport-github2");

const {
  findOrCreateGoogleUser,
  findOrCreateGithubUser,
} = require("../models/User");

const router = express.Router();

// Both providers follow the same Passport callback pattern. Pass in the
// account lookup for the specific provider so each uses its own ID field.
function verifyWith(findOrCreateUser) {
  // Passport has already retrieved the provider profile at this point.
  // The leading underscores mark token arguments this app does not use.
  return async (_accessToken, _refreshToken, profile, done) => {
    try {
      const user = await findOrCreateUser(profile.id);

      return done(null, { id: user.id });
    } catch (error) {
      return done(error);
    }
  };
}

function addProviderRoutes(provider, Strategy, config, findOrCreateUser, startOptions) {
  // Each provider is optional. Local login works with no provider credentials.
  if (!config.clientID || !config.clientSecret || !config.callbackURL) {
    router.get([`/${provider}`, `/${provider}/callback`], (req, res) => {
      return res.redirect("/login?error=oauth_unavailable");
    });
    return;
  }

  passport.use(new Strategy(config, verifyWith(findOrCreateUser)));

  // This route redirects the browser to the provider's sign-in page.
  // The user enters their provider credentials there.
  router.get(`/${provider}`, passport.authenticate(provider, startOptions));

  // After approval, the provider sends the browser back with an authorization
  // code. Passport exchanges the code, fetches the profile, then calls verify.
  // On success, Passport starts the same app session used for local sign-in.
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

// Passport stores a random state value in the session and checks it on callback.
addProviderRoutes("google", GoogleStrategy, google, findOrCreateGoogleUser, {
  scope: ["profile"],
});

const github = {
  clientID: process.env.GITHUB_CLIENT_ID,
  clientSecret: process.env.GITHUB_CLIENT_SECRET,
  callbackURL: process.env.GITHUB_CALLBACK_URL,
  state: true,
};

// The GitHub profile ID identifies the account, so email access is unnecessary.
addProviderRoutes("github", GithubStrategy, github, findOrCreateGithubUser, {});

module.exports = router;
