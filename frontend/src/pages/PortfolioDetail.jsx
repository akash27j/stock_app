import React, { useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Modal from "../components/Modal";

const currency = (n, d=2) =>
  (n < 0 ? "- " : "") + "$" + Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: d });

const defaultStocks = [
  { id: "AAPL", name: "Apple Inc", exchange: "NASDAQ", quantity: 10, avgPrice: 190, currentPrice: 197, prevClose: 195 },
  { id: "TCS", name: "TCS", exchange: "NSE", quantity: 5, avgPrice: 3680, currentPrice: 3720, prevClose: 3700 },
  { id: "INFY", name: "Infosys", exchange: "NSE", quantity: 12, avgPrice: 1520, currentPrice: 1490, prevClose: 1505 },
];

export default function PortfolioDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  // future: fetch from API by id
  const [title, setTitle] = useState(id === "1" ? "Main Portfolio" : `Portfolio #${id}`);
  const [editing, setEditing] = useState(false);

  const [holdings, setHoldings] = useState(defaultStocks);

  // Modals
  const [openSingle, setOpenSingle] = useState(false);
  const [openBulk, setOpenBulk] = useState(false);
  const [openSell, setOpenSell] = useState(false);
  const [sellRow, setSellRow] = useState(null);

  // Single add form
  const [single, setSingle] = useState({
    name: "", exchange: "", quantity: "", date: "", time: "", price: ""
  });

  // Bulk import
  const fileRef = useRef();
  const [bulkRows, setBulkRows] = useState([]);
  const [bulkInvalid, setBulkInvalid] = useState([]);

  // Sorting
  const [sortBy, setSortBy] = useState("gain_amt"); // gain_amt | loss_amt | gain_pct | loss_pct

  // Derived totals
  const totals = useMemo(() => {
    const totalInv = holdings.reduce((s, h) => s + h.quantity * h.avgPrice, 0);
    const currVal = holdings.reduce((s, h) => s + h.quantity * h.currentPrice, 0);
    const prevVal = holdings.reduce((s, h) => s + h.quantity * (h.prevClose ?? h.currentPrice), 0);
    const dayChangePct = prevVal ? ((currVal - prevVal) / prevVal) * 100 : 0;
    const profit = currVal - totalInv;
    const profitPct = totalInv ? (profit / totalInv) * 100 : 0;
    return { totalInv, currVal, dayChangePct, profit, profitPct };
  }, [holdings]);

  const sortHoldings = (arr) => {
    const withPerf = arr.map(h => ({
      ...h,
      gainAmt: (h.currentPrice - h.avgPrice) * h.quantity,
      gainPct: h.avgPrice ? ((h.currentPrice - h.avgPrice) / h.avgPrice) * 100 : 0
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

  const displayed = sortHoldings(holdings);

  // Single add handlers
  const addSingle = () => {
    const q = Number(single.quantity);
    const p = Number(single.price);
    if (!single.name || !single.exchange || !q || !p) {
      alert("Please fill Stock Name, Exchange, Quantity, Price");
      return;
    }
    const row = {
      id: single.name.toUpperCase().replace(/\s+/g, "_"),
      name: single.name,
      exchange: single.exchange.toUpperCase(),
      quantity: q,
      avgPrice: p,
      currentPrice: p,            // placeholder: later replace with live price
      prevClose: p * 0.99         // placeholder
    };
    setHoldings((h) => [row, ...h]);
    setSingle({ name: "", exchange: "", quantity: "", date: "", time: "", price: "" });
    setOpenSingle(false);
  };

  // Bulk add – read CSV (expects headers: name,exchange,quantity,date,time,price,currentPrice,prevClose)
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
        name: get("name"),
        exchange: get("exchange"),
        quantity: Number(get("quantity")),
        date: get("date"),
        time: get("time"),
        price: Number(get("price")),
        currentPrice: Number(get("currentprice") || get("current_price") || get("price")),
        prevClose: Number(get("prevclose") || get("prev_close") || get("price")),
      };
    });
  };

  const validateBulk = (rows) => {
    const ok = [];
    const bad = [];
    for (const r of rows) {
      const validName = r.name && r.name.length > 1 && !/\d{3,}/.test(r.name);
      const validNums = r.quantity > 0 && r.price > 0;
      if (validName && validNums) ok.push(r);
      else bad.push(r);
    }
    return { ok, bad };
  };

  const removeBulkRow = (idx) => {
    setBulkRows((list) => list.filter((_, i) => i !== idx));
  };

  const confirmBulkAdd = () => {
    const rows = bulkRows.map((r) => ({
      id: r.name.toUpperCase().replace(/\s+/g, "_"),
      name: r.name,
      exchange: (r.exchange || "").toUpperCase(),
      quantity: Number(r.quantity),
      avgPrice: Number(r.price),
      currentPrice: Number(r.currentPrice || r.price),
      prevClose: Number(r.prevClose || r.price),
    }));
    setHoldings((h) => [...rows, ...h]);
    setBulkRows([]);
    setBulkInvalid([]);
    setOpenBulk(false);
  };

  // Sell
  const doSell = (qty, price, date, time) => {
    const q = Number(qty);
    if (!sellRow || !q || q <= 0) return alert("Enter quantity to sell");
    setHoldings((h) =>
      h.map((row) => {
        if (row.id !== sellRow.id) return row;
        const newQty = Math.max(0, row.quantity - q);
        return { ...row, quantity: newQty };
      }).filter((row) => row.quantity > 0)
    );
    setOpenSell(false);
    setSellRow(null);
  };

  return (
    <div className="page">
      {/* Header line with editable title + buttons */}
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
          <button className="btn-outline" onClick={() => setOpenSingle(true)}>Single Stock Add</button>
          <input type="file" ref={fileRef} accept=".csv" style={{ display: "none" }} onChange={onPickFile} />
          <button className="btn-outline" onClick={() => fileRef.current.click()}>Bulk Stock Add (CSV)</button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="cards">
        <div className="panel">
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

        <div className="panel">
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

      {/* Sort + list */}
      <div className="panel wide">
        <div className="list-head">
          <div className="panel-title">Holdings</div>
          <div className="sort">
            <label>Sort by:&nbsp;</label>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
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
          {displayed.map((row) => {
            const gainAmt = (row.currentPrice - row.avgPrice) * row.quantity;
            const gainPct = row.avgPrice ? ((row.currentPrice - row.avgPrice) / row.avgPrice) * 100 : 0;
            return (
              <div className="trow" key={row.id}>
                <div>
                  <div className="name">{row.name}</div>
                  <div className="muted">{row.exchange}</div>
                </div>
                <div>{row.quantity}</div>
                <div>{currency(row.avgPrice)}</div>
                <div>{currency(row.currentPrice)}</div>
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
          })}
        </div>
      </div>

      {/* Modals */}

      {/* Single Add */}
      <Modal
        open={openSingle}
        title="Add Single Stock"
        onClose={() => setOpenSingle(false)}
        footer={
          <>
            <button className="btn-outline" onClick={() => setOpenSingle(false)}>Cancel</button>
            <button className="btn-primary" onClick={addSingle}>Add</button>
          </>
        }
      >
        <div className="grid-2">
          <input placeholder="Stock Name" value={single.name} onChange={(e) => setSingle({ ...single, name: e.target.value })} />
          <input placeholder="Exchange (e.g., NSE/NASDAQ)" value={single.exchange} onChange={(e) => setSingle({ ...single, exchange: e.target.value })} />
          <input type="number" placeholder="Quantity" value={single.quantity} onChange={(e) => setSingle({ ...single, quantity: e.target.value })} />
          <input type="date" value={single.date} onChange={(e) => setSingle({ ...single, date: e.target.value })} />
          <input type="time" value={single.time} onChange={(e) => setSingle({ ...single, time: e.target.value })} />
          <input type="number" step="0.01" placeholder="Price" value={single.price} onChange={(e) => setSingle({ ...single, price: e.target.value })} />
        </div>
      </Modal>

      {/* Bulk Add */}
      <Modal
        open={openBulk}
        title="Bulk Add from CSV"
        onClose={() => setOpenBulk(false)}
        footer={
          <>
            <div className="muted" style={{ marginRight: "auto" }}>
              {bulkInvalid.length > 0 && (
                <>⚠️ {bulkInvalid.length} rows flagged (missing/invalid names or numbers)</>
              )}
            </div>
            <button className="btn-outline" onClick={() => setOpenBulk(false)}>Cancel</button>
            <button className="btn-primary" onClick={confirmBulkAdd}>Add {bulkRows.length} Stocks</button>
          </>
        }
      >
        <div className="bulk-list">
          {bulkRows.length === 0 && <div className="muted">No rows loaded. Choose a CSV to begin.</div>}
          {bulkRows.map((r, i) => (
            <div className="bulk-row" key={i}>
              <div className="name">{r.name}</div>
              <div className="muted">{r.exchange}</div>
              <div>Qty: {r.quantity}</div>
              <div>Price: {currency(Number(r.price))}</div>
              <button className="icon-btn" title="Remove" onClick={() => removeBulkRow(i)}>🗑️</button>
            </div>
          ))}
        </div>
        {bulkInvalid.length > 0 && (
          <div className="warn">
            Some rows may have misspelled/empty stock names or invalid numbers. Please review before adding.
          </div>
        )}
      </Modal>

      {/* Sell */}
      <SellModal
        open={openSell}
        row={sellRow}
        onClose={() => { setOpenSell(false); setSellRow(null); }}
        onSell={doSell}
      />
    </div>
  );
}

/* ------ Sell Modal (inline component) ------ */
function SellModal({ open, row, onClose, onSell }) {
  const [qty, setQty] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [price, setPrice] = useState("");

  React.useEffect(() => {
    if (open) { setQty(""); setDate(""); setTime(""); setPrice(""); }
  }, [open]);

  if (!open || !row) return null;

  return (
    <Modal
      open={open}
      title={`Sell ${row.name}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={() => onSell(qty, price, date, time)}>Sell</button>
        </>
      }
    >
      <div className="grid-2">
        <input type="number" placeholder="Quantity (required)" value={qty} onChange={(e) => setQty(e.target.value)} />
        <input type="number" step="0.01" placeholder={`Price (default ${row.currentPrice})`} value={price} onChange={(e) => setPrice(e.target.value)} />
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      </div>
      <div className="muted" style={{ marginTop: 8 }}>
        Only <b>Quantity</b> is mandatory. Others can be fetched from API later.
      </div>
    </Modal>
  );
}
