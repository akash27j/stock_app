// Portfolio.js
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getDashboardData, createPortfolio } from "../services/portfolioApi";
import Modal from "../components/Modal";
import Shrimmer from "./Shimmer";

const currency = (n) =>
  (n < 0 ? "- " : "") + "₹" + Math.abs(n).toLocaleString('en-IN', { 
    minimumFractionDigits: 2, 
    maximumFractionDigits: 2 
  });

// Updated Card component
const Card = ({ title, investment, pnl, pnlPercent, isProfit, color, onClick }) => {
  const formattedPnl = `${isProfit && pnl > 0 ? '+' : ''}${currency(pnl || 0)}`;
  const formattedPercent = `${isProfit && pnlPercent > 0 ? '+' : ''}${Math.abs(pnlPercent || 0).toFixed(2)}%`;
  
  return (
    <div className="pf-card" style={{ "--card": color }} onClick={onClick}>
      <div className="pf-title">{title}</div>
      <div className="pf-metric">Total Investment</div>
      <div className="pf-amount">{currency(investment || 0)}</div>
      <div className={`pf-pnl ${isProfit ? 'up' : 'down'}`}>
        <div>{formattedPnl}</div>
        <div className="pnl-percent">{formattedPercent}</div>
      </div>
    </div>
  );
};

// Updated Row component
const Row = ({ name, change, changePercent, isProfit, onClick }) => {
  const formattedChange = `${isProfit && change > 0 ? '+' : ''}${currency(change || 0)}`;
  const formattedPercent = `${isProfit && changePercent > 0 ? '+' : ''}${Math.abs(changePercent || 0).toFixed(2)}%`;
  
  return (
    <div className="stock-row" onClick={onClick}>
      <div className="stock-name">{name || "Unknown Stock"}</div>
      <div className="stock-values">
        <span className={isProfit ? 'up' : 'down'}>{formattedChange}</span>
        <span className={`percent ${isProfit ? 'up' : 'down'}`}>{formattedPercent}</span>
      </div>
    </div>
  );
};

const Portfolio = () => {
  const navigate = useNavigate();
  
  // ✅ Added localCache state
  const [localCache, setLocalCache] = useState({
    portfolios: [], 
    topWinners: [], 
    topLosers: [],
    sectorData: {
      byInvestment: [],
      byCompanies: []
    },
    maxPortfolios: 3,
    userType: 'standard'
  });

  // ✅ Updated to use localCache initially
  const [dashboardData, setDashboardData] = useState(localCache);

  const [loading, setLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newPortfolioName, setNewPortfolioName] = useState("");
  const [newPortfolioDesc, setNewPortfolioDesc] = useState("");
  const [hoveredSector, setHoveredSector] = useState(null);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    fetchDashboardData();

    // ✅ Setup interval to fetch every 5 seconds
    const intervalId = setInterval(fetchDashboardData, 5000);
    return () => clearInterval(intervalId); // cleanup on unmount
  }, []);

  // ✅ Update dashboardData whenever localCache changes
  useEffect(() => {
    setDashboardData(localCache);
  }, [localCache]);

  const fetchDashboardData = async () => {
    try {
      const data = await getDashboardData();
      
      const processedData = {
        portfolios: data.portfolios || [],
        topWinners: data.topWinners || [],
        topLosers: data.topLosers || [],
        sectorData: data.sectorData || {
          byInvestment: [],
          byCompanies: []
        },
        maxPortfolios: data.maxPortfolios || 3,
        userType: data.userType || 'standard'
      };

      // ✅ Update localCache, dashboardData will follow via useEffect
      setLocalCache(processedData);

    } catch (err) {
      console.error("Failed to fetch dashboard data:", err);
      setLocalCache({
        portfolios: [],
        topWinners: [],
        topLosers: [],
        sectorData: {
          byInvestment: [],
          byCompanies: []
        },
        maxPortfolios: 3,
        userType: 'standard'
      });
    } finally {
      setLoading(false);
    }
  }
  const handleCreateClick = () => {
    setIsCreateModalOpen(true);
  };

  const handleCreatePortfolio = async () => {
    if (!newPortfolioName.trim()) {
      alert("Please enter a portfolio name");
      return;
    }
    try {
      const response = await createPortfolio({
        name: newPortfolioName,
        description: newPortfolioDesc
      });

      if (response && response.portfolio_id) {
        setIsCreateModalOpen(false);
        setNewPortfolioName("");
        setNewPortfolioDesc("");
        fetchDashboardData();
      } else {
        alert("Failed to create portfolio.");
      }
    } catch (err) {
      console.error("Failed to create portfolio:", err);
      alert("Failed to create portfolio. Check console for details.");
    }
  };

  // Generate donut chart data from sector data
 // Generate donut chart data from sector data
