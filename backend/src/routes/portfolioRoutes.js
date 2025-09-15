const express = require("express");
const { pool } = require("../config/db");
const authenticateJWT = require("../middleware/authMiddleware");
const yahooFinance = require('yahoo-finance2').default;
const router = express.Router();

// ========== GET DASHBOARD DATA ==========
// ========== GET DASHBOARD DATA ==========
router.get('/dashboard/data', authenticateJWT, async (req, res) => {
  try {
    const userId = req.user.id;

    // Get all portfolios
    const portfoliosRes = await pool.query(
      `SELECT p.portfolio_id, p.name, p.description, p.created_at
       FROM portfolios p
       WHERE p.user_id = $1 AND p.is_active = TRUE
       ORDER BY p.created_at ASC`,
      [userId]
    );

    // Get all portfolio stocks with avg buy price + qty
    const stocksRes = await pool.query(
      `SELECT ps.portfolio_id, ps.quantity, ps.avg_buy_price, s.stock_symbol, s.company_name
       FROM portfolio_stocks ps
       JOIN stocks s ON ps.stock_id = s.stock_id
       JOIN portfolios p ON ps.portfolio_id = p.portfolio_id
       WHERE p.user_id = $1`,
      [userId]
    );

    // Group stocks by portfolio
    const portfolioStocks = {};
    for (let stock of stocksRes.rows) {
      if (!portfolioStocks[stock.portfolio_id]) portfolioStocks[stock.portfolio_id] = [];
      portfolioStocks[stock.portfolio_id].push(stock);
    }

    // Calculate each portfolio's investment, current_value, pnl
    const portfolios = await Promise.all(
      portfoliosRes.rows.map(async (p) => {
        const stocks = portfolioStocks[p.portfolio_id] || [];
        let investment = 0;
        let currentValue = 0;

        for (let stock of stocks) {
          investment += stock.avg_buy_price * stock.quantity;

          try {
            const quote = await yahooFinance.quote(stock.stock_symbol);
            currentValue += (quote.regularMarketPrice || stock.avg_buy_price) * stock.quantity;
          } catch (err) {
            console.error(`Price fetch failed for ${stock.stock_symbol}:`, err);
            currentValue += stock.avg_buy_price * stock.quantity;
          }
        }

        const pnlValue = parseFloat((currentValue - investment).toFixed(2));
        const pnlPercent = investment > 0 ? parseFloat(((pnlValue / investment) * 100).toFixed(2)) : 0;
        
        return {
          portfolio_id: p.portfolio_id,
          name: p.name,
          description: p.description,
          investment: parseFloat(investment.toFixed(2)),
          current_value: parseFloat(currentValue.toFixed(2)),
          pnl: pnlValue,
          pnl_percent: pnlPercent,
          is_profit: pnlValue >= 0 // Boolean flag for frontend color coding
        };
      })
    );

    // Calculate performance for each stock
    const stockPerformance = [];
    for (let stock of stocksRes.rows) {
      let currentPrice = stock.avg_buy_price;
      
      try {
        const quote = await yahooFinance.quote(stock.stock_symbol);
        currentPrice = quote.regularMarketPrice || stock.avg_buy_price;
      } catch (err) {
        console.error(`Price fetch failed for ${stock.stock_symbol}:`, err);
      }
      
      const investment = stock.avg_buy_price * stock.quantity;
      const currentValue = currentPrice * stock.quantity;
      const pnlValue = parseFloat((currentValue - investment).toFixed(2));
      const pnlPercent = investment > 0 ? parseFloat(((pnlValue / investment) * 100).toFixed(2)) : 0;
      
      stockPerformance.push({
        symbol: stock.stock_symbol,
        name: stock.company_name,
        quantity: stock.quantity,
        avg_buy_price: stock.avg_buy_price,
        current_price: currentPrice,
        investment: parseFloat(investment.toFixed(2)),
        current_value: parseFloat(currentValue.toFixed(2)),
        pnl: pnlValue,
        pnl_percent: pnlPercent,
        is_profit: pnlValue >= 0
      });
    }

    // Get top performers (winners) - sort by highest P&L value
    const topPerformers = [...stockPerformance]
      .sort((a, b) => b.pnl - a.pnl)
      .slice(0, 5);

    // Get least performers (losers) - sort by lowest P&L value
    const leastPerformers = [...stockPerformance]
      .sort((a, b) => a.pnl - b.pnl)
      .slice(0, 5);

    
    // 6. Get Sector Analysis Data
    const sectorInvestment = await pool.query(
      `SELECT 
          s.sector,
          SUM(ps.quantity * ps.avg_buy_price) AS total_investment,
          ROUND(
              100 * SUM(ps.quantity * ps.avg_buy_price) 
              / SUM(SUM(ps.quantity * ps.avg_buy_price)) OVER (), 
              2
          ) AS percentage_contribution
       FROM portfolio_stocks ps
       JOIN portfolios p ON ps.portfolio_id = p.portfolio_id
       JOIN users u ON p.user_id = u.user_id
       JOIN stocks s ON ps.stock_id = s.stock_id
       WHERE u.user_id = $1
       GROUP BY s.sector
       ORDER BY total_investment DESC`,
      [userId]
    );
// In the GET /dashboard/data endpoint, update the sectorCompanies query:
const sectorCompanies = await pool.query(
  `SELECT 
      s.sector,
      COUNT(DISTINCT ps.stock_id) AS companies_invested,
      ROUND(
          100.0 * COUNT(DISTINCT ps.stock_id) 
          / SUM(COUNT(DISTINCT ps.stock_id)) OVER (), 
          2
      ) AS percentage_contribution,
      ARRAY_AGG(DISTINCT s.company_name) AS company_names
   FROM portfolio_stocks ps
   JOIN portfolios p ON ps.portfolio_id = p.portfolio_id
   JOIN users u ON p.user_id = u.user_id
   JOIN stocks s ON ps.stock_id = s.stock_id
   WHERE u.user_id = $1
   GROUP BY s.sector
   ORDER BY companies_invested DESC`,
  [userId]
);

    // Get user type info
    const userTypeRes = await pool.query(
      `SELECT ut.max_portfolios, ut.type_name
       FROM users u
       JOIN user_types ut ON u.type_id = ut.type_id
       WHERE u.user_id = $1`,
      [userId]
    );
    
    res.json({
      portfolios: portfolios,
      topWinners: topPerformers,
      topLosers: leastPerformers,
      sectorData: {
        byInvestment: sectorInvestment.rows,
        byCompanies: sectorCompanies.rows
      },
      maxPortfolios: userTypeRes.rows[0]?.max_portfolios || 3,
      userType: userTypeRes.rows[0]?.type_name || 'standard'
    });
    
  } catch (err) {
    console.error("Error in getDashboardData:", err);
    res.status(500).json({ error: "Failed to fetch dashboard data" });
  }
});

