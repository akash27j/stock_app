const express = require("express");
const { pool } = require("../config/db");
const authenticateJWT = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/me", authenticateJWT, async (req, res) => {
  try {
    const { id } = req.user;
    const result = await pool.query(
      "SELECT user_id, name, email FROM users WHERE user_id=$1",
      [id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: "User not found" });
    res.json(result.rows[0]);
  } catch (e) {
    res.status(500).json({ error: "Failed to fetch user profile" });
  }
});

module.exports = router;
