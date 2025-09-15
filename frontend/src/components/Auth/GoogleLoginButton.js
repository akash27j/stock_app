import React from "react";

const GoogleLoginButton = () => {
  const handleGoogleLogin = () => {
    window.location.href = "http://localhost:5000/api/auth/google";
  };

  return (
    <button onClick={handleGoogleLogin} style={{ background: "red", color: "white" }}>
      Sign in with Google
    </button>
  );
};

export default GoogleLoginButton;
