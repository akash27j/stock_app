import React, { useEffect, useMemo, useRef, useState } from "react";
import Modal from "../components/Modal";

/*
 Screener.js
 - Sliding sub-nav (Alerts | Suggestions) with swipe support
 - Alerts: search + autosuggest, Set Price Alert modal, saved alerts list (edit/delete)
 - Suggestions: 3 cards (Diversification, Corporate Actions, Downtrending)
 - Uses localStorage for saved alerts (key: "stock_alerts")
 - Synthetic demo data used for all dynamic elements
*/

/* ---------------- Demo data ---------------- */
const demoStocks = [
 { ticker: "AAPL", name: "Apple Inc", exchange: "NASDAQ", currentPrice: 197.2 },
 { ticker: "TCS.NS", name: "TCS", exchange: "NSE", currentPrice: 3720.3 },
 { ticker: "INFY.NS", name: "Infosys", exchange: "NSE", currentPrice: 1535.4 },
 { ticker: "RELI.NS", name: "Reliance", exchange: "NSE", currentPrice: 2450.0 },
 { ticker: "HDFC.NS", name: "HDFC Bank", exchange: "NSE", currentPrice: 1210.7 },
 { ticker: "TSLA", name: "Tesla", exchange: "NASDAQ", currentPrice: 260.5 },
 { ticker: "ZOMATO.NS", name: "Zomato", exchange: "NSE", currentPrice: 180.4 },
 { ticker: "TATASTEEL.NS", name: "Tata Steel", exchange: "NSE", currentPrice: 120.5 },
];

const demoCorporateActions = [
 { text: "SBI: Has announced a 5:1 bonus issue. Record date: 28 Sep 2025.", id: "ca1", date: "2025-09-28" },
 { text: "RELIANCE: Declared a dividend of ₹15 per share.", id: "ca2", date: "2025-09-15" },
 { text: "INFOSYS: Announced a stock split 2:1. Record date: 02 Oct 2025.", id: "ca3", date: "2025-10-02" },
];

const demoDowntrending = [
 { ticker: "ZOMATO.NS", name: "Zomato", currentPrice: 180.4, change7dPct: -6.5 },
 { ticker: "RELI.NS", name: "Reliance", currentPrice: 2450.0, change7dPct: -2.1 },
 { ticker: "TSLA", name: "Tesla", currentPrice: 260.5, change7dPct: -4.3 },
];

/* ---------------- helpers ---------------- */
const readAlerts = () => {
 try {
 return JSON.parse(localStorage.getItem("stock_alerts") || "[]");
 } catch {
 return [];
 }
};
const writeAlerts = (list) => localStorage.setItem("stock_alerts", JSON.stringify(list));

