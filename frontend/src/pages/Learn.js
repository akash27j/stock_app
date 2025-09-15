// frontend/src/pages/Learn.js
import React, { useEffect, useState } from "react";
import api from "../services/api";
import "../styles/app.css"; // optional, additional styles (we'll include styles in app.css too)

// ✅ Updated with 6 video IDs (including the 3 you provided)
const DemoYouTubeIds = [
  "HewBrC1BMmg", // new ones you shared
  "8zWQ9aXmeaY",
  "5Vxjyz9DZ6k"
];

export default function Learn() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("stock market");
  const [pageSize] = useState(12);

  useEffect(() => {
    fetchNews();
    // eslint-disable-next-line
  }, []);

  const fetchNews = async (q = query) => {
    setLoading(true);
    try {
      const res = await api.get("/news", { params: { query: q, pageSize } });
      setArticles(res.data.articles || []);
    } catch (err) {
      console.error("Failed to load news", err);
      setArticles([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      {/* 📌 News Section */}
      <div className="panel wide">
        <div
          className="learn-head"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center"
          }}
        >
          <h2 className="panel-title">News</h2>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search news (e.g. IPO, Tesla, market news)"
              style={{
                padding: 8,
                borderRadius: 8,
                border: "1px solid var(--line)",
                background: "transparent",
                color: "inherit"
              }}
            />
            <button className="btn-primary" onClick={() => fetchNews(query)}>
              Search
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 20 }}>Loading news…</div>
        ) : (
          <div className="news-grid">
            {articles.length === 0 ? (
              <div className="muted">No news articles found.</div>
            ) : (
              articles.map((a, i) => (
                <a
                  key={i}
                  className="news-card"
                  href={a.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {a.urlToImage ? (
                    <img src={a.urlToImage} alt={a.title} />
                  ) : (
                    <div className="news-thumb">News</div>
                  )}
                  <div className="news-body">
                    <div className="news-title">{a.title}</div>
                    <div className="news-meta">
                      {a.source} •{" "}
                      {new Date(a.publishedAt).toLocaleString()}
                    </div>
                    <div className="news-desc">{a.description}</div>
                  </div>
                </a>
              ))
            )}
          </div>
        )}
      </div>

      {/* 📌 Videos Section */}
      <div className="panel wide">
        <div className="panel-title">Videos — Learn & Tutorials</div>
        <div className="video-grid">
          {DemoYouTubeIds.map((id) => (
            <div key={id} className="video-card">
              <iframe
                width="560"
                height="315"
                src={`https://www.youtube.com/embed/${id}`}
                title="YouTube video player"
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              ></iframe>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
