const express = require("express");
const yahooFinance = require("yahoo-finance2").default;
const authenticateJWT = require("../middleware/authMiddleware");

const router = express.Router();

// Fetch live stock price
router.get("/price/:symbol", authenticateJWT, async (req, res) => {
  try {
    const symbol = req.params.symbol;
    const result = await yahooFinance.quote(symbol);

    res.json({
      symbol: result.symbol,
      name: result.shortName,
      currentPrice: result.regularMarketPrice,
      prevClose: result.regularMarketPreviousClose,
      currency: result.currency,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch stock price" });
  }
});

module.exports = router;
