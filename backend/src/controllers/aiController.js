//backend/src/controllers/aiController.js
const axios = require("axios");
const { getQuote } = require("../services/marketData");


// Convert [{role:'user'|'assistant', content:string}] → Gemini "contents" shape
function toGeminiContents(messages = [], systemPreamble = "") {
  const head = systemPreamble ? [{ role: "user", parts: [{ text: systemPreamble }]}] : [];
  const turns = messages.map(m => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }]
  }));
  return [...head, ...turns];
}

// --- helpers for Step 2A ---
const SYMBOL_MAP = {
    TCS: "TCS.NS",
    RELIANCE: "RELIANCE.NS",
    INFY: "INFY.NS",
    HDFCBANK: "HDFCBANK.NS",
    HCLTECH: "HCLTECH.NS",
    TATAMOTORS: "TATAMOTORS.NS",
  };
  
  function extractSymbolFromText(text = "") {
    const u = text.toUpperCase();
  
    // 1) direct tickers we know (expand any time)
    for (const k of Object.keys(SYMBOL_MAP)) {
      if (new RegExp(`\\b${k}\\b`).test(u)) return SYMBOL_MAP[k];
    }
    // 2) explicit “FOO.NS” pattern
    const m = u.match(/\b[A-Z]{2,10}\.NS\b/);
    if (m) return m[0];
  
    return null;
  }
  
  function buildPriceContext(info) {
    const whenIso = info?.ts ? new Date(info.ts * 1000).toISOString() : "unknown_time";
    return [
      "PRICE_CONTEXT:",
      `SYMBOL: ${info?.symbol ?? "unknown"}`,
      `PRICE: ${info?.price ?? "unknown"} ${info?.currency ?? ""}`.trim(),
      `EXCHANGE: ${info?.exchange ?? ""}`.trim(),
      `TIME_ISO: ${whenIso}`,
      `SOURCE: ${info?.source ?? "internal"}`,
      "If the user asks for a different symbol than above, do not guess; say you only fetched the symbol shown.",
      "If the provider is delayed, do not claim it is real-time."
    ].join("\n");
  }
  




  exports.chat = async (req, res) => {
    try {
      const { messages = [], system = "" } = req.body;
  
      // --- Step 2A: price-context injection ---
      let systemPreamble = system;
      const lastUserMsg = (messages[messages.length - 1]?.content || "").trim();
      const symbol = extractSymbolFromText(lastUserMsg);
  
      if (symbol) {
        try {
          // getQuote should return: { symbol, price, currency, exchange, ts, source }
          const info = await getQuote(symbol);
          const PRICE_CONTEXT = buildPriceContext(info);
          systemPreamble = systemPreamble ? `${systemPreamble}\n\n${PRICE_CONTEXT}` : PRICE_CONTEXT;
        } catch (e) {
          console.error("quote fetch failed:", e?.response?.data || e.message);
          // proceed without price context
        }
      }
  
      // --- Gemini call (unchanged, but use systemPreamble) ---
      const body = { contents: toGeminiContents(messages, systemPreamble) };
      const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  
      const resp = await axios.post(url, body, {
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY   // required header
        },
        timeout: 30000
      });
  
      const parts = resp.data?.candidates?.[0]?.content?.parts || [];
      const text = parts.map(p => p.text || "").join("").trim();
      res.json({ reply: text || "Sorry, I couldn't generate a response." });
    } catch (err) {
      console.error("Gemini error:", err?.response?.data || err.message);
      res.status(500).json({ error: "AI service failed." });
    }
  };