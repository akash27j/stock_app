const express = require("express");
const router = express.Router();

// A) Yahoo-finance2 (free, delayed)
const yahoo = require("yahoo-finance2").default;

router.get("/quote", async (req, res) => {
  try {
    const symbol = req.query.symbol || "TCS.NS"; // NSE: use .NS suffix
    const q = await yahoo.quote(symbol);
    res.json({
      symbol,
      price: q?.regularMarketPrice ?? null,
      currency: q?.currency ?? null,
      exchange: q?.fullExchangeName ?? null,
      ts: q?.regularMarketTime ?? null,
      source: "yahoo-finance2 (delayed)"
    });
  } catch (e) {
    res.status(500).json({ error: "Quote failed" });
  }
});

module.exports = router;
