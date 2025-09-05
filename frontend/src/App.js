import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ProtectedRoute from "./components/ProtectedRoute";
import AppLayout from "./components/AppLayout";
import Portfolio from "./pages/Portfolio";
import PortfolioDetail from "./pages/PortfolioDetail"; // ⬅️ NEW
import Analysis from "./pages/Analysis";
import Screener from "./pages/Screener";
import "./styles/app.css";

function App() {
  return (
    <ThemeProvider>
      <Router>
        <Routes>
          {/* public */}
          <Route path="/" element={<Login />} />
          <Route path="/register" element={<Register />} />
          {/* protected */}
          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="portfolio" replace />} />
            <Route path="portfolio" element={<Portfolio />} />
            <Route path="portfolio/:id" element={<PortfolioDetail />} /> {/* ⬅️ NEW */}
            <Route path="analysis" element={<Analysis />} />
            <Route path="screener" element={<Screener />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </ThemeProvider>
  );
}

export default App;
