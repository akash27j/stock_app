import api from "./api";

export const getPortfolios = async () => {
  try {
    const response = await api.get("/portfolios");
    return response.data;
  } catch (error) {
    console.error("Failed to fetch portfolios:", error);
    return { portfolios: [], maxPortfolios: 3 };
  }
};

export const getPortfolioById = async (id) => {
  try {
    const response = await api.get(`/portfolios/${id}`);
    return response.data;
  } catch (error) {
    console.error("Failed to fetch portfolio:", error);
    throw error;
  }
};

export const createPortfolio = async (payload) => {
  try {
    const response = await api.post("/portfolios", payload);
    return response.data;
  } catch (error) {
    console.error("Failed to create portfolio:", error);
    throw error;
  }
};
// In portfolioApi.js - add error handling
export const checkDuplicateStock = async (portfolioId, data) => {
  try {
    console.log("📞 Making duplicate check API call...");
    const response = await api.post(`/portfolios/${portfolioId}/check-duplicate`, data);
    console.log("✅ API response:", response.data);
    return response.data;
  } catch (error) {
    console.error("❌ API call failed:", error);
    console.error("Error details:", error.response?.data);
    return { isDuplicate: false, existingTransactions: [] };
  }
};
export const addStockToPortfolio = async (portfolioId, stock) => {
  try {
    const response = await api.post(`/portfolios/${portfolioId}/stocks`, stock);
    return response.data;
  } catch (error) {
    console.error("Failed to add stock:", error);
    throw error;
  }
};

export const sellStockInPortfolio = async (portfolioId, { stockId, quantity }) => {
  try {
    const response = await api.post(`/portfolios/${portfolioId}/sell`, { stockId, quantity });
    return response.data;
  } catch (error) {
    console.error("Failed to sell stock:", error);
    throw error;
  }
};

export const getPortfolioTransactions = async (portfolioId) => {
  try {
    const response = await api.get(`/portfolios/${portfolioId}/transactions`);
    return response.data;
  } catch (error) {
    console.error("Failed to fetch transactions:", error);
    return [];
  }
};




// Add this new function to get user portfolio limits
export const getPortfolioLimit = async () => {
  try {
    const response = await api.get("/portfolios/limit");
    return response.data;
  } catch (error) {
    console.error("Failed to fetch portfolio limit:", error);
    return { max_portfolios: 3, type_name: 'standard', current_count: 0 };
  }
};


// portfolioApi.js
export const getDashboardData = async () => {
  try {
    const response = await api.get("/portfolios/dashboard/data");
    return response.data;
  } catch (error) {
    console.error("Failed to fetch dashboard data:", error);
    // Return a proper fallback structure with sector data
    return { 
      portfolios: [], 
      topWinners: [], 
      topLosers: [],
      sectorData: {
        byInvestment: [],
        byCompanies: []
      },
      maxPortfolios: 3,
      userType: 'standard'
    };
  }
};