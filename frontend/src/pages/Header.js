import React from "react";
import { useNavigate } from "react-router-dom";
import "../styles/header.css";

const Header = () => {
  const navigate = useNavigate();

  return (
    <header className="global-header">
      <div className="logo" onClick={() => navigate("/home")}>
        {/* Replace with your logo image if needed */}
        📈 Stocks Manager
      </div>
    </header>
  );
};

export default Header;
