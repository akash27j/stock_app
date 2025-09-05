import React from "react";
import { useNavigate } from "react-router-dom";

const currency = (n) =>
  (n < 0 ? "- " : "") + "$" + Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: 0 });

const Card = ({ title, investment, pnl, color, onClick }) => (
  <div className="pf-card" style={{ "--card": color }} onClick={onClick}>
    <div className="pf-title">{title}</div>
    <div className="pf-metric">Total Investment</div>
    <div className="pf-amount">{currency(investment)}</div>
    <div className={"pf-pnl " + (pnl >= 0 ? "up" : "down")}>PnL {pnl >= 0 ? "+" : ""}{currency(pnl)}</div>
  </div>
);

const Row = ({ name, change, onClick }) => (
  <div className="stock-row" onClick={onClick}>
    <div>{name}</div>
    <div className={change >= 0 ? "up" : "down"}>{change >= 0 ? "+" : ""}{currency(change)}</div>
  </div>
);

const Portfolio = () => {
  const navigate = useNavigate();

  const portfolios = [
    { id: 1, title: "Main Portfolio", investment: 50000, pnl: 5000, color: "#1dd1a1" },
    { id: 2, title: "Retirement Fund", investment: 120000, pnl: -1200, color: "#7158e2" },
    { id: 3, title: "Savings Portfolio", investment: 15000, pnl: 800, color: "#ff6b6b" },
  ];

  const topWinners = [
    { name: "Lam Marth Farm", change: 5000 },
    { name: "Sick Maral Narm", change: 5200 },
    { name: "Deronden Naram", change: 1000 },
    { name: "Seronwis Jaris", change: 5777 },
    { name: "Techy Ltd", change: 3200 },
  ];

  const topLosers = [
    { name: "Sitrivend Nam", change: -5000 },
    { name: "Globex", change: -2100 },
    { name: "Initech", change: -1800 },
    { name: "Umbrella", change: -1200 },
    { name: "Hooli", change: -900 },
  ];

  return (
    <div className="page">
      <div className="cards">
        {portfolios.map((p) => (
          <Card
            key={p.id}
            {...p}
            onClick={() => navigate(`/app/portfolio/${p.id}`)} // ⬅️ go to detail page
          />
        ))}
      </div>

      <div className="split">
        <div className="panel">
          <div className="panel-title">Top 5 Performing Stocks</div>
          {topWinners.map((s, i) => (
            <Row key={i} {...s} onClick={() => alert(`Open ${s.name}`)} />
          ))}
        </div>
        <div className="panel">
          <div className="panel-title">Top 5 Underperforming Stocks</div>
          {topLosers.map((s, i) => (
            <Row key={i} {...s} onClick={() => alert(`Open ${s.name}`)} />
          ))}
        </div>
      </div>

      <div className="panel wide">
        <div className="panel-title">Sector-wise Split (Demo)</div>
        <div className="donut-wrap">
          <svg viewBox="0 0 42 42" className="donut">
            <circle className="ring" cx="21" cy="21" r="15.915" />
            <circle className="slice s1" cx="21" cy="21" r="15.915" strokeDasharray="30 70" strokeDashoffset="25" />
            <circle className="slice s2" cx="21" cy="21" r="15.915" strokeDasharray="25 75" strokeDashoffset="55" />
            <circle className="slice s3" cx="21" cy="21" r="15.915" strokeDasharray="15 85" strokeDashoffset="80" />
          </svg>
          <div className="donut-center">Demo</div>
        </div>
      </div>
    </div>
  );
};

export default Portfolio;
