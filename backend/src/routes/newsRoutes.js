// backend/src/routes/newsRoutes.js
const express = require("express");
const axios = require("axios");
const authenticateJWT = require("../middleware/authMiddleware"); // optional protection
const router = express.Router();

const NEWSAPI_KEY = process.env.NEWSAPI_KEY;

// GET /api/news?query=finance&pageSize=10
// This proxies to NewsAPI.org Top Headlines / everything endpoint.
router.get("/", authenticateJWT, async (req, res) => {
  try {
    if (!NEWSAPI_KEY) return res.status(500).json({ error: "NEWSAPI_KEY not configured on server" });

    const { query = "stock market OR finance", pageSize = 12 } = req.query;

    const url = `https://newsapi.org/v2/everything`;
    const params = {
      q: query,
      language: "en",
      sortBy: "publishedAt",
      pageSize,
      apiKey: NEWSAPI_KEY,
    };

    const resp = await axios.get(url, { params, timeout: 8000 });
    // Send a trimmed payload to frontend
    const articles = (resp.data.articles || []).map((a) => ({
      title: a.title,
      description: a.description,
      url: a.url,
      source: a.source?.name,
      publishedAt: a.publishedAt,
      urlToImage: a.urlToImage,
    }));

    res.json({ articles });
  } catch (err) {
    console.error("news proxy error", err?.message || err);
    res.status(500).json({ error: "Failed to fetch news" });
  }
});

module.exports = router;