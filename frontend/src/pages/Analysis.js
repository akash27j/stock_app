import React, { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import Modal from "../components/Modal";

/*
  Analysis.js
  - Top risk cards (per-portfolio carousel + combined card with formulas)
  - Large performance multiline chart with 3 dropdowns (portfolio multi, index multi, timeframe single)
  - Stock allocation (per-portfolio carousel + combined pie)
  - Investment growth (per-portfolio carousel + combined) with zoom modals

  This version fixes a runtime error where zoomProps could be null.
*/

/* ---------- Demo portfolios (replace with API data later) ---------- */
const demoPortfolios = [
  {
    id: "p1",
    name: "Main Portfolio",
    holdings: [
      { id: "AAPL", name: "Apple", sector: "Technology", quantity: 10, avgPrice: 190, currentPrice: 197 },
      { id: "INFY.NS", name: "Infosys", sector: "IT Services", quantity: 12, avgPrice: 1520, currentPrice: 1535 },
      { id: "TCS.NS", name: "TCS", sector: "IT Services", quantity: 5, avgPrice: 3680, currentPrice: 3720 },
    ],
  },
  {
    id: "p2",
    name: "Portfolio B",
    holdings: [
      { id: "AAPL", name: "Apple", sector: "Technology", quantity: 5, avgPrice: 190, currentPrice: 197 },
      { id: "HDFC.NS", name: "HDFC Bank", sector: "Financials", quantity: 20, avgPrice: 1200, currentPrice: 1210 },
      { id: "RELI.NS", name: "Reliance", sector: "Energy", quantity: 2, avgPrice: 2400, currentPrice: 2450 },
    ],
  },
  {
    id: "p3",
    name: "Portfolio C",
    holdings: [
      { id: "TSLA", name: "Tesla", sector: "Automotive", quantity: 3, avgPrice: 250, currentPrice: 260 },
      { id: "INFY.NS", name: "Infosys", sector: "IT Services", quantity: 6, avgPrice: 1520, currentPrice: 1535 },
    ],
  },
];

/* ---------- Utilities: HHI, diversification ---------- */
const computeHHI = (weights) => {
  if (!weights || weights.length === 0) return 0;
  return weights.reduce((s, w) => s + w * w, 0); // 0..1
};
const formatRiskLabel = (v) => {
  const n = Number(v);
  if (n >= 60) return `${n.toFixed(1)}% - High`;
  if (n >= 30) return `${n.toFixed(1)}% - Moderate`;
  return `${n.toFixed(1)}% - Low`;
};
const COLORS = ["#66d9a3", "#7f8cff", "#ff7373", "#ffb86b", "#9ad0ff", "#f6a6ff", "#ffd46b", "#9ae6b4"];

/* ---------- Small UI components ---------- */
function MultiSelectDropdown({ label, options, selected, onChange }) {
  const [open, setOpen] = useState(false);
  const toggle = () => setOpen((s) => !s);
  const toggleOption = (id) => {
    if (selected.includes(id)) onChange(selected.filter((x) => x !== id));
    else onChange([...selected, id]);
  };
  return (
    <div style={{ position: "relative" }}>
      <button className="btn-outline" onClick={toggle} style={{ minWidth: 160 }}>
        {label} ({selected.length})
      </button>
      {open && (
        <div style={{
          position: "absolute", right: 0, top: "calc(100% + 8px)", zIndex: 60,
          background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 8, padding: 8, minWidth: 220
        }}>
          {options.map((o) => (
            <label key={o.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "6px 4px", cursor: "pointer" }}>
              <input type="checkbox" checked={selected.includes(o.id)} onChange={() => toggleOption(o.id)} />
              <span style={{ fontWeight: 700 }}>{o.label}</span>
            </label>
          ))}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
            <button className="btn-outline" onClick={() => { onChange([]); setOpen(false); }}>Clear</button>
            <button className="btn-primary" onClick={() => setOpen(false)}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}

function SingleSelectDropdown({ label, options, value, onChange }) {
  const [open, setOpen] = useState(false);
  const toggle = () => setOpen((s) => !s);
  return (
    <div style={{ position: "relative" }}>
      <button className="btn-outline" onClick={toggle} style={{ minWidth: 120 }}>
        {label}: {value}
      </button>
      {open && (
        <div style={{
          position: "absolute", right: 0, top: "calc(100% + 8px)", zIndex: 60,
          background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 8, padding: 8, minWidth: 160
        }}>
          {options.map((o) => (
            <div key={o.value} style={{ padding: 6 }}>
              <button className="btn-outline" style={{ width: "100%" }} onClick={() => { onChange(o.value); setOpen(false); }}>
                {o.label}
              </button>
            </div>
          ))}
          <div style={{ marginTop: 6, textAlign: "right" }}>
            <button className="btn-outline" onClick={() => setOpen(false)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- Main component ---------- */
export default function Analysis() {
  const [portfolios] = useState(demoPortfolios);

  const [selectedPortfolioIds, setSelectedPortfolioIds] = useState(portfolios.map(p => p.id));
  const [selectedIndices, setSelectedIndices] = useState([]);
  const [timeframe, setTimeframe] = useState("7D");

  const [zoomOpen, setZoomOpen] = useState(false);
  const [zoomProps, setZoomProps] = useState(null);

  const portfoliosWithMetrics = useMemo(() => {
    return portfolios.map((p) => {
      const vals = p.holdings.map(h => ({ ...h, value: (h.quantity || 0) * (h.currentPrice || h.avgPrice || 0) }));
      const total = vals.reduce((s, v) => s + v.value, 0) || 0;
      const stockWeights = vals.map(v => total ? v.value / total : 0);
      const hhiStock = computeHHI(stockWeights);
      const concStock = hhiStock * 100;
      const sectorAgg = vals.reduce((acc, v) => { const key = v.sector || "Other"; acc[key] = (acc[key] || 0) + v.value; return acc; }, {});
      const sectorWeights = Object.values(sectorAgg).map(x => total ? x / total : 0);
      const hhiSector = computeHHI(sectorWeights);
      const concSector = hhiSector * 100;
      const diversification = Math.max(0, 10 - (concStock + concSector) * 0.04);
      const pie = vals.map(v => ({ name: v.name, value: Math.round(v.value) }));
      const ts = makeTimeseries(total, timeframe);
      return { ...p, totalValue: total, concStock, concSector, diversification, pie, timeseries: ts, sectorAgg };
    });
  }, [portfolios, timeframe]);

  const combined = useMemo(() => {
    const map = {};
    portfolios.forEach((p) => {
      p.holdings.forEach((h) => {
        const key = h.id || h.name;
        const val = (h.quantity || 0) * (h.currentPrice || h.avgPrice || 0);
        if (!map[key]) map[key] = { ...h, value: 0 };
        map[key].value += val;
      });
    });
    const combinedVals = Object.values(map);
    const total = combinedVals.reduce((s, v) => s + v.value, 0) || 0;
    const stockWeights = combinedVals.map(v => total ? v.value / total : 0);
    const hhiStock = computeHHI(stockWeights);
    const concStock = hhiStock * 100;
    const sectorAgg = combinedVals.reduce((acc, v) => { const s = v.sector || "Other"; acc[s] = (acc[s] || 0) + v.value; return acc; }, {});
    const sectorWeights = Object.values(sectorAgg).map(x => total ? x / total : 0);
    const hhiSector = computeHHI(sectorWeights);
    const concSector = hhiSector * 100;
    const diversification = Math.max(0, 10 - (concStock + concSector) * 0.04);
    const pie = combinedVals.map(v => ({ name: v.name || v.id, value: Math.round(v.value) }));
    const timeseries = makeTimeseries(total, timeframe);
    return { total, concStock, concSector, diversification, pie, timeseries, sectorAgg };
  }, [portfolios, timeframe]);

  const performanceSeries = useMemo(() => {
    const chosenPortfolios = portfoliosWithMetrics.filter(p => selectedPortfolioIds.includes(p.id));
    const labels = chosenPortfolios.length > 0 ? chosenPortfolios[0].timeseries.map(x => x.t) : makeTimeseries(1, timeframe).map(x => x.t);
    const rows = labels.map((t, i) => {
      const row = { t };
      chosenPortfolios.forEach((p) => { row[p.id] = p.timeseries[i] ? p.timeseries[i].value : null; });
      if (selectedIndices.includes("NIFTY")) row["NIFTY"] = simulateIndexValue(i, timeframe, 10000);
      if (selectedIndices.includes("SENSEX")) row["SENSEX"] = simulateIndexValue(i, timeframe, 50000);
      return row;
    });
    return rows;
  }, [portfoliosWithMetrics, selectedPortfolioIds, selectedIndices, timeframe]);

  function openZoom(title, type, data) {
    setZoomProps({ title, type, data });
    setZoomOpen(true);
  }

  return (
    <div className="page">
      {/* Top: Risk cards */}
      <div className="panel wide">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 className="panel-title">Portfolio Risk Analysis</h2>
          <div className="muted">Stock / Sector concentration and diversification overview</div>
        </div>

        <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
          {/* Card 1: Individual */}
          <div className="panel" style={{ flex: 1, minHeight: 160, overflow: "hidden" }}>
            <div style={{ fontWeight: 800, marginBottom: 8 }}>Individual Portfolio Risk</div>
            <div style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 8 }}>
              {portfoliosWithMetrics.map((p) => (
                <div key={p.id} style={{ minWidth: 280, padding: 12, borderRadius: 10, background: "var(--panel)", border: "1px solid var(--line)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <div style={{ fontWeight: 800 }}>{p.name}</div>
                    <div className="muted">Value: ${Math.round(p.totalValue)}</div>
                  </div>

                  <div style={{ marginTop: 10 }}>
                    <div className="muted">Stock Concentration</div>
                    <div style={{ fontWeight: 800 }}>{formatRiskLabel(p.concStock)}</div>
                  </div>

                  <div style={{ marginTop: 8 }}>
                    <div className="muted">Sector Concentration</div>
                    <div style={{ fontWeight: 800 }}>{formatRiskLabel(p.concSector)}</div>
                  </div>

                  <div style={{ marginTop: 8 }}>
                    <div className="muted">Diversification Score</div>
                    <div style={{ fontWeight: 800 }}>{p.diversification.toFixed(2)} / 10</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Card 2: Combined */}
          <div className="panel" style={{ width: 360 }}>
            <div style={{ fontWeight: 900 }}>Combined Portfolio Risk</div>
            <div style={{ marginTop: 12 }}>
              <div className="muted">Stock Concentration</div>
              <div style={{ fontWeight: 800 }}>{formatRiskLabel(combined.concStock)}</div>

              <div className="muted" style={{ marginTop: 8 }}>Sector Concentration</div>
              <div style={{ fontWeight: 800 }}>{formatRiskLabel(combined.concSector)}</div>

              <div className="muted" style={{ marginTop: 8 }}>Diversification Score</div>
              <div style={{ fontWeight: 800 }}>{combined.diversification.toFixed(2)} / 10</div>

              <div style={{ marginTop: 12 }} className="muted">
                <div><strong>Formulas:</strong></div>
                <div>Stock Concentration Risk: Σ (weight_of_stock)²</div>
                <div>Sector Concentration Risk: Σ (weight_of_sector)²</div>
                <div>Diversification Score: 10 - (StockConc + SectorConc) * constant</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Performance Graph Section */}
      <div className="panel wide" style={{ marginTop: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h3 className="panel-title">Performance vs Indices</h3>
            <div className="muted">Compare portfolio performance to Nifty 50 / Sensex</div>
          </div>

          {/* Controls */}
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <MultiSelectDropdown
              label="Portfolios"
              options={portfolios.map(p => ({ id: p.id, label: p.name }))}
              selected={selectedPortfolioIds}
              onChange={setSelectedPortfolioIds}
            />
            <MultiSelectDropdown
              label="Indices"
              options={[{ id: "NIFTY", label: "Nifty 50" }, { id: "SENSEX", label: "Sensex" }]}
              selected={selectedIndices}
              onChange={setSelectedIndices}
            />
            <SingleSelectDropdown
              label="Timeframe"
              options={[
                { value: "7D", label: "7D" },
                { value: "1M", label: "1M" },
                { value: "1Y", label: "1Y" },
                { value: "YTD", label: "YTD" },
              ]}
              value={timeframe}
              onChange={setTimeframe}
            />
          </div>
        </div>

        <div style={{ marginTop: 12, height: 320 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={performanceSeries}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="t" />
              <YAxis />
              <Tooltip />
              <Legend />
              {portfoliosWithMetrics.filter(p => selectedPortfolioIds.includes(p.id)).map((p, idx) => (
                <Line key={p.id} type="monotone" dataKey={p.id} stroke={COLORS[idx % COLORS.length]} dot={false} strokeWidth={2} />
              ))}
              {selectedIndices.includes("NIFTY") && <Line type="monotone" dataKey="NIFTY" stroke="#ffb86b" dot={false} strokeDasharray="5 5" />}
              {selectedIndices.includes("SENSEX") && <Line type="monotone" dataKey="SENSEX" stroke="#9ad0ff" dot={false} strokeDasharray="3 4" />}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Stock Allocation Section */}
      <div className="panel wide" style={{ marginTop: 12, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div className="panel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div className="panel-title">Individual Stock Allocation</div>
            <div className="muted">Scroll between portfolios</div>
          </div>
          <div style={{ display: "flex", gap: 12, marginTop: 12, overflowX: "auto", paddingBottom: 8 }}>
            {portfoliosWithMetrics.map((p, idx) => (
              <div key={p.id} style={{ minWidth: 260 }}>
                <div style={{ fontWeight: 800 }}>{p.name}</div>
                <div style={{ height: 180 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={p.pie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={60} label>
                        {p.pie.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel">
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <div className="panel-title">Combined Stock Allocation</div>
            <div className="muted">Across all portfolios</div>
          </div>
          <div style={{ marginTop: 12, height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={combined.pie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                  {combined.pie.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Investment Growth Section */}
      <div className="panel wide" style={{ marginTop: 12 }}>
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
    <div>
      <h3 className="panel-title">Investment Growth</h3>
      <div className="muted">Deposits & withdrawals reflected over time</div>
    </div>
  </div>

  <div style={{
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 12,
    marginTop: 12,
    alignItems: "start", // helps keep panels aligned
  }}>
    {/* LEFT: Individual portfolio carousel (one card visible at a time) */}
    <div className="panel" style={{ overflow: "hidden" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div className="muted">Individual investment over time</div>
      </div>

      {/* Horizontal snap container */}
      <div
        style={{
          display: "flex",
          gap: 12,
          marginTop: 12,
          overflowX: "auto",
          paddingBottom: 8,
          scrollSnapType: "x mandatory",
          scrollBehavior: "smooth",
          WebkitOverflowScrolling: "touch",
        }}
        /* optional: hide scrollbar on Webkit browsers */
        className="horizontal-snap-scroll"
      >
        {portfoliosWithMetrics.map((p, idx) => (
          <div
            key={p.id}
            style={{
              minWidth: "100%",             // occupy the whole left column
              flex: "0 0 100%",             // prevent shrinking/growing
              scrollSnapAlign: "start",     // snap point
              boxSizing: "border-box",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontWeight: 800 }}>{p.name}</div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn-outline" onClick={() => openZoom(`${p.name} — Investment`, "line", p.timeseries)}>🔍</button>
              </div>
            </div>

            <div style={{ height: 180, marginTop: 8 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={p.timeseries}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="t" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="value" stroke={COLORS[idx % COLORS.length]} dot={false} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))}
      </div>
    </div>

    {/* RIGHT: Combined Investment (keeps inside frame) */}
    <div className="panel">
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <div className="panel-title">Combined Investment Over Time</div>
        <div>
          <button className="btn-outline" onClick={() => openZoom("Combined Investment", "line", combined.timeseries)}>🔍</button>
        </div>
      </div>

      <div style={{ marginTop: 12, height: 360, boxSizing: "border-box" }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={combined.timeseries}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="t" />
            <YAxis />
            <Tooltip />
            <Line type="monotone" dataKey="value" stroke="#19bc8b" dot={false} strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  </div>

  {/* CSS to hide scrollbar a little (optional) */}
  <style jsx>{`
    .horizontal-snap-scroll::-webkit-scrollbar { height: 8px; }
    .horizontal-snap-scroll::-webkit-scrollbar-thumb { border-radius: 999px; background: rgba(0,0,0,0.15); }
    /* If you want the scrollbar fully hidden on WebKit, uncomment next line */
    /* .horizontal-snap-scroll::-webkit-scrollbar { display: none; } */
  `}</style>
</div>

      {/* Zoom modal - guarded rendering */}
      <Modal open={zoomOpen} title={zoomProps?.title || "Zoom"} onClose={() => { setZoomOpen(false); setZoomProps(null); }}>
        <div style={{ height: 520 }}>
          {zoomProps && zoomProps.type === "pie" && Array.isArray(zoomProps.data) && (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={zoomProps.data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={180} label>
                  {zoomProps.data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}

          {zoomProps && zoomProps.type === "line" && Array.isArray(zoomProps.data) && (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={zoomProps.data}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="t" />
                <YAxis />
                <Tooltip />
                <Line type="monotone" dataKey="value" stroke="#4e9fff" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          )}

          {!zoomProps && <div style={{ padding: 20 }} className="muted">No data to display.</div>}
        </div>
      </Modal>
    </div>
  );
}

/* ---------- Helper functions for timeseries & indices ---------- */
function makeTimeseries(baseValue = 10000, timeframe = "7D") {
  const map = { "7D": 7, "1M": 30, "1Y": 12, "YTD": 9 };
  const n = map[timeframe] || 7;
  let v = baseValue || 1000;
  const data = [];
  for (let i = 0; i < n; i++) {
    const rnd = Math.sin(i * 0.6) * 0.02 + (Math.random() - 0.5) * 0.03;
    v = Math.max(0, v * (1 + rnd));
    const label = timeframe === "1Y" ? `M${i + 1}` : `T${i + 1}`;
    data.push({ t: label, value: Math.round(v) });
  }
  return data;
}
function simulateIndexValue(i, timeframe, base) {
  const multiplier = 1 + Math.sin(i * 0.4) * 0.02 + Math.cos(i * 0.7) * 0.01;
  return Math.round(base * multiplier);
}
