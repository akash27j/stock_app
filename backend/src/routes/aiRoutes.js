const express = require("express");
const router = express.Router();
const { chat } = require("../controllers/aiController");
// const auth = require("../middleware/authMiddleware"); // enable later if you want

router.post("/chat", /* auth, */ chat);
module.exports = router;
