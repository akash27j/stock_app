const express = require("express");
const passport = require("passport");
const { register, login } = require("../controllers/authController");
const { generateAccessToken } = require("../utils/token");
const { sendOtp, verifyOtp } = require("../controllers/otpController");

const router = express.Router();

// Auth
router.post("/register", register);
router.post("/login", login);

// OTP
router.post("/send-otp", sendOtp);
router.post("/verify-otp", verifyOtp);

// Google OAuth
router.get("/google", passport.authenticate("google", { scope: ["profile", "email"] }));

router.get(
  "/google/callback",
  passport.authenticate("google", { failureRedirect: "/", session: false }),
  (req, res) => {
    const token = generateAccessToken(req.user);
    // ⬇️ redirect straight to the dashboard (token in query once)
    res.redirect(`http://localhost:3000/app/portfolio?token=${token}`);
  }
);

module.exports = router;
