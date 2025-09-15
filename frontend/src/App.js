import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ProtectedRoute from "./components/ProtectedRoute";
import AppLayout from "./components/AppLayout";
// import Portfolio from "./pages/Portfolio";
// import PortfolioDetail from "./pages/PortfolioDetail"; 
import Analysis from "./pages/Analysis";
import Screener from "./pages/Screener";
import Learn from "./pages/Learn"; 
import "./styles/app.css";
import Home from "./pages/Home";
import Header from "./pages/Header";
import Forgot from "./pages/Forgot";
import { lazy, Suspense } from "react";
import Shimmer from "./pages/Shimmer";

const PortfolioDetailLazy = lazy(() => import("./pages/PortfolioDetail"));
const PortfolioLazy = lazy(() => import("./pages/Portfolio"));
const AppWrapper = ({ children }) => {
  const location = useLocation();
  const showHeader = location.pathname === "/login" || location.pathname === "/register";
  
return (
    <>
      {showHeader && <Header />}
      {children}
    </>
  );
};

function App() {
  return (
    <ThemeProvider>
      <Router>
        <AppWrapper>
        <Routes>
          {/* public */}
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/home" element={<Home />} />
          <Route path="/forgot" element={<Forgot />} /> 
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
            {/* <Route path="portfolio" element={<Portfolio />} /> */}
            <Route path="portfolio" element={<Suspense fallback={Shimmer}><PortfolioLazy /></Suspense>} />
            <Route path="portfolio/:id" element={<Suspense fallback={Shimmer}><PortfolioDetailLazy /></Suspense>} />
            {/* <Route  */}
            <Route path="analysis" element={<Analysis />} />
            <Route path="screener" element={<Screener />} />
            <Route path="Learn" element={<Learn />} /> 

          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </AppWrapper>
      </Router>
    </ThemeProvider>
  );
}

export default App;