const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const pool = require("./config/db");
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
        let result = await pool.query("SELECT * FROM users WHERE google_id=$1", [profile.id]);

        if (result.rows.length === 0) {
          result = await pool.query(
            "INSERT INTO users (google_id, email, username) VALUES ($1, $2, $3) RETURNING *",
            [profile.id, profile.emails[0].value, profile.displayName]
          );
        }

        return done(null, result.rows[0]);
      } catch (err) {
        return done(err, null);
      }
    }
  )
);

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser(async (id, done) => {
  const result = await pool.query("SELECT * FROM users WHERE id=$1", [id]);
  done(null, result.rows[0]);
});
