// services/realTimeService.js
import api from './api';

let refreshInterval = null;

export const startRealTimeUpdates = (callback, interval = 30000) => {
  // Clear any existing interval
  if (refreshInterval) {
    clearInterval(refreshInterval);
  }
  
  // Fetch data immediately
  callback();
  
  // Set up interval for continuous updates
  refreshInterval = setInterval(() => {
    callback();
  }, interval);
  
  return refreshInterval;
};

export const stopRealTimeUpdates = () => {
  if (refreshInterval) {
    clearInterval(refreshInterval);
    refreshInterval = null;
  }
};

export const getRealTimeData = async () => {
  try {
    const response = await api.get('/portfolios/dashboard/data');
    return response.data;
  } catch (error) {
    console.error('Error fetching real-time data:', error);
    // Return a proper fallback structure that matches the new backend response
    return { 
      portfolios: [], 
      topWinners: [], 
      topLosers: [],
      sectorData: {
        byInvestment: [],
        byCompanies: []
      },
      maxPortfolios: 3,
      userType: 'standard',
      lastUpdated: new Date().toISOString()
    };
  }
};