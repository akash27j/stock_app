// backend/src/services/marketData.js
const yahoo = require("yahoo-finance2").default;

exports.getQuote = async (symbol) => {
  const q = await yahoo.quote(symbol); // e.g. 'TCS.NS'
  return {
    symbol,
    price: q?.regularMarketPrice ?? null,
    currency: q?.currency ?? null,
    exchange: q?.fullExchangeName ?? null,
    ts: q?.regularMarketTime ?? null,  // epoch seconds from Yahoo
    source: "yahoo-finance2 (delayed)"
  };
};
