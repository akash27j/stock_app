import React, { useMemo, useRef, useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Modal from "../components/Modal";
import { getPortfolioById, addStockToPortfolio, sellStockInPortfolio, checkDuplicateStock } from "../services/portfolioApi";
import Shrimmer from "./Shimmer";
const currency = (n) =>
  (n < 0 ? "- " : "") + "₹" + Math.abs(n).toLocaleString('en-IN', { 
    minimumFractionDigits: 2, 
    maximumFractionDigits: 2 
  });


export default function PortfolioDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [portfolio, setPortfolio] = useState(null);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [editing, setEditing] = useState(false);

  // Modals
  const [openSingle, setOpenSingle] = useState(false);
  const [openBulk, setOpenBulk] = useState(false);
  const [openSell, setOpenSell] = useState(false);
  const [openDuplicate, setOpenDuplicate] = useState(false);
  const [sellRow, setSellRow] = useState(null);
const [lastAddedStock, setLastAddedStock] = useState(null);
const [addCooldown, setAddCooldown] = useState(false);
  // Single add form
  const [single, setSingle] = useState({
    companyName: "", exchange: "", quantity: "", avgPrice: "", 
    txnDate: "", txnTime: "", charges: "0"
  });

  // Duplicate handling
  const [duplicateData, setDuplicateData] = useState(null);
  const [pendingStock, setPendingStock] = useState(null);

  // Bulk import
  const fileRef = useRef();
  const [bulkRows, setBulkRows] = useState([]);
  const [bulkInvalid, setBulkInvalid] = useState([]);

  // Sorting
  const [sortBy, setSortBy] = useState("gain_amt");

  // Fetch portfolio data
  useEffect(() => {
    fetchPortfolio();
  }, [id]);

  const fetchPortfolio = async () => {
    try {
      setLoading(true);
      const data = await getPortfolioById(id);
      setPortfolio(data);
      setTitle(data.name || `Portfolio #${id}`);
    } catch (err) {
      console.error("Failed to fetch portfolio:", err);
      alert("Failed to load portfolio");
      navigate("/app/portfolio");
    } finally {
      setLoading(false);
    }
  };

  // Derived totals - FIXED: Using correct field names from backend
  const totals = useMemo(() => {
    if (!portfolio?.stocks) {
      return { totalInv: 0, currVal: 0, dayChangePct: 0, profit: 0, profitPct: 0 };
    }

    const totalInv = portfolio.stocks.reduce((s, h) => s + (h.quantity || 0) * (h.avg_buy_price || 0), 0);
    const currVal = portfolio.stocks.reduce((s, h) => s + (h.quantity || 0) * (h.currentPrice || h.avg_buy_price || 0), 0);
    const prevVal = portfolio.stocks.reduce((s, h) => s + (h.quantity || 0) * (h.prevClose || h.currentPrice || h.avg_buy_price || 0), 0);
    const dayChangePct = prevVal ? ((currVal - prevVal) / prevVal) * 100 : 0;
    const profit = currVal - totalInv;
    const profitPct = totalInv ? (profit / totalInv) * 100 : 0;
    
    return { totalInv, currVal, dayChangePct, profit, profitPct };
  }, [portfolio]);

  const sortHoldings = (arr) => {
    if (!arr) return [];
    const withPerf = arr.map(h => ({
      ...h,
      gainAmt: ((h.currentPrice || h.avg_buy_price || 0) - (h.avg_buy_price || 0)) * (h.quantity || 0),
      gainPct: h.avg_buy_price ? (((h.currentPrice || h.avg_buy_price) - h.avg_buy_price) / h.avg_buy_price) * 100 : 0
    }));
    switch (sortBy) {
      case "gain_amt":
        return withPerf.sort((a, b) => b.gainAmt - a.gainAmt);
      case "loss_amt":
        return withPerf.sort((a, b) => a.gainAmt - b.gainAmt);
      case "gain_pct":
        return withPerf.sort((a, b) => b.gainPct - a.gainPct);
      case "loss_pct":
        return withPerf.sort((a, b) => a.gainPct - b.gainPct);
      default:
        return withPerf;
    }
  };

  const displayed = sortHoldings(portfolio?.stocks || []);

// Check for duplicate before adding
const checkForDuplicate = async (stockData, isBulk = false) => {
  try {
    console.log("📋 Checking duplicate for:", stockData);
    
    const result = await checkDuplicateStock(id, {
      companyName: stockData.companyName,
      exchange: stockData.exchange,
      quantity: stockData.quantity,
      avgPrice: stockData.avgPrice,
      txnDate: stockData.txnDate,
      txnTime: stockData.txnTime
    });

    console.log("🔍 Duplicate check result:", result);

    if (result.isDuplicate) {
      if (!isBulk) {
        // For single additions, show the modal
        console.log("⚠️ Duplicate found! Showing modal...");
        
        const exactDuplicates = result.existingTransactions.filter(txn => 
          txn.quantity === stockData.quantity && 
          Math.abs(txn.price - stockData.avgPrice) < 0.01
        );
        
        if (exactDuplicates.length > 0) {
          alert(`⚠️ EXACT DUPLICATE FOUND!\n\nYou already added ${stockData.quantity} shares of ${stockData.companyName} at $${stockData.avgPrice} on ${stockData.txnDate}.\n\nPlease check if this is intentional.`);
        }
        
        setDuplicateData(result);
        setPendingStock(stockData);
        setOpenDuplicate(true);
      }
      // For bulk operations, just return true - the bulk function will handle it
      return true;
    } else {
      console.log("✅ No duplicates found");
      return false;
    }
  } catch (err) {
    console.error("❌ Error checking duplicate:", err);
    if (!isBulk) {
      alert("Error checking for duplicate stocks. Please try again.");
    }
    return false; // Assume no duplicate on error
  }
};

 // Single add handlers
const addSingle = async () => {
  const quantity = Number(single.quantity);
  const avgPrice = Number(single.avgPrice);
  const charges = Number(single.charges);
  
  if (!single.companyName || !single.exchange || !quantity || !avgPrice) {
    alert("Please fill all required fields (Company Name, Exchange, Quantity, Price)");
    return;
  }

  // ===== ADD THIS CODE (STEP 4) =====
  // Show confirmation for very large quantities
  if (quantity > 1000) {
    if (!window.confirm(`Are you sure you want to add ${quantity} shares? This seems like a large quantity.`)) {
      return;
    }
  }
  // ===== END OF ADDED CODE =====

  const stockData = {
    companyName: single.companyName,
    exchange: single.exchange,
    quantity,
    avgPrice,
    txnDate: single.txnDate,
    txnTime: single.txnTime,
    charges
  };

  // Check for duplicate first
  const hasDuplicate = await checkForDuplicate(stockData);
  if (hasDuplicate) return;

  // If no duplicate, proceed with adding
  await proceedWithAdd(stockData);
};


// Update the proceedWithAdd function
const proceedWithAdd = async (stockData) => {
  try {
    // Check if this is the same as the last added stock within 30 seconds
    const now = Date.now();
    if (lastAddedStock && 
        lastAddedStock.timestamp > now - 30000 && // 30 seconds cooldown
        lastAddedStock.companyName === stockData.companyName &&
        lastAddedStock.quantity === stockData.quantity) {
      
      if (!window.confirm(`You just added ${stockData.quantity} shares of ${stockData.companyName}. Are you sure you want to add the same stock again?`)) {
        return;
      }
    }
    
    await addStockToPortfolio(id, stockData);
    
    // Remember the last added stock
    setLastAddedStock({
      ...stockData,
      timestamp: Date.now()
    });
    
    // Show success message
    alert(`✅ Successfully added ${stockData.quantity} shares of ${stockData.companyName}`);
    
    setSingle({ 
      companyName: "", exchange: "", quantity: "", avgPrice: "", 
      txnDate: "", txnTime: "", charges: "0" 
    });
    setOpenSingle(false);
    setOpenDuplicate(false);
    fetchPortfolio();
  } catch (err) {
    console.error("Failed to add stock:", err);
    alert("Failed to add stock. Please check the details and try again.");
  }
};

  // Bulk add - parse CSV
  const onPickFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = reader.result;
      const rows = parseCSV(text);
      const { ok, bad } = validateBulk(rows);
      setBulkRows(ok);
      setBulkInvalid(bad);
      setOpenBulk(true);
      fileRef.current.value = "";
    };
    reader.readAsText(f);
  };

  const parseCSV = (text) => {
    const lines = text.split(/\r?\n/).filter(Boolean);
    if (lines.length === 0) return [];
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
    return lines.slice(1).map((ln) => {
      const cols = ln.split(",").map((c) => c.trim());
      const get = (k) => cols[headers.indexOf(k)] ?? "";
      return {
        companyName: get("companyname") || get("company_name") || get("company") || get("name"),
        exchange: get("exchange") || "NSE",
        quantity: Number(get("quantity") || "0"),
        avgPrice: Number(get("avgprice") || get("price") || "0"),
        txnDate: get("date") || get("txn_date"),
        txnTime: get("time") || get("txn_time"),
        charges: Number(get("charges") || "0")
      };
    });
  };

 // In your parseCSV function or after CSV parsing
