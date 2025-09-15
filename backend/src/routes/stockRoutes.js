const express = require("express");
const yahooFinance = require("yahoo-finance2").default;
const authenticateJWT = require("../middleware/authMiddleware");
const stockController = require("../controllers/stockController");

const router = express.Router();

// Example route
router.get("/", (req, res) => {
  res.json({ message: "Stocks route works!" });
});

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

// ➝ Add a single stock
router.post("/add", authenticateJWT, stockController.addStock);

// ➝ Get all stocks in a portfolio
router.get("/:portfolioId", authenticateJWT, stockController.getStocksByPortfolio);

// ➝ Bulk add stocks (CSV or array of stocks)
router.post("/bulk", authenticateJWT, stockController.bulkAddStocks);

// ➝ Sell stock
router.put("/sell/:stockId", authenticateJWT, stockController.sellStock);

module.exports = router;
