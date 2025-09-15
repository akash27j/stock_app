const { pool } = require("../config/db");
const yahooFinance = require('yahoo-finance2').default;

/**
 * Get all portfolios for the logged-in user
 */
exports.getPortfolios = async (req, res) => {
  try {
    const userId = req.user.id;

    // Get user type to determine max portfolios
    const userTypeRes = await pool.query(
      `SELECT ut.max_portfolios 
       FROM users u
       JOIN user_types ut ON u.type_id = ut.type_id
       WHERE u.user_id = $1`,
      [userId]
    );

    // fetch portfolios
    const portfolios = await pool.query(
      "SELECT * FROM portfolios WHERE user_id = $1 AND is_active = TRUE ORDER BY created_at ASC",
      [userId]
    );

    // attach stocks summary to each portfolio
    for (let p of portfolios.rows) {
      const stocks = await pool.query(
        `SELECT ps.quantity, ps.avg_buy_price, s.stock_symbol, s.company_name
         FROM portfolio_stocks ps
         JOIN stocks s ON ps.stock_id = s.stock_id
         WHERE ps.portfolio_id = $1`,
        [p.portfolio_id]
      );
      p.stocks = stocks.rows;
    }

    res.json({ 
      portfolios: portfolios.rows,
      maxPortfolios: userTypeRes.rows[0]?.max_portfolios || 3
    });
  } catch (err) {
    console.error("Error fetching portfolios:", err);
    res.status(500).json({ error: "Server error fetching portfolios" });
  }
};

/**
 * Create a new portfolio (check user type limits)
 */
