const express = require("express");
const passport = require("passport");
const { register, login } = require("../controllers/authController");
const { sendOtp, verifyOtp } = require("../controllers/otpController");

const router = express.Router();

// Auth
router.post("/register", register);
router.post("/login", login);

// Google OAuth
router.get("/google", passport.authenticate("google", { scope: ["profile", "email"] }));
router.get(
  "/google/callback",
  passport.authenticate("google", { failureRedirect: "/", session: false }),
  (req, res) => {
    const user = req.user;
    const { generateAccessToken } = require("../utils/token");
    const accessToken = generateAccessToken(user);
    res.redirect(`http://localhost:3000/success?token=${accessToken}`);
  }
);

// OTP
router.post("/send-otp", sendOtp);
router.post("/verify-otp", verifyOtp);

module.exports = router;