const validateBulk = (rows) => {
  const ok = [];
  const bad = [];
  const seen = new Set();
  
  for (const r of rows) {
    const validName = r.companyName && r.companyName.length >= 1;
    const validExchange = r.exchange && r.exchange.length >= 1;
    const validNums = r.quantity > 0 && r.avgPrice > 0;
    
    // Check for duplicates within the CSV
    const rowKey = `${r.companyName}-${r.quantity}-${r.avgPrice}-${r.txnDate}`;
    const isDuplicateInCSV = seen.has(rowKey);
    seen.add(rowKey);
    
    if (validName && validExchange && validNums) {
      ok.push({
        ...r,
        isDuplicateInCSV
      });
    } else {
      bad.push(r);
    }
  }
  
  // Warn about CSV-internal duplicates
  const csvDuplicates = ok.filter(r => r.isDuplicateInCSV);
  if (csvDuplicates.length > 0) {
    alert(
      `Found ${csvDuplicates.length} duplicate entries within your CSV file:\n\n` +
      csvDuplicates.map((d, i) => `${i + 1}. ${d.companyName} - ${d.quantity} shares`).join('\n') +
      `\n\nThese will still be checked against your existing portfolio.`
    );
  }
  
  return { ok, bad };
};

  const removeBulkRow = (idx) => {
    setBulkRows((list) => list.filter((_, i) => i !== idx));
  };

 // Bulk add - with duplicate checking