exports.createPortfolio = async (req, res) => {
  try {
    const userId = req.user.id;
    const { name, description } = req.body;

    if (!name) {
      return res.status(400).json({ error: "Portfolio name is required" });
    }

    // Get user type and current portfolio count
    const userData = await pool.query(
      `SELECT ut.max_portfolios, COUNT(p.portfolio_id) as current_count
       FROM users u
       JOIN user_types ut ON u.type_id = ut.type_id
       LEFT JOIN portfolios p ON u.user_id = p.user_id AND p.is_active = TRUE
       WHERE u.user_id = $1
       GROUP BY ut.max_portfolios`,
      [userId]
    );

    if (userData.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    const maxPortfolios = userData.rows[0].max_portfolios;
    const currentCount = parseInt(userData.rows[0].current_count);

    if (currentCount >= maxPortfolios) {
      return res.status(400).json({ 
        error: `Maximum limit of ${maxPortfolios} portfolios reached for your account type` 
      });
    }

    const result = await pool.query(
      "INSERT INTO portfolios (user_id, name, description) VALUES ($1, $2, $3) RETURNING *",
      [userId, name, description || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error("Error creating portfolio:", err);
    res.status(500).json({ error: "Server error creating portfolio" });
  }
};

/**
 * Get portfolio dashboard data (portfolios + top stocks)
 */
exports.getDashboardData = async (req, res) => {
  try {
    const userId = req.user.id;

    // Get user type info
    const userTypeRes = await pool.query(
      `SELECT ut.type_name, ut.max_portfolios 
       FROM users u
       JOIN user_types ut ON u.type_id = ut.type_id
       WHERE u.user_id = $1`,
      [userId]
    );

    // 1. Fetch all active portfolios for the user
    const portfoliosResult = await pool.query(
      "SELECT * FROM portfolios WHERE user_id = $1 AND is_active = TRUE ORDER BY created_at ASC",
      [userId]
    );

    let portfolios = portfoliosResult.rows;

    // 2. For each portfolio, calculate total investment and PnL
    for (let portfolio of portfolios) {
      const stocksRes = await pool.query(
        `SELECT ps.quantity, ps.avg_buy_price, s.stock_symbol, s.company_name
         FROM portfolio_stocks ps
         JOIN stocks s ON ps.stock_id = s.stock_id
         WHERE ps.portfolio_id = $1`,
        [portfolio.portfolio_id]
      );

      let totalInvestment = 0;
      let currentValue = 0;

      for (let stock of stocksRes.rows) {
        try {
          const quote = await yahooFinance.quote(stock.stock_symbol);
          stock.currentPrice = quote.regularMarketPrice;
          stock.prevClose = quote.regularMarketPreviousClose;
        } catch (err) {
          console.error(`Error fetching price for ${stock.stock_symbol}:`, err);
          stock.currentPrice = stock.avg_buy_price;
          stock.prevClose = stock.avg_buy_price;
        }

        totalInvestment += stock.quantity * stock.avg_buy_price;
        currentValue += stock.quantity * stock.currentPrice;
      }

      portfolio.investment = totalInvestment;
      portfolio.currentValue = currentValue;
      portfolio.pnl = currentValue - totalInvestment;
      portfolio.stocks = stocksRes.rows;
    }

    // 3. Get Top 5 Stocks by total quantity across all user's portfolios
    const topStocksResult = await pool.query(
      `SELECT 
        s.stock_symbol,
        s.company_name as name,
        SUM(ps.quantity) as total_quantity,
        AVG(ps.avg_buy_price) as avg_price
       FROM portfolio_stocks ps
       JOIN portfolios p ON ps.portfolio_id = p.portfolio_id
       JOIN stocks s ON ps.stock_id = s.stock_id
       WHERE p.user_id = $1
       GROUP BY s.stock_id, s.company_name, s.stock_symbol
       ORDER BY total_quantity DESC
       LIMIT 5`,
      [userId]
    );

    // 4. Get live prices for top stocks
    const topWinnersWithPrices = await Promise.all(
      topStocksResult.rows.map(async (stock) => {
        try {
          const quote = await yahooFinance.quote(stock.stock_symbol);
          return {
            ...stock,
            currentPrice: quote.regularMarketPrice,
            change: (quote.regularMarketPrice - stock.avg_price) * stock.total_quantity
          };
        } catch (err) {
          return { ...stock, currentPrice: stock.avg_price, change: 0 };
        }
      })
    );

    // 5. Get Top 5 Losers
    const topLosers = topWinnersWithPrices
      .filter(stock => stock.change < 0)
      .sort((a, b) => a.change - b.change)
      .slice(0, 5);

    res.json({
      portfolios,
      topWinners: topWinnersWithPrices.filter(stock => stock.change >= 0).slice(0, 5),
      topLosers,
      userType: userTypeRes.rows[0]?.type_name || 'standard',
      maxPortfolios: userTypeRes.rows[0]?.max_portfolios || 3
    });

  } catch (err) {
    console.error("Error fetching dashboard data:", err);
    res.status(500).json({ error: "Server error fetching dashboard" });
  }
};

/**
 * Add a stock manually to a portfolio
 */
exports.addStock = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const userId = req.user.id;
    const portfolioId = req.params.id;
    const { stock_symbol, quantity, avg_buy_price, exchange, companyName } = req.body;

    // verify portfolio belongs to user
    const portfolio = await client.query(
      "SELECT * FROM portfolios WHERE portfolio_id = $1 AND user_id = $2",
      [portfolioId, userId]
    );
    if (portfolio.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(403).json({ error: "Portfolio not found or not yours" });
    }

    // 1. Get or create stock to get stock_id
    let stockRes = await client.query(
      "SELECT stock_id FROM stocks WHERE stock_symbol = $1",
      [stock_symbol]
    );

    let stockId;
    if (stockRes.rows.length === 0) {
      // Create new stock entry
      const newStock = await client.query(
        "INSERT INTO stocks (stock_symbol, company_name, exchange) VALUES ($1, $2, $3) RETURNING stock_id",
        [stock_symbol, companyName || stock_symbol, exchange || 'NSE']
      );
      stockId = newStock.rows[0].stock_id;
    } else {
      stockId = stockRes.rows[0].stock_id;
    }

    // 2. Check if stock already exists in portfolio
    const existing = await client.query(
      "SELECT * FROM portfolio_stocks WHERE portfolio_id = $1 AND stock_id = $2",
      [portfolioId, stockId]
    );

    let result;
    if (existing.rows.length > 0) {
      // update existing stock
      const old = existing.rows[0];
      const totalQty = parseInt(old.quantity) + parseInt(quantity);
      const newAvg = (old.avg_buy_price * old.quantity + avg_buy_price * quantity) / totalQty;

      result = await client.query(
        "UPDATE portfolio_stocks SET quantity = $1, avg_buy_price = $2 WHERE portfolio_id = $3 AND stock_id = $4 RETURNING *",
        [totalQty, newAvg, portfolioId, stockId]
      );
    } else {
      // insert new stock
      result = await client.query(
        "INSERT INTO portfolio_stocks (portfolio_id, stock_id, quantity, avg_buy_price) VALUES ($1, $2, $3, $4) RETURNING *",
        [portfolioId, stockId, quantity, avg_buy_price]
      );
    }

    // 3. Add to transactions
    await client.query(
      `INSERT INTO portfolio_transactions 
       (portfolio_id, stock_symbol, is_buy, quantity, price, charges, txn_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [portfolioId, stock_symbol, true, quantity, avg_buy_price, 0, new Date()]
    );

    await client.query('COMMIT');

    res.status(201).json({
      id: result.rows[0].stock_id,
      symbol: stock_symbol,
      quantity: parseInt(result.rows[0].quantity),
      avgPrice: parseFloat(result.rows[0].avg_buy_price)
    });

  } catch (err) {
    await client.query('ROLLBACK');
    console.error("Error adding stock:", err);
    res.status(500).json({ error: "Server error adding stock" });
  } finally {
    client.release();
  }
};

/**
 * Get top 5 stocks across all portfolios of a user
 */
exports.getTopStocks = async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await pool.query(
      `SELECT s.stock_symbol, s.company_name, 
              SUM(ps.quantity) as total_quantity, 
              ROUND(AVG(ps.avg_buy_price),2) as avg_price
       FROM portfolio_stocks ps
       JOIN portfolios p ON ps.portfolio_id = p.portfolio_id
       JOIN stocks s ON ps.stock_id = s.stock_id
       WHERE p.user_id = $1
       GROUP BY s.stock_id, s.company_name, s.stock_symbol
       ORDER BY total_quantity DESC
       LIMIT 5`,
      [userId]
    );

    res.json({ top_stocks: result.rows });
  } catch (err) {
    console.error("Error fetching top stocks:", err);
    res.status(500).json({ error: "Server error fetching top stocks" });
  }
};