const donutData = useMemo(() => {
  if (!dashboardData.sectorData.byInvestment || dashboardData.sectorData.byInvestment.length === 0) {
    return null;
  }

  const colors = [
    "#66d9a3", "#7f8cff", "#ff7373", "#ffb86b", "#9ad0ff", 
    "#f6a6ff", "#ffd46b", "#9ae6b4", "#4e9fff", "#ff6b6b"
  ];

  return dashboardData.sectorData.byInvestment.map((sector, index) => {
    const companiesData = dashboardData.sectorData.byCompanies.find(s => s.sector === sector.sector);
    return {
      sector: sector.sector,
      value: parseFloat(sector.total_investment || 0),
      weight: parseFloat(sector.percentage_contribution || 0),
      color: colors[index % colors.length],
      companies: companiesData?.companies_invested || 0,
      companyNames: companiesData?.company_names || []
    };
  });
}, [dashboardData.sectorData]);

  // Calculate the donut chart segments
  const donutSegments = useMemo(() => {
    if (!donutData || donutData.length === 0) return [];

    const totalWeight = donutData.reduce((sum, sector) => sum + sector.weight, 0);
    let accumulated = 0;
    
    return donutData.map(sector => {
      const segmentLength = totalWeight > 0 ? (sector.weight / totalWeight) * 100 : 0;
      const segment = {
        ...sector,
        start: accumulated,
        length: segmentLength
      };
      accumulated += segmentLength;
      return segment;
    });
  }, [donutData]);

  // Calculate total investment for display
  const totalInvestment = useMemo(() => {
    if (!donutData || donutData.length === 0) return 0;
    return donutData.reduce((sum, sector) => sum + sector.value, 0);
  }, [donutData]);

  // Handle mouse move on donut segments
  const handleDonutHover = (event, sector) => {
    setHoveredSector(sector);
    const rect = event.currentTarget.getBoundingClientRect();
    setTooltipPosition({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    });
  };

  if (loading) return <div className="page"><Shrimmer/></div>;

  return (
    <div className="page">
      <Modal
        open={isCreateModalOpen}
        title="Create New Portfolio"
        onClose={() => setIsCreateModalOpen(false)}
        footer={
          <div>
            <button className="btn-outline" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </button>
            <button className="btn-primary" onClick={handleCreatePortfolio}>
              Create
            </button>
          </div>
        }
      >
        <div className="grid-2">
          <input
            type="text"
            placeholder="Portfolio Name *"
            value={newPortfolioName}
            onChange={(e) => setNewPortfolioName(e.target.value)}
            required
          />
          <input
            type="text"
            placeholder="Description (Optional)"
            value={newPortfolioDesc}
            onChange={(e) => setNewPortfolioDesc(e.target.value)}
          />
        </div>
      </Modal>

      <div className="cards">
        {dashboardData.portfolios.map((p, index) => {
          const portfolioColors = [
            "#8aae59ff", // Green
            "#ae4242ff", // Red
            "#d8a3d3ff", // Orange
            "#9ad0ff", // Light Blue
            "#f6a6ff", // Pink
            "#ffd46b", // Yellow
            "#9ae6b4", // Mint Green
            "#7f8cff", // Purple
            "#ff6b6b",  // Coral
            "#4e9fff"
          ];
          
          const investment = p.investment || 0;
          const pnlValue = p.pnl || 0;
          const pnlPercent = p.pnl_percent || 0;
          const isProfit = p.is_profit !== undefined ? p.is_profit : pnlValue >= 0;
          const portfolioId = p.portfolio_id || p.id;
          
          // Get color based on index (cycles through colors)
          const color = portfolioColors[index % portfolioColors.length];
  
          return (
            <Card
              key={portfolioId}
              title={p.name}
              investment={investment}
              pnl={pnlValue}
              pnlPercent={pnlPercent}
              isProfit={isProfit}
              color={color}
              onClick={() => navigate(`/app/portfolio/${portfolioId}`)}
            />
          );
        })}

        {dashboardData.portfolios.length < dashboardData.maxPortfolios && (
          <div className="pf-card create-card" onClick={handleCreateClick}>
            + Create Portfolio ({dashboardData.portfolios.length}/{dashboardData.maxPortfolios})
          </div>
        )}
      </div>

      <div className="split">
        <div className="panel">
          <div className="panel-title">Top 5 Performing Stocks</div>
          {dashboardData.topWinners.length === 0 ? (
            <div className="muted">No stocks added yet.</div>
          ) : (
            dashboardData.topWinners.map((s, i) => {
              // Use new backend response structure
              const pnlValue = s.pnl || 0;
              const pnlPercent = s.pnl_percent || 0;
              const isProfit = s.is_profit !== undefined ? s.is_profit : pnlValue >= 0;
              
              return (
                <Row 
                  key={i} 
                  name={s.name || s.company_name} 
                  change={pnlValue}
                  changePercent={pnlPercent}
                  isProfit={isProfit}
                  onClick={() => alert(`Open ${s.name || s.company_name}`)} 
                />
              );
            })
          )}
        </div>

        <div className="panel">
          <div className="panel-title">Top 5 Underperforming Stocks</div>
          {dashboardData.topLosers.length === 0 ? (
            <div className="muted">No performance data available.</div>
          ) : (
            dashboardData.topLosers.map((s, i) => {
              // Use new backend response structure
              const pnlValue = s.pnl || 0;
              const pnlPercent = s.pnl_percent || 0;
              const isProfit = s.is_profit !== undefined ? s.is_profit : pnlValue >= 0;
              
              return (
                <Row 
                  key={i} 
                  name={s.name || s.company_name} 
                  change={pnlValue}
                  changePercent={pnlPercent}
                  isProfit={isProfit}
                  onClick={() => window.open(`https://finance.yahoo.com/quote/${s.symbol}?err=1`,"_blank")}
                />
              );
            })
          )}
        </div>
      </div>

      <div className="panel wide">
        <div className="panel-title">
          Sector-wise Split (By Investment)
          <button 
            className="btn-outline" 
            onClick={fetchDashboardData}
            style={{float: 'right', fontSize: '0.8rem'}}
          >
            Refresh
          </button>
        </div>
        
        {donutData && donutData.length > 0 ? (
          <div className="donut-container">
            <div className="donut-wrap">
              <svg 
                viewBox="0 0 42 42" 
                className="donut"
                onMouseLeave={() => setHoveredSector(null)}
              >
                <circle className="ring" cx="21" cy="21" r="15.915" />
                {donutSegments.map((segment, index) => (
                  <circle
                    key={index}
                    className="slice"
                    cx="21"
                    cy="21"
                    r="15.915"
                    stroke={segment.color}
                    strokeWidth="3"
                    strokeDasharray={`${segment.length} ${100 - segment.length}`}
                    strokeDashoffset={25 - segment.start}
                    fill="none"
                    onMouseEnter={(e) => handleDonutHover(e, segment.sector)}
                    onMouseMove={(e) => handleDonutHover(e, segment.sector)}
                    style={{ cursor: 'pointer' }}
                  />
                ))}
                
                {/* Hover effect - highlight the hovered segment */}
                {hoveredSector && (
                  <circle
                    className="slice hovered"
                    cx="21"
                    cy="21"
                    r="15.915"
                    stroke={donutData.find(s => s.sector === hoveredSector)?.color || "#fff"}
                    strokeWidth="4"
                    strokeDasharray={`${donutData.find(s => s.sector === hoveredSector)?.weight || 0} ${100 - (donutData.find(s => s.sector === hoveredSector)?.weight || 0)}`}
                    strokeDashoffset={25 - (donutSegments.find(s => s.sector === hoveredSector)?.start || 0)}
                    fill="none"
                    opacity="0.8"
                  />
                )}
              </svg>
              
              <div className="donut-center">
                <div className="donut-total">Total</div>
                <div className="donut-value">₹{totalInvestment.toLocaleString('en-IN', {maximumFractionDigits: 2})}</div>
              </div>
              
              {/* Hover tooltip for sector details */}
{/* Hover tooltip for sector details */}
{hoveredSector && (
  <div 
    className="donut-tooltip"
    style={{
      left: `${tooltipPosition.x + 20}px`,
      top: `${tooltipPosition.y + 20}px`
    }}
  >
    <div className="tooltip-header">{hoveredSector}</div>
    <div className="tooltip-details">
      <div className="tooltip-metrics">
        <div>Weight: {donutData.find(s => s.sector === hoveredSector)?.weight.toFixed(1)}%</div>
        <div>Companies: {donutData.find(s => s.sector === hoveredSector)?.companies}</div>
        <div>Investment: ₹{donutData.find(s => s.sector === hoveredSector)?.value.toLocaleString('en-IN', {maximumFractionDigits: 2})}</div>
      </div>
      
      {/* Company names list - Only show on hover */}
      {donutData.find(s => s.sector === hoveredSector)?.companyNames && 
       donutData.find(s => s.sector === hoveredSector)?.companyNames.length > 0 && (
        <div className="tooltip-companies">
          <div className="companies-title">Companies:</div>
          <div className="companies-list">
            {donutData.find(s => s.sector === hoveredSector)?.companyNames.map((company, idx) => (
              <div key={idx} className="company-item">• {company}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  </div>
)}
            </div>
            
            <div className="donut-legend">
              {donutData.map((sector, index) => (
                <div 
                  key={index} 
                  className={`legend-item ${hoveredSector === sector.sector ? 'highlighted' : ''}`}
                  onMouseEnter={() => setHoveredSector(sector.sector)}
                  onMouseLeave={() => setHoveredSector(null)}
                >
                  <div className="legend-color" style={{ backgroundColor: sector.color }}></div>
                  <div className="legend-label">
                    <span className="legend-name">{sector.sector}</span>
                    <span className="legend-percent">{sector.weight.toFixed(1)}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="muted">
            {dashboardData.portfolios.length === 0 
              ? "Create a portfolio and add stocks to see sector allocation." 
              : "No sector data available. Add stocks to see sector allocation."}
          </div>
        )}
      </div>
{/* Companies by Sector Section */}
{dashboardData.sectorData.byCompanies && dashboardData.sectorData.byCompanies.length > 0 && (
  <div className="panel wide">
    <div className="panel-title">Companies by Sector</div>
    <div className="sector-companies-grid">
      {dashboardData.sectorData.byCompanies.map((sector, index) => (
        <div key={index} className="sector-companies-card">
          <div className="sector-header">
            <div className="sector-name">{sector.sector}</div>
            <div className="sector-count">{sector.companies_invested} company{sector.companies_invested !== 1 ? 's' : ''}</div>
          </div>
          <div className="companies-list">
            {sector.company_names && sector.company_names.length > 0 ? (
              sector.company_names.map((company, idx) => (
                <div key={idx} className="company-item">
                  • {company}
                </div>
              ))
            ) : (
              <div className="muted">No companies data available</div>
            )}
          </div>
        </div>
      ))}
    </div>
  </div>
)}
    </div>
    
  );
};

export default Portfolio;