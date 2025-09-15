import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "../styles/home.css";
import "aos/dist/aos.css"; // Import AOS styles
import AOS from "aos";
import profile from "../images/profile.jpeg";
import userType from "../images/user_type.png";
import csvUpload from "../images/csvUpload.jpeg";
import viewPL from "../images/pl.jpeg";
import sellHoldings from "../images/sell.jpeg";
import newsVideos from "../images/learn.png";
import portfolioPie from "../images/portfolio_pie.png";
import investmentGrowth from "../images/investment_growth.png";
import topPerformers from "../images/top.jpeg";
// import sectorSplit from "../images/user_type.png";

const features = [
  {
    title: "Create Up to 3 Portfolios",
    description:
      "Manage your investments easily by configuring portfolios based on your user level—Standard, Gold, or Diamond.",
    image: userType,
  },
  {
    title: "Add Stocks Manually or via CSV",
    description:
      "Add and manage your stock holdings quickly, either one-by-one or by uploading your CSV files.",
    image: csvUpload,
  },
  {
    title: "View Totals & P&L",
    description:
      "Track your investments in real-time and view portfolio totals along with profit and loss calculations.",
    image: viewPL,
  },
  {
    title: "Sell or Delete Holdings",
    description:
      "Easily manage your investments by selling or deleting holdings when needed.",
    image: sellHoldings,
  },
  {
    title: "Get Stock News & Videos",
    description:
      "Stay updated with the latest news and videos related to your stocks to make informed decisions.",
    image: newsVideos,
  },
  {
    title: "Individual Portfolio Allocation",
    description:
      "See how your stocks are distributed within each portfolio through detailed pie charts.",
    image: portfolioPie,
  },
  {
    title: "Investment Growth Over Time",
    description:
      "Track deposits and withdrawals, and visualize how your investments are growing over time.",
    image: investmentGrowth,
  },
  {
    title: "Top Performing & Underperforming Stocks",
    description:
      "Get insights on which stocks are driving your portfolio's performance and which ones need attention.",
    image: topPerformers,
  },
//   {
//     title: "Sector-wise Split",
//     description:
//       "Understand how your investments are spread across different sectors to better manage risk and diversification.",
//     image: sectorSplit,
//   }
];

const Home = () => {
  const navigate = useNavigate();

  useEffect(() => {
    AOS.init({
      duration: 1000,
      once: false, // animation triggers only once
      mirror:true
    });
  }, []);

  return (
    <div className="home-container">
      <header className="home-header">
        <div className="logo" onClick={() => navigate("/home")}>Stocks Manager</div>
        <nav>
          <button onClick={() => navigate("/login")} className="btn-link home-login">Login</button>
          <button onClick={() => navigate("/register")} className="btn-primary">Register</button>
        </nav>
      </header>

      <section className="hero-section">
        <div className="hero-text" data-aos="fade-right">
          <h1>Manage Your Stocks With Confidence</h1>
          <p>Create, track, and optimize your stock portfolios with ease using our powerful and intuitive platform.</p>
          <button onClick={() => navigate("/login")} className="btn-primary get-btn-primary">Get Started Now</button>
        </div>
        <div className="hero-image" data-aos="fade-left">
          <img src={profile} alt="Hero Illustration" className="home-img profile"/>
        </div>
      </section>

      {features.map((feature, index) => (
        <section key={index} className={`feature-section ${index % 2 === 0 ? "normal" : "reverse"}`}>
          <div className="feature-text" data-aos={index % 2 === 0 ? "fade-right" : "fade-left"}>
            <h2>{feature.title}</h2>
            <p>{feature.description}</p>
          </div>
          <div className="feature-image" data-aos={index % 2 === 0 ? "fade-left" : "fade-right"}>
            <img src={feature.image} alt={feature.title} />
          </div>
        </section>
      ))}

      <footer className="home-footer">
        <p>&copy; 2025 Stocks Manager. All rights reserved.</p>
      </footer>
    </div>
  );
};

export default Home;
