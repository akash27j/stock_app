const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const { pool } = require("../config/db");
require("dotenv").config();

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Use oauth_id instead of google_id
        let result = await pool.query("SELECT * FROM users WHERE oauth_id=$1", [profile.id]);

        if (result.rows.length === 0) {
          // Create user with standard type (type_id = 1)
          result = await pool.query(
            "INSERT INTO users (oauth_id, oauth_provider, email, name, type_id) VALUES ($1, $2, $3, $4, 1) RETURNING *",
            [profile.id, 'google', profile.emails[0].value, profile.displayName]
          );
        }

        return done(null, result.rows[0]);
      } catch (err) {
        return done(err, null);
      }
    }
  )
);

passport.serializeUser((user, done) => done(null, user.user_id));
passport.deserializeUser(async (id, done) => {
  const result = await pool.query("SELECT * FROM users WHERE user_id=$1", [id]);
  done(null, result.rows[0]);
});

module.exports = passport;