// ========== GET ALL PORTFOLIOS ==========
router.get("/", authenticateJWT, async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM portfolios WHERE is_active=TRUE AND user_id=$1 ORDER BY created_at ASC", 
      [req.user.id]
    );
    
    // Get user type for max portfolios
    const userTypeRes = await pool.query(
      `SELECT ut.max_portfolios 
       FROM users u
       JOIN user_types ut ON u.type_id = ut.type_id
       WHERE u.user_id = $1`,
      [req.user.id]
    );

    res.json({
      portfolios: result.rows,
      maxPortfolios: userTypeRes.rows[0]?.max_portfolios || 3
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch portfolios" });
  }
});

// ========== CHECK FOR DUPLICATE STOCK ==========
// ========== CHECK FOR DUPLICATE STOCK ==========
router.post("/:id/check-duplicate", authenticateJWT, async (req, res) => {
  try {
    console.log("🔍 Backend duplicate check request:", req.body);
    const { id } = req.params;
    const { companyName, exchange, quantity, avgPrice, txnDate, txnTime } = req.body;
    
    // ... rest of your duplicate check code ...
     let stockSymbol = companyName;
    try {
      const searchResults = await yahooFinance.search(companyName);
      
      let filteredResults = searchResults.quotes;
      if (exchange === 'BSE') {
        filteredResults = searchResults.quotes.filter(quote => quote.exchange === 'BSE');
      } else if (exchange === 'NSE') {
        filteredResults = searchResults.quotes.filter(quote => quote.exchange === 'NSE' || quote.exchange === 'NSI');
      }

      if (filteredResults.length > 0) {
        const bestMatch = filteredResults.find(quote => quote.symbol) || filteredResults[0];
        stockSymbol = bestMatch.symbol;
      }
    } catch (err) {
      console.error("Error searching for stock symbol:", err);
    }

    // Build more comprehensive duplicate check
    let query = `
      SELECT pt.*, s.company_name 
      FROM portfolio_transactions pt
      JOIN stocks s ON pt.stock_symbol = s.stock_symbol
      WHERE pt.portfolio_id = $1 
      AND (pt.stock_symbol = $2 OR s.company_name ILIKE $3)
      AND DATE(pt.txn_date) = DATE($4)
      AND pt.is_buy = true
    `;
    
    let params = [id, stockSymbol, `%${companyName}%`, txnDate];
    let paramCount = 5;

    // Add price similarity check (within 5% range)
    if (avgPrice) {
      query += ` AND ABS(pt.price - $${paramCount}) / $${paramCount} < 0.05`;
      params.push(avgPrice);
      paramCount++;
    }

    // Add quantity similarity check (within 10% range or exact match for small quantities)
    if (quantity) {
      query += ` AND (pt.quantity = $${paramCount} OR ABS(pt.quantity - $${paramCount}) / $${paramCount} < 0.1)`;
      params.push(quantity);
      paramCount++;
    }

    // Add time check if provided (within 1 hour window)
    if (txnTime) {
      const timeValue = new Date(`1970-01-01T${txnTime}`);
      const oneHourLater = new Date(timeValue.getTime() + 60 * 60 * 1000);
      const oneHourEarlier = new Date(timeValue.getTime() - 60 * 60 * 1000);
      
      query += ` AND pt.txn_date BETWEEN $${paramCount} AND $${paramCount + 1}`;
      params.push(oneHourEarlier, oneHourLater);
      paramCount += 2;
    }

    const duplicateCheck = await pool.query(query, params);
    console.log("📊 Database duplicate check results:", duplicateCheck.rows);

    res.json({ 
      isDuplicate: duplicateCheck.rows.length > 0,
      existingTransactions: duplicateCheck.rows,
      message: duplicateCheck.rows.length > 0 ? 
        `Found ${duplicateCheck.rows.length} similar transactions` : 
        'No duplicates found'
    });

  } catch (err) {
    console.error("Backend duplicate check error:", err);
    res.status(500).json({ error: "Failed to check for duplicates" });
  }
});
   

