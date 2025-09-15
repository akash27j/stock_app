const Stock = require("../models/Stock");
const Portfolio = require("../models/Portfolio");

// ➝ Add a single stock
exports.addStock = async (req, res) => {
  try {
    const { portfolioId, name, exchange, quantity, avgPrice, currentPrice, prevClose } = req.body;

    if (!portfolioId || !name || !exchange || !quantity || !avgPrice) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const portfolio = await Portfolio.findByPk(portfolioId);
    if (!portfolio) return res.status(404).json({ error: "Portfolio not found" });

    const stock = await Stock.create({
      portfolioId,
      name,
      exchange,
      quantity,
      avgPrice,
      currentPrice: currentPrice ?? avgPrice,
      prevClose: prevClose ?? avgPrice,
    });

    res.status(201).json(stock);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

// ➝ Get all stocks in a portfolio
exports.getStocksByPortfolio = async (req, res) => {
  try {
    const { portfolioId } = req.params;
    const stocks = await Stock.findAll({ where: { portfolioId } });
    res.json(stocks);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

// ➝ Bulk add stocks (from CSV or array)
exports.bulkAddStocks = async (req, res) => {
  try {
    const { portfolioId, stocks } = req.body; // stocks = array of stock objects

    if (!portfolioId || !Array.isArray(stocks) || stocks.length === 0) {
      return res.status(400).json({ error: "Portfolio ID and valid stocks array required" });
    }

    const portfolio = await Portfolio.findByPk(portfolioId);
    if (!portfolio) return res.status(404).json({ error: "Portfolio not found" });

    const created = await Stock.bulkCreate(
      stocks.map((s) => ({
        portfolioId,
        name: s.name,
        exchange: s.exchange,
        quantity: s.quantity,
        avgPrice: s.avgPrice,
        currentPrice: s.currentPrice ?? s.avgPrice,
        prevClose: s.prevClose ?? s.avgPrice,
      }))
    );

    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};

// ➝ Sell stock (reduce quantity)
exports.sellStock = async (req, res) => {
  try {
    const { stockId } = req.params;
    const { quantity } = req.body;

    const stock = await Stock.findByPk(stockId);
    if (!stock) return res.status(404).json({ error: "Stock not found" });

    if (quantity <= 0 || quantity > stock.quantity) {
      return res.status(400).json({ error: "Invalid sell quantity" });
    }

    stock.quantity -= quantity;

    if (stock.quantity === 0) {
      await stock.destroy();
      return res.json({ message: "Stock fully sold and removed" });
    } else {
      await stock.save();
      return res.json(stock);
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
};
