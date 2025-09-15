import React, { useEffect, useState, useContext } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import api from "../services/api";
import { ThemeContext } from "../context/ThemeContext"; // ⬅️ Import theme context
import ChatWidget from "./ChatWidget";

const AppLayout = () => {
  const [me, setMe] = useState(null);
  const [initials, setInitials] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useContext(ThemeContext); // ⬅️ Use theme context

  // 1) capture token from Google redirect (?token=...) once
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const t = params.get("token");
    if (t) {
      localStorage.setItem("token", t);
      const clean = location.pathname; // remove query params
      window.history.replaceState({}, document.title, clean);
    }
  }, [location]);

  // 2) fetch user profile for name
  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/users/me");
        setMe(data);
        const name = data?.name || data?.email || "";
        const ii = name
          .split(" ")
          .filter(Boolean)
          .slice(0, 2)
          .map((s) => s[0]?.toUpperCase())
          .join("");
        setInitials(ii || "U");
      } catch (_) {
        // handled by interceptor (redirects to login if unauthorized)
      }
    })();
  }, []);

  const logout = () => {
    localStorage.removeItem("token");
    navigate("/");
  };

  return (
    <div className="app-shell">
      <header className="app-nav">
        <div className="nav-left" onClick={() => navigate("/app/portfolio")}>
          <div className="logo-mark">L</div>
          <div className="brand">StonkView</div>
        </div>

        <nav className="nav-tabs">
          <NavLink
            to="/app/portfolio"
            className={({ isActive }) => "tab" + (isActive ? " active" : "")}
          >
            Portfolio
          </NavLink>
          <NavLink
            to="/app/analysis"
            className={({ isActive }) => "tab" + (isActive ? " active" : "")}
          >
            Analysis
          </NavLink>
          <NavLink
            to="/app/screener"
            className={({ isActive }) => "tab" + (isActive ? " active" : "")}
          >
            Screener / Suggestions
          </NavLink>
          <NavLink to="/app/learn" className={({ isActive }) => "tab" + (isActive ? " active" : "")}>
           Learn
          </NavLink>
        </nav>

        <div className="nav-right">
          {/* 🌙 Light/Dark mode toggle button */}
          <button onClick={toggleTheme} className="btn-link">
            {theme === "dark" ? "☀️ Light" : "🌙 Dark"}
          </button>

          <span className="me-name">{me?.name || "Loading..."}</span>
          <div className="avatar">{initials}</div>
          <button className="btn-link" onClick={logout}>
            Logout
          </button>
        </div>
      </header>

      <main className="app-main">
        <Outlet />
      </main>
      <ChatWidget defaultOpen={false} />
    </div>
  );
};

export default AppLayout;