// ========== GET PORTFOLIO BY ID ==========
router.get("/:id", authenticateJWT, async (req, res) => {
  try {
    const { id } = req.params;
    const portfolioRes = await pool.query(
      "SELECT * FROM portfolios WHERE portfolio_id=$1 AND is_active=TRUE AND user_id=$2",
      [id, req.user.id]
    );
    
    if (portfolioRes.rows.length === 0) {
      return res.status(404).json({ error: "Portfolio not found" });
    }

    const portfolio = portfolioRes.rows[0];

    // Get stocks with live prices
    const stocksRes = await pool.query(
      `SELECT ps.stock_id, ps.quantity, ps.avg_buy_price,
              s.stock_symbol, s.company_name, s.exchange
       FROM portfolio_stocks ps
       JOIN stocks s ON ps.stock_id = s.stock_id
       WHERE ps.portfolio_id = $1`,
      [id]
    );

    // Get live prices for each stock
    const stocksWithPrices = await Promise.all(
      stocksRes.rows.map(async (stock) => {
        try {
          const quote = await yahooFinance.quote(stock.stock_symbol);
          return {
            ...stock,
            currentPrice: quote.regularMarketPrice,
            prevClose: quote.regularMarketPreviousClose
          };
        } catch (err) {
          console.error(`Error fetching price for ${stock.stock_symbol}:`, err);
          return {
            ...stock,
            currentPrice: stock.avg_buy_price,
            prevClose: stock.avg_buy_price
          };
        }
      })
    );

    // Get transaction history
    const transactionsRes = await pool.query(
      `SELECT pt.*, s.company_name
       FROM portfolio_transactions pt
       JOIN stocks s ON pt.stock_symbol = s.stock_symbol
       WHERE pt.portfolio_id = $1
       ORDER BY pt.txn_date DESC`,
      [id]
    );

    portfolio.stocks = stocksWithPrices;
    portfolio.transactions = transactionsRes.rows;

    res.json(portfolio);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// ========== GET TRANSACTION HISTORY ==========
router.get("/:id/transactions", authenticateJWT, async (req, res) => {
  try {
    const { id } = req.params;
    
    const portfolioCheck = await pool.query(
      "SELECT * FROM portfolios WHERE portfolio_id=$1 AND user_id=$2",
      [id, req.user.id]
    );
    if (portfolioCheck.rows.length === 0) {
      return res.status(404).json({ error: "Portfolio not found" });
    }

    const transactionsRes = await pool.query(
      `SELECT pt.*, s.company_name
       FROM portfolio_transactions pt
       JOIN stocks s ON pt.stock_symbol = s.stock_symbol
       WHERE pt.portfolio_id = $1
       ORDER BY pt.txn_date DESC`,
      [id]
    );

    res.json(transactionsRes.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch transactions" });
  }
});

// ========== CREATE NEW PORTFOLIO ==========
router.post("/", authenticateJWT, async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ error: "Portfolio name is required" });

    // Check portfolio limit based on user type
    const userData = await pool.query(
      `SELECT ut.max_portfolios, COUNT(p.portfolio_id) as current_count
       FROM users u
       JOIN user_types ut ON u.type_id = ut.type_id
       LEFT JOIN portfolios p ON u.user_id = p.user_id AND p.is_active = TRUE
       WHERE u.user_id = $1
       GROUP BY ut.max_portfolios`,
      [req.user.id]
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

    const insertRes = await pool.query(
      "INSERT INTO portfolios (user_id, name, description) VALUES ($1, $2, $3) RETURNING *",
      [req.user.id, name, description || ""]
    );

    res.json(insertRes.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create portfolio" });
  }
});

// ========== ADD STOCK ==========
router.post("/:id/stocks", authenticateJWT, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { id } = req.params;
    const { companyName, exchange, quantity, avgPrice, txnDate, txnTime, charges = 0 } = req.body;
    
    if (!companyName || !exchange || !quantity || !avgPrice) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Verify portfolio belongs to user
    const portfolioCheck = await client.query(
      "SELECT * FROM portfolios WHERE portfolio_id=$1 AND user_id=$2",
      [id, req.user.id]
    );
    if (portfolioCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: "Portfolio not found" });
    }

    // Combine date and time
    const transactionDate = txnDate && txnTime ? new Date(`${txnDate}T${txnTime}`) : new Date();

    // 1. Search for stock symbol using company name
    let stockSymbol = companyName;
    let foundCompanyName = companyName;
    let foundSector= companyName;
    try {
      const searchResults = await yahooFinance.search(companyName);
      
      let filteredResults = searchResults.quotes;
      if (exchange === 'BSE') {
        filteredResults = searchResults.quotes.filter(quote => quote.exchange === 'BSE');
      } else if (exchange === 'NSE') {
        filteredResults = searchResults.quotes.filter(quote => quote.exchange === 'NSE' || quote.exchange === 'NSI');
      }

      if (filteredResults.length > 0) {
        const bestMatch = filteredResults.find(quote => quote.symbol) || filteredResults[0];
        stockSymbol = bestMatch.symbol;
        foundCompanyName = bestMatch.longname || bestMatch.shortname || companyName;
        foundSector= bestMatch.sector;
      }
    } catch (err) {
      console.error("Error searching for stock symbol:", err);
    }

    // 2. Get or create stock to get stock_id
    let stockCheck = await client.query(
      "SELECT stock_id FROM stocks WHERE stock_symbol = $1",
      [stockSymbol]
    );

    let stockId;
    if (stockCheck.rows.length === 0) {
      // Create new stock entry
      const newStock = await client.query(
        "INSERT INTO stocks (stock_symbol, company_name, sector, exchange) VALUES ($1, $2, $3, $4) RETURNING stock_id",
        [stockSymbol, foundCompanyName, foundSector, exchange]
      );
      stockId = newStock.rows[0].stock_id;
    } else {
      stockId = stockCheck.rows[0].stock_id;
      
      // Update stock info if needed
      await client.query(
        "UPDATE stocks SET company_name = $1, exchange = $2, sector= $3 WHERE stock_id = $4",
        [foundCompanyName, exchange, foundSector, stockId]
      );
    }

    // 3. INSERT INTO portfolio_transactions TABLE
    await client.query(
      `INSERT INTO portfolio_transactions 
       (portfolio_id, stock_symbol, is_buy, quantity, price, charges, txn_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, stockSymbol, true, quantity, avgPrice, charges, transactionDate]
    );

    // 4. UPDATE portfolio_stocks TABLE (using stock_id now)
    const existingStockRes = await client.query(
      "SELECT * FROM portfolio_stocks WHERE portfolio_id = $1 AND stock_id = $2",
      [id, stockId]
    );

    let portfolioStockRes;
    if (existingStockRes.rows.length > 0) {
      const old = existingStockRes.rows[0];
      const totalQty = parseInt(old.quantity) + parseInt(quantity);
      const newAvg = (old.avg_buy_price * old.quantity + avgPrice * quantity) / totalQty;

      portfolioStockRes = await client.query(
        `UPDATE portfolio_stocks 
         SET quantity = $1, avg_buy_price = $2 
         WHERE portfolio_id = $3 AND stock_id = $4
         RETURNING *`,
        [totalQty, newAvg, id, stockId]
      );
    } else {
      portfolioStockRes = await client.query(
        `INSERT INTO portfolio_stocks 
         (portfolio_id, stock_id, quantity, avg_buy_price)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [id, stockId, quantity, avgPrice]
      );
    }

    await client.query('COMMIT');

    // Get current price for response
    let currentPrice = avgPrice;
    try {
      const quote = await yahooFinance.quote(stockSymbol);
      currentPrice = quote.regularMarketPrice;
    } catch (err) {
      console.error("Error fetching current price:", err);
    }

    res.json({
      id: portfolioStockRes.rows[0].stock_id,
      symbol: stockSymbol,
      name: foundCompanyName,
      exchange: exchange,
      quantity: parseInt(quantity),
      avgPrice: parseFloat(avgPrice),
      currentPrice: currentPrice,
      message: "Stock added successfully"
    });

  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: "Failed to add stock" });
  } finally {
    client.release();
  }
});

