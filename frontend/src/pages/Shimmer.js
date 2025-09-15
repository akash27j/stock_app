import React from "react";
import "../styles/shimmer.css" // Import shimmer styles
const Shimmer = () => {
  return (
    <div className="shimmer-wrapper">
      <div className="shimmer-row">
        <div className="shimmer-card big half"></div>
        <div className="shimmer-card big half"></div>
      </div>
      <div className="shimmer-card big"></div>
      <div className="shimmer-card"></div>
      {/* <div className="shimmer-card circle"></div> */}
    </div>
  );
};

export default Shimmer;