/* ---------------- Main component ---------------- */
export default function Screener() {
 // sub-nav: "alerts" | "suggestions"
 const [tab, setTab] = useState("alerts");

 // swipe support
 const swipeRef = useRef();
 useEffect(() => {
 const el = swipeRef.current;
 if (!el) return;
 let startX = 0;
 let currentX = 0;

 const onTouchStart = (e) => {
 startX = e.touches?.[0]?.clientX ?? 0;
 currentX = startX;
 };
 const onTouchMove = (e) => {
 currentX = e.touches?.[0]?.clientX ?? currentX;
 };
 const onTouchEnd = () => {
 const dx = currentX - startX;
 if (Math.abs(dx) < 40) return; // ignore small slides
 if (dx > 0) {
 // swipe right -> previous tab
 setTab((t) => (t === "suggestions" ? "alerts" : t));
 } else {
 // swipe left -> next tab
 setTab((t) => (t === "alerts" ? "suggestions" : t));
 }
 startX = 0;
 currentX = 0;
 };

 el.addEventListener("touchstart", onTouchStart);
 el.addEventListener("touchmove", onTouchMove);
 el.addEventListener("touchend", onTouchEnd);
 return () => {
 el.removeEventListener("touchstart", onTouchStart);
 el.removeEventListener("touchmove", onTouchMove);
 el.removeEventListener("touchend", onTouchEnd);
 };
 }, []);

 /* ---------------- ALERTS tab state ---------------- */
 const [query, setQuery] = useState("");
 const [suggestions, setSuggestions] = useState([]);
 const [alerts, setAlerts] = useState(() => readAlerts());
 const [showModal, setShowModal] = useState(false);
 const [modalStock, setModalStock] = useState(null); // { ticker, name, currentPrice }
 const [targetPrice, setTargetPrice] = useState("");
 const [editingId, setEditingId] = useState(null);

 // autosuggest logic
 useEffect(() => {
 const q = (query || "").trim().toUpperCase();
 if (!q) {
 setSuggestions([]);
 return;
 }
 // match by ticker or name
 const matches = demoStocks.filter(
 (s) => s.ticker.includes(q) || s.name.toUpperCase().includes(q) || s.ticker.replace(/\..+$/, "").includes(q)
 );
 setSuggestions(matches.slice(0, 6));
 }, [query]);

 const openSetAlertModal = (stock) => {
 setModalStock(stock);
 setTargetPrice(stock?.currentPrice ?? "");
 setEditingId(null);
 setShowModal(true);
 };

 const onSaveAlert = () => {
 if (!modalStock || !targetPrice) {
 alert("Please provide target price.");
 return;
 }
 // either new or update existing
 if (editingId) {
 const updated = alerts.map((a) => (a.id === editingId ? { ...a, targetPrice: Number(targetPrice) } : a));
 setAlerts(updated);
 writeAlerts(updated);
 } else {
 const id = `alert_${Date.now()}`;
 const row = {
 id,
 ticker: modalStock.ticker,
 name: modalStock.name,
 currentPrice: Number(modalStock.currentPrice ?? 0),
 targetPrice: Number(targetPrice),
 createdAt: new Date().toISOString(),
 };
 const updated = [row, ...alerts];
 setAlerts(updated);
 writeAlerts(updated);
 }
 setShowModal(false);
 setModalStock(null);
 setTargetPrice("");
 setEditingId(null);
 };

 const onEditAlert = (alert) => {
 setEditingId(alert.id);
 setModalStock({ ticker: alert.ticker, name: alert.name, currentPrice: alert.currentPrice });
 setTargetPrice(alert.targetPrice);
 setShowModal(true);
 };

 const onDeleteAlert = (id) => {
 if (!window.confirm("Delete this alert?")) return;
 const updated = alerts.filter((a) => a.id !== id);
 setAlerts(updated);
 writeAlerts(updated);
 };

 /* ---------------- SUGGESTIONS tab (synthetic) ---------------- */
 const diversificationSummary = useMemo(() => {
 // synthetic analysis text
 return {
 summary: "Your combined portfolio has 60% exposure to the Finance sector. Consider diversifying into Real Estate and Healthcare.",
 suggestions: [
 { sub: "P1", text: "Suggest rebalancing from HDFCBANK to INFOSYS (reduce 5% exposure to Financials, add to IT Services)." },
 { sub: "P2", text: "For P2: Consider adding REITs or real estate ETFs to lower concentration." },
 { sub: "P3", text: "P3: Trim TSLA exposure by 10% to reduce volatility." },
 ],
 };
 }, []);

 const corporateActions = demoCorporateActions;
 const downtrending = demoDowntrending;

 /* ---------------- utility helpers for UI ---------------- */
 const chooseSuggestion = (s) => {
 // if s is object from demoStocks
 if (s && s.ticker) {
 openSetAlertModal(s);
 setQuery("");
 setSuggestions([]);
 } else if (typeof s === "string") {
 // create a synthetic stock object for unknown tickers
 const stock = { ticker: s.toUpperCase(), name: s.toUpperCase(), currentPrice: 100.0 };
 openSetAlertModal(stock);
 setQuery("");
 setSuggestions([]);
 }
 };

 useEffect(() => {
 // keep alerts in sync with localStorage (in case of multiple tabs)
 const onStorage = (e) => {
 if (e.key === "stock_alerts") setAlerts(readAlerts());
 };
 window.addEventListener("storage", onStorage);
 return () => window.removeEventListener("storage", onStorage);
 }, []);

 /* ---------------- Render ---------------- */
 return (
 <div className="page" ref={swipeRef}>
 {/* Sub-nav */}
 <div className="sub-nav" style={{ marginBottom: 12 }}>
 <div className={`sub-tab ${tab === "alerts" ? "active" : ""}`} onClick={() => setTab("alerts")}>Alerts</div>
 <div className={`sub-tab ${tab === "suggestions" ? "active" : ""}`} onClick={() => setTab("suggestions")}>Suggestions</div>
 <div className="sub-slider" style={{ transform: tab === "alerts" ? "translateX(0%)" : "translateX(100%)" }} />
 </div>

 {/* Main content area - animate slide between tabs */}
 <div className="tab-viewport">
 <div className="tab-inner" style={{ transform: tab === "alerts" ? "translateX(0%)" : "translateX(-50%)" }}>
 {/* ---------- ALERTS COLUMN ---------- */}
 <section className="tab-page" aria-hidden={tab !== "alerts"}>
 <div className="panel">
 <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
 <h3 className="panel-title">Create Price Alerts</h3>
 <div className="muted">Search to add a stock alert (e.g., TATASTEEL)</div>
 </div>

 {/* Search */}
 <div style={{ marginTop: 12, display: "flex", gap: 8, alignItems: "center" }}>
 <div style={{ flex: 1, position: "relative" }}>
 <input
 className="input"
 placeholder="Search to add a stock alert (e.g., TATASTEEL)"
 value={query}
 onChange={(e) => setQuery(e.target.value)}
 onKeyDown={(e) => {
 if (e.key === "Enter") {
 const q = (query || "").trim();
 if (q) chooseSuggestion(q);
 }
 }}
 />
 <button className="search-btn" onClick={() => { const q = (query || "").trim(); if (q) chooseSuggestion(q); }}>
 🔍
 </button>

 {/* suggestion dropdown */}
 {suggestions.length > 0 && (
 <div className="suggestions-list">
 {suggestions.map((s) => (
 <div key={s.ticker} className="suggestion-row" onClick={() => chooseSuggestion(s)}>
 <div style={{ fontWeight: 800 }}>{s.ticker}</div>
 <div className="muted" style={{ marginLeft: 8 }}>{s.name} • {s.exchange} • ₹{s.currentPrice}</div>
 </div>
 ))}
 </div>
 )}
 </div>
 </div>

 {/* Saved alerts */}
 <div style={{ marginTop: 16 }}>
 <div style={{ marginBottom: 8, fontWeight: 800 }}>Saved Alerts ({alerts.length})</div>
 {alerts.length === 0 ? (
 <div className="muted">No alerts yet — add one using the search box above.</div>
 ) : (
 <div className="alerts-list">
 {alerts.map((a) => (
 <div className="alert-row" key={a.id}>
 <div style={{ flex: 1 }}>
 <div style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
 <div style={{ fontWeight: 900 }}>{a.ticker}</div>
 <div className="muted">{a.name}</div>
 </div>
 <div className="muted">Current: ₹{Number(a.currentPrice).toFixed(2)}</div>
 </div>

 <div style={{ textAlign: "right", marginLeft: 12 }}>
 <div style={{ fontWeight: 800 }}>Target: ₹{Number(a.targetPrice).toFixed(2)}</div>
 <div style={{ display: "flex", gap: 8, marginTop: 8, justifyContent: "flex-end" }}>
 <button className="btn-outline" onClick={() => onEditAlert(a)}>Modify</button>
 <button className="btn-danger" onClick={() => onDeleteAlert(a.id)}>Delete</button>
 </div>
 </div>
 </div>
 ))}
 </div>
 )}
 </div>
 </div>
 </section>

 {/* ---------- SUGGESTIONS COLUMN ---------- */}
 <section className="tab-page" aria-hidden={tab !== "suggestions"}>
 <div className="panel">
 <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
 <h3 className="panel-title">Suggestions</h3>
 <div className="muted">Actionable insights and curated feeds</div>
 </div>

 <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 12, marginTop: 12 }}>
 {/* Card 1: Diversification */}
 <div className="panel" style={{ padding: 16 }}>
 <div style={{ display: "flex", justifyContent: "space-between" }}>
 <div style={{ fontWeight: 900 }}>Diversification Suggestions</div>
 </div>
 <div style={{ marginTop: 8 }}>{diversificationSummary.summary}</div>
 <div style={{ marginTop: 12 }}>
 {diversificationSummary.suggestions.map((s, i) => (
 <div key={i} style={{ padding: 8, borderRadius: 8, border: "1px solid var(--line)", marginBottom: 8 }}>
 <div style={{ fontWeight: 800 }}>{s.sub}</div>
 <div className="muted">{s.text}</div>
 </div>
 ))}
 </div>
 </div>

 {/* Card 2: Corporate Actions */}
 <div className="panel" style={{ padding: 16 }}>
 <div style={{ display: "flex", justifyContent: "space-between" }}>
 <div style={{ fontWeight: 900 }}>Corporate Actions</div>
 <div className="muted">Recent</div>
 </div>
 <div style={{ marginTop: 12 }}>
 <div style={{ maxHeight: 220, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
 {corporateActions.map((ca) => (
 <div key={ca.id} style={{ padding: 8, borderRadius: 8, border: "1px solid var(--line)" }}>
 <div style={{ fontWeight: 800 }}>{ca.text.split(":")[0]}</div>
 <div className="muted" style={{ marginTop: 4 }}>{ca.text}</div>
 <div className="muted" style={{ marginTop: 6, fontSize: 12 }}>Date: {ca.date}</div>
 </div>
 ))}
 </div>
 </div>
 </div>

 {/* Card 3: Downtrending Stocks */}
 <div className="panel" style={{ padding: 16 }}>
 <div style={{ display: "flex", justifyContent: "space-between" }}>
 <div style={{ fontWeight: 900 }}>Stocks in Downtrend</div>
 <div className="muted">7-day change</div>
 </div>
 <div style={{ marginTop: 12 }}>
 {downtrending.map((s) => (
 <div key={s.ticker} style={{ display: "flex", justifyContent: "space-between", padding: 8, borderBottom: "1px dashed var(--line)" }}>
 <div>
 <div style={{ fontWeight: 800 }}>{s.name} • {s.ticker}</div>
 <div className="muted">Current: ₹{s.currentPrice.toFixed(2)}</div>
 </div>
 <div style={{ textAlign: "right", color: "#e74c3c", fontWeight: 800 }}>
 {s.change7dPct}%{/* already negative */}
 </div>
 </div>
 ))}
 </div>
 </div>
 </div>
 </div>
 </section>
 </div>
 </div>

 {/* ---------- Set Price Alert Modal ---------- */}
 <Modal
 open={showModal}
 title={editingId ? "Edit Price Alert" : "Set Price Alert"}
 onClose={() => { setShowModal(false); setModalStock(null); setEditingId(null); }}
 footer={
 <>
 <button className="btn-outline" onClick={() => { setShowModal(false); setModalStock(null); setEditingId(null); }}>Cancel</button>
 <button className="btn-primary" onClick={onSaveAlert}>Save Alert</button>
 </>
 }
 >
 <div style={{ display: "grid", gap: 8 }}>
 <div>
 <div className="muted">Stock</div>
 <div style={{ fontWeight: 900, fontSize: 18 }}>{modalStock?.ticker} {modalStock?.name ? `• ${modalStock.name}` : ""}</div>
 </div>

 <div>
 <div className="muted">Current Market Price</div>
 <div style={{ fontWeight: 800 }}>₹{Number(modalStock?.currentPrice ?? 0).toFixed(2)}</div>
 </div>

 <div>
 <div className="muted">Target Price</div>
 <input
 className="input"
 type="number"
 value={targetPrice}
 onChange={(e) => setTargetPrice(e.target.value)}
 placeholder="Enter target price (₹)"
 />
 </div>
 </div>
 </Modal>
 </div>
 );
}

