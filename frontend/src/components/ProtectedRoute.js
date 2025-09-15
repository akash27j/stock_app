import React from "react";
import { Navigate, useLocation } from "react-router-dom";

const ProtectedRoute = ({ children }) => {
  const location = useLocation(); // ✅ always at top

  // 1) if token already present -> allow
  const token = localStorage.getItem("token");
  if (token) return children;

  // 2) if not present, check URL for token (useful for OAuth redirects)
  const params = new URLSearchParams(location.search);
  const t = params.get("token");

  if (t) {
    try {
      // save token
      localStorage.setItem("token", t);

      // remove token from URL while keeping path (clean url)
      const cleanPath = location.pathname; // keeps same path but strips query
      window.history.replaceState({}, document.title, cleanPath);

      // Now that token is stored, allow access to the protected route
      return children;
    } catch (err) {
      console.error("Failed to set token from URL", err);
      // Main line
      return <Navigate to="/" replace />;
    }
  }

  // 3) no token anywhere -> redirect to login
     // Main line
      return <Navigate to="/" replace />;
};

export default ProtectedRoute;