// ========== SELL STOCK ==========
router.post("/:id/sell", authenticateJWT, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { id } = req.params;
    const { stockId, quantity } = req.body;
    
    if (!stockId || !quantity) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Verify portfolio belongs to user
    const portfolioCheck = await client.query(
      "SELECT * FROM portfolios WHERE portfolio_id=$1 AND user_id=$2",
      [id, req.user.id]
    );
    if (portfolioCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: "Portfolio not found" });
    }

    // Get the stock details with stock_symbol
    const stockRes = await client.query(
      `SELECT ps.*, s.stock_symbol, s.company_name 
       FROM portfolio_stocks ps 
       JOIN stocks s ON ps.stock_id = s.stock_id
       WHERE ps.stock_id=$1 AND ps.portfolio_id=$2`,
      [stockId, id]
    );
    
    if (!stockRes.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: "Stock not found" });
    }

    const stock = stockRes.rows[0];
    const newQty = stock.quantity - quantity;
    
    if (newQty < 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: "Cannot sell more than owned" });
    }

    // Get current price for the sell transaction
    let currentPrice = stock.avg_buy_price;
    try {
      const quote = await yahooFinance.quote(stock.stock_symbol);
      currentPrice = quote.regularMarketPrice;
    } catch (err) {
      console.error("Error fetching current price for sell:", err);
    }

    // 1. INSERT INTO portfolio_transactions TABLE (sell transaction)
    await client.query(
      `INSERT INTO portfolio_transactions 
       (portfolio_id, stock_symbol, is_buy, quantity, price, charges, txn_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, stock.stock_symbol, false, quantity, currentPrice, 0, new Date()]
    );

    // 2. Calculate PnL for the earnings table
    const profitLoss = (currentPrice - stock.avg_buy_price) * quantity;

    // 3. INSERT INTO earnings TABLE
    await client.query(
      `INSERT INTO earnings 
       (user_id, portfolio_id, stock_id, stock_symbol, quantity, profit_loss, txn_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [req.user.id, id, stockId, stock.stock_symbol, quantity, profitLoss, new Date()]
    );

    // 4. UPDATE portfolio_stocks TABLE
    if (newQty === 0) {
      await client.query(
        "DELETE FROM portfolio_stocks WHERE portfolio_id=$1 AND stock_id=$2",
        [id, stockId]
      );
    } else {
      await client.query(
        "UPDATE portfolio_stocks SET quantity=$1 WHERE portfolio_id=$2 AND stock_id=$3",
        [newQty, id, stockId]
      );
    }

    await client.query('COMMIT');

    res.json({ 
      success: true, 
      message: `Sold ${quantity} shares of ${stock.company_name}`,
      profitLoss: profitLoss
    });

  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ error: "Failed to sell stock" });
  } finally {
    client.release();
  }
});