const confirmBulkAdd = async () => {
  try {
    const stocksToAdd = [];
    const duplicateStocks = [];
    
    // First check all stocks for duplicates
    for (const row of bulkRows) {
      const stockData = {
        companyName: row.companyName,
        exchange: row.exchange,
        quantity: Number(row.quantity),
        avgPrice: Number(row.avgPrice),
        txnDate: row.txnDate,
        txnTime: row.txnTime,
        charges: Number(row.charges)
      };

      // Check for duplicate for each row
      try {
        const hasDuplicate = await checkForDuplicate(stockData);
        if (!hasDuplicate) {
          stocksToAdd.push(stockData);
        } else {
          duplicateStocks.push({
            data: stockData,
            duplicates: duplicateData?.existingTransactions || []
          });
        }
      } catch (err) {
        console.error("Error checking duplicate for row:", row, err);
        // Add to stocksToAdd anyway but mark as error
        stocksToAdd.push({...stockData, error: "Duplicate check failed"});
      }
    }
    
    // Show warning if duplicates found
    if (duplicateStocks.length > 0) {
      const shouldProceed = window.confirm(
        `⚠️ Found ${duplicateStocks.length} potential duplicate stocks in your CSV.\n\n` +
        `• ${stocksToAdd.length} stocks will be added\n` +
        `• ${duplicateStocks.length} duplicates will be skipped\n\n` +
        `Do you want to continue with adding the non-duplicate stocks?`
      );
      
      if (!shouldProceed) {
        return;
      }
      
      // Show detailed duplicate info
      if (duplicateStocks.length > 0) {
        let duplicateMessage = "Duplicate stocks found:\n\n";
        duplicateStocks.forEach((dup, index) => {
          duplicateMessage += `${index + 1}. ${dup.data.companyName} - ${dup.data.quantity} shares at $${dup.data.avgPrice}\n`;
        });
        alert(duplicateMessage);
      }
    }
    
    // Add non-duplicate stocks
    let successCount = 0;
    let errorCount = 0;
    
    for (const stockData of stocksToAdd) {
      try {
        await addStockToPortfolio(id, stockData);
        successCount++;
      } catch (err) {
        console.error("Failed to add stock:", stockData, err);
        errorCount++;
      }
    }
    
    // Show results
    alert(
      `Bulk import completed!\n\n` +
      `✅ Successfully added: ${successCount} stocks\n` +
      `❌ Failed to add: ${errorCount} stocks\n` +
      `⏭️  Skipped duplicates: ${duplicateStocks.length} stocks`
    );
    
    setBulkRows([]);
    setBulkInvalid([]);
    setOpenBulk(false);
    fetchPortfolio();
    
  } catch (err) {
    console.error("Failed to add bulk stocks:", err);
    alert("Failed to add some stocks. Please check your CSV format.");
  }
};  

  // Sell stock
  const doSell = async (qty) => {
    const quantity = Number(qty);
    if (!sellRow || !quantity || quantity <= 0) {
      alert("Enter valid quantity to sell");
      return;
    }

    try {
      await sellStockInPortfolio(id, {
        stockId: sellRow.stock_id,
        quantity
      });
      
      setOpenSell(false);
      setSellRow(null);
      fetchPortfolio();
    } catch (err) {
      console.error("Failed to sell stock:", err);
      alert("Failed to sell stock. Please try again.");
    }
  };

  if (loading) return <div className="page"><Shrimmer/></div>;
  if (!portfolio) return <div className="page">Portfolio not found</div>;

  return (
    <div className="page">
      {/* Header line with title + buttons */}
      <div className="flex-row">
        <div className="flex-left">
          {!editing ? (
            <h2 className="page-title" onClick={() => setEditing(true)} title="Click to edit">
              {title}
            </h2>
          ) : (
            <input
              className="title-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={() => setEditing(false)}
              onKeyDown={(e) => e.key === "Enter" && setEditing(false)}
              autoFocus
            />
          )}
        </div>
        <div className="flex-right">
          <button className="btn-outline" onClick={() => setOpenSingle(true)}>Add Stock</button>
          <input type="file" ref={fileRef} accept=".csv" style={{ display: "none" }} onChange={onPickFile} />
          <button className="btn-outline" onClick={() => fileRef.current.click()}>Bulk Import (CSV)</button>
        </div>
      </div>

      {/* Summary cards - FIXED: Using correct calculations */}
      <div className="cards">
        <div className="panel1">
          <div className="panel-title">Overview</div>
          <div className="metrics">
            <div className="metric">
              <div className="k">Total Investment</div>
              <div className="v">{currency(totals.totalInv, 0)}</div>
            </div>
            <div className="metric">
              <div className="k">Current Value</div>
              <div className="v">{currency(totals.currVal, 0)}</div>
            </div>
            <div className="metric">
              <div className="k">Daily Change</div>
              <div className={"v " + (totals.dayChangePct >= 0 ? "up" : "down")}>
                {totals.dayChangePct >= 0 ? "+" : ""}{totals.dayChangePct.toFixed(2)}%
              </div>
            </div>
          </div>
        </div>

        <div className="panel1">
          <div className="panel-title">Profit / Loss</div>
          <div className="metrics">
            <div className="metric">
              <div className="k">PnL Value</div>
              <div className={"v " + (totals.profit >= 0 ? "up" : "down")}>
                {totals.profit >= 0 ? "+" : ""}{currency(totals.profit, 0)}
              </div>
            </div>
            <div className="metric">
              <div className="k">PnL %</div>
              <div className={"v " + (totals.profitPct >= 0 ? "up" : "down")}>
                {totals.profitPct >= 0 ? "+" : ""}{totals.profitPct.toFixed(2)}%
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sort + list - FIXED: Using correct field names from backend */}
      <div className="panel wide">
        <div className="list-head">
          <div className="panel-title">Holdings</div>
          <div className="sort">
            <label>Sort by:&nbsp;</label>
            <select className="choose" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="gain_amt">Max Gain (Amount)</option>
              <option value="loss_amt">Max Loss (Amount)</option>
              <option value="gain_pct">Max Gain (%)</option>
              <option value="loss_pct">Max Loss (%)</option>
            </select>
          </div>
        </div>

        <div className="table">
          <div className="thead">
            <div>Name</div>
            <div>Qty</div>
            <div>Avg Price</div>
            <div>Current</div>
            <div>P/L</div>
            <div></div>
          </div>
          {displayed.length === 0 ? (
            <div className="muted" style={{ padding: "20px", textAlign: "center" }}>
              No stocks in this portfolio. Add some stocks to get started.
            </div>
          ) : (
            displayed.map((row) => {
              // FIXED: Using avg_buy_price instead of avgPrice
              const avgPrice = row.avg_buy_price || 0;
              const currentPrice = row.currentPrice || row.avg_buy_price || 0;
              const quantity = row.quantity || 0;
              
              const gainAmt = (currentPrice - avgPrice) * quantity;
              const gainPct = avgPrice ? ((currentPrice - avgPrice) / avgPrice) * 100 : 0;
              
              return (
                <div className="trow" key={row.stock_id}>
                  <div>
                    <div className="name">{row.company_name}</div>
                    <div className="muted">{row.stock_symbol}</div>
                  </div>
                  <div>{quantity}</div>
                  <div>{currency(avgPrice)}</div>
                  <div>{currency(currentPrice)}</div>
                  <div className={gainAmt >= 0 ? "up" : "down"}>
                    {gainAmt >= 0 ? "+" : ""}{currency(gainAmt)}&nbsp;({gainPct.toFixed(2)}%)
                  </div>
                  <div>
                    <button
                      className="btn-small"
                      onClick={() => { setSellRow(row); setOpenSell(true); }}
                    >
                      Sell
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Modals */}

      {/* Single Add Modal */}
      <Modal
        open={openSingle}
        title="Add Stock"
        onClose={() => setOpenSingle(false)}
        footer={
          <>
            <button className="btn-outline" onClick={() => setOpenSingle(false)}>Cancel</button>
            <button className="btn-primary" onClick={addSingle}>Add Stock</button>
          </>
        }
      >
        <div className="grid-2">
          <input 
            placeholder="Company Name *" 
            value={single.companyName} 
            onChange={(e) => setSingle({ ...single, companyName: e.target.value })} 
          />
          <select 
            value={single.exchange} 
            onChange={(e) => setSingle({ ...single, exchange: e.target.value })}
          >
            <option value="">Select Exchange *</option>
            <option value="NSE">NSE (National Stock Exchange)</option>
            <option value="BSE">BSE (Bombay Stock Exchange)</option>
            <option value="NASDAQ">NASDAQ</option>
            <option value="NYSE">NYSE</option>
          </select>
          <input 
            type="number" 
            placeholder="Quantity *" 
            value={single.quantity} 
            onChange={(e) => setSingle({ ...single, quantity: e.target.value })} 
          />
          <input 
            type="number" 
            step="0.01" 
            placeholder="Single Stock Price *" 
            value={single.avgPrice} 
            onChange={(e) => setSingle({ ...single, avgPrice: e.target.value })} 
          />
          <input 
            type="number" 
            step="0.01" 
            placeholder="Charges" 
            value={single.charges} 
            onChange={(e) => setSingle({ ...single, charges: e.target.value })} 
          />
          <input 
            type="date" 
            value={single.txnDate} 
            onChange={(e) => setSingle({ ...single, txnDate: e.target.value })} 
          />
          <input 
            type="time" 
            value={single.txnTime} 
            onChange={(e) => setSingle({ ...single, txnTime: e.target.value })} 
          />
        </div>
      </Modal>

      {/* Duplicate Warning Modal */}
<Modal
  open={openDuplicate}
  title="⚠️ Possible Duplicate Stock Detected"
  onClose={() => setOpenDuplicate(false)}
  footer={
    <>
      <button className="btn-outline" onClick={() => setOpenDuplicate(false)}>
        Cancel Addition
      </button>
      <button className="btn-primary" onClick={() => proceedWithAdd(pendingStock)}>
        Add Anyway
      </button>
    </>
  }
>
  <div className="warn">
    <div style={{ 
      padding: '12px', 
      backgroundColor: '#968b66ff', 
      border: '1px solid #5c5231ff',
      borderRadius: '8px',
      marginBottom: '15px'
    }}>
      <h4 style={{ color: '#856404', margin: '0 0 8px 0' }}>
        ⚠️ Similar transaction(s) found:
      </h4>
      <p style={{ margin: 0, color: '#856404' }}>
        You're about to add a stock that appears similar to existing transactions.
      </p>
    </div>

    {duplicateData?.existingTransactions.map((txn, index) => {
      const isExactDuplicate = 
        txn.quantity === pendingStock?.quantity && 
        Math.abs(txn.price - pendingStock?.avgPrice) < 0.01;
      
      return (
        <div key={index} style={{ 
          margin: '12px 0', 
          padding: '12px', 
          border: isExactDuplicate ? '2px solid #dc3545' : '1px solid #ffc107',
          borderRadius: '8px',
          backgroundColor: isExactDuplicate ? '#9b5d5dff' : '#070b1eff'
        }}>
          {isExactDuplicate && (
            <div style={{ 
              color: '#dc3545', 
              fontWeight: 'bold', 
              marginBottom: '8px',
              display: 'flex',
              alignItems: 'center'
            }}>
              ⚠️ EXACT DUPLICATE
            </div>
          )}
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div><strong>Stock:</strong> {txn.company_name} ({txn.stock_symbol})</div>
            <div><strong>Date:</strong> {new Date(txn.txn_date).toLocaleDateString()}</div>
            <div><strong>Quantity:</strong> {txn.quantity} shares</div>
            <div><strong>Price:</strong> ${txn.price}</div>
            <div><strong>Time:</strong> {txn.txn_time || 'Not specified'}</div>
            <div><strong>Total:</strong> ${(txn.quantity * txn.price).toFixed(2)}</div>
          </div>
          
          {txn.charges > 0 && (
            <div style={{ marginTop: '8px' }}>
              <strong>Charges:</strong> ${txn.charges}
            </div>
          )}
        </div>
      );
    })}
    
    <div style={{ 
      marginTop: '15px', 
      padding: '12px', 
      backgroundColor: '#e3f2fd', 
      borderRadius: '6px',
      border: '1px solid #bbdefb'
    }}>
      <p style={{ margin: 0, color: '#1976d2' }}>
        <strong>Note:</strong> Adding duplicate stocks can affect your average cost calculations. 
        Only proceed if this is intentional.
      </p>
    </div>
  </div>
</Modal>

      {/* Bulk Add Modal */}
<Modal
  open={openBulk}
  title="Bulk Import from CSV"
  onClose={() => setOpenBulk(false)}
  footer={
    <>
      <div className="muted" style={{ marginRight: "auto" }}>
        {bulkInvalid.length > 0 && (
          <>⚠ {bulkInvalid.length} rows flagged (missing/invalid data)</>
        )}
        {bulkRows.length > 0 && (
          <> • {bulkRows.length} valid rows ready for import</>
        )}
      </div>
      <button className="btn-outline" onClick={() => setOpenBulk(false)}>Cancel</button>
      <button className="btn-primary" onClick={confirmBulkAdd}>
        Import {bulkRows.length} Stocks
      </button>
    </>
  }
>
  <div className="bulk-list">
    {bulkRows.length === 0 && <div className="muted">No rows loaded. Choose a CSV to begin.</div>}
    {bulkRows.map((r, i) => {
      // Check if this row might be a duplicate (simple client-side check)
      const isPossibleDuplicate = portfolio?.transactions?.some(txn => 
        txn.company_name?.toLowerCase().includes(r.companyName?.toLowerCase()) &&
        txn.quantity == r.quantity
      );
      
      return (
        <div 
          className="bulk-row" 
          key={i}
          style={{ 
            border: isPossibleDuplicate ? '2px solid #ffcc00' : '1px solid var(--line)',
            backgroundColor: isPossibleDuplicate ? '#323025ff' : 'var(--panel)'
          }}
        >
          <div className="name">
            {r.companyName}
            {isPossibleDuplicate && (
              <span style={{ color: '#ff6b6b', marginLeft: '8px', fontSize: '0.8em' }}>
                


                ⚠️ Possible duplicate
              </span>
            )}
          </div>
          <div>Exchange: {r.exchange}</div>
          <div>Qty: {r.quantity}</div>
          <div>Price: {currency(Number(r.avgPrice))}</div>
          <button className="icon-btn" title="Remove" onClick={() => removeBulkRow(i)}>🗑</button>
        </div>
      );
    })}
  </div>
  {bulkInvalid.length > 0 && (
    <div className="warn">
      Some rows may have missing data or invalid numbers. Please review before importing.
    </div>
  )}
  <div style={{ marginTop: '12px', padding: '10px', backgroundColor: '#567083ff', borderRadius: '6px' }}>
    <p style={{ margin: 0, fontSize: '0.9em' }}>
      <strong>Note:</strong> Duplicates are highlighted in yellow.
    </p>
  </div>
</Modal>

      {/* Sell Modal */}
      <SellModal
        open={openSell}
        row={sellRow}
        onClose={() => { setOpenSell(false); setSellRow(null); }}
        onSell={doSell}
      />
    </div>
  );
}

/* ------ Sell Modal ------ */
function SellModal({ open, row, onClose, onSell }) {
  const [quantity, setQuantity] = useState("");

  React.useEffect(() => {
    if (open) { setQuantity(""); }
  }, [open]);

  if (!open || !row) return null;

  return (
    <Modal
      open={open}
      title={`Sell ${row.company_name}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={() => onSell(quantity)}>Sell</button>
        </>
      }
    >
      <div className="grid-2">
        <input 
          type="number" 
          placeholder={`Quantity (max: ${row.quantity})`} 
          value={quantity} 
          onChange={(e) => setQuantity(e.target.value)} 
          max={row.quantity}
          min="1"
        />
      </div>
      <div className="muted" style={{ marginTop: 8 }}>
        You are selling {row.company_name} ({row.stock_symbol}). Current price: {currency(row.currentPrice || row.avg_buy_price || 0)}
      </div>
    </Modal>
  );
}