// ========== GET PORTFOLIO LIMIT ==========
router.get("/limit", authenticateJWT, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ut.max_portfolios, ut.type_name,
              COUNT(p.portfolio_id) as current_count
       FROM users u
       JOIN user_types ut ON u.type_id = ut.type_id
       LEFT JOIN portfolios p ON u.user_id = p.user_id AND p.is_active = TRUE
       WHERE u.user_id = $1
       GROUP BY ut.max_portfolios, ut.type_name`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch portfolio limit" });
  }
});
// portfolioRoutes.js - Verify this endpoint exists
router.get("/:id/sector-analysis", authenticateJWT, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Verify portfolio belongs to user
    const portfolioCheck = await pool.query(
      "SELECT * FROM portfolios WHERE portfolio_id=$1 AND user_id=$2",
      [id, userId]
    );
    
    if (portfolioCheck.rows.length === 0) {
      return res.status(404).json({ error: "Portfolio not found" });
    }

    // Get stocks with sector information
    const stocksRes = await pool.query(
      `SELECT ps.quantity, ps.avg_buy_price, s.stock_symbol, s.company_name, s.sector
       FROM portfolio_stocks ps
       JOIN stocks s ON ps.stock_id = s.stock_id
       WHERE ps.portfolio_id = $1`,
      [id]
    );

    // If no stocks found, return empty data
    if (stocksRes.rows.length === 0) {
      return res.json({
        totalValue: 0,
        sectors: []
      });
    }

    // Get current prices and calculate sector allocation
    const stocksWithPrices = await Promise.all(
      stocksRes.rows.map(async (stock) => {
        try {
          const quote = await yahooFinance.quote(stock.stock_symbol);
          return {
            ...stock,
            currentPrice: quote.regularMarketPrice,
            marketValue: stock.quantity * quote.regularMarketPrice
          };
        } catch (err) {
          return {
            ...stock,
            currentPrice: stock.avg_buy_price,
            marketValue: stock.quantity * stock.avg_buy_price
          };
        }
      })
    );

    // Calculate sector allocation
    const sectorAllocation = {};
    let totalValue = 0;

    stocksWithPrices.forEach(stock => {
      const sector = stock.sector || 'Unknown';
      if (!sectorAllocation[sector]) {
        sectorAllocation[sector] = {
          value: 0,
          stocks: []
        };
      }
      
      sectorAllocation[sector].value += stock.marketValue;
      sectorAllocation[sector].stocks.push({
        symbol: stock.stock_symbol,
        name: stock.company_name,
        value: stock.marketValue,
        weight: 0 // Will be calculated below
      });
      
      totalValue += stock.marketValue;
    });

    // Calculate weights and format response
    const sectors = Object.keys(sectorAllocation).map(sector => {
      const weight = totalValue > 0 ? (sectorAllocation[sector].value / totalValue) * 100 : 0;
      
      return {
        sector,
        value: sectorAllocation[sector].value,
        weight: parseFloat(weight.toFixed(2)),
        stocks: sectorAllocation[sector].stocks
      };
    });

    res.json({
      totalValue,
      sectors: sectors.sort((a, b) => b.value - a.value)
    });

  } catch (err) {
    console.error("Sector analysis error:", err);
    res.status(500).json({ error: "Failed to fetch sector analysis" });
  }
});
module.exports = router;