import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import "../styles/forgot.css"; // optional extra styling if needed
import "../styles/loading.css"; // loader styles used in Register.js

const Forgot = () => {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const navigate = useNavigate();

  const editInput = () => {
    setOtpSent(false);
    setOtpVerified(false);
    setOtpLoading(false);
    setOtp("");
  };

  const sendOtp = async () => {
    if (otpSent || otpLoading) {
      editInput();
      return;
    }
    if (!email) {
      alert("Enter email first");
      return;
    }
    setOtpLoading(true);
    try {
      await api.post("/auth/send-otp", { email });
      setOtpSent(true);
      // OTP sent successfully, no alert needed here
    } catch (err) {
      alert(err.response?.data?.error || "Failed to send OTP");
    }
    setOtpLoading(false);
  };

  const verifyOtp = async () => {
    if (!otp) {
      alert("Please enter OTP");
      return;
    }
    try {
      const res = await api.post("/auth/verify-otp", { email, otp });
      if (res.data.success) {
        setOtpVerified(true);
        // OTP verified successfully, feedback below
      } else {
        alert("Invalid OTP");
      }
    } catch (err) {
      alert(err.response?.data?.error || "OTP verification failed");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!otpVerified) {
      alert("Please verify OTP first");
      return;
    }
    if (newPassword !== confirmPassword) {
      alert("Passwords do not match");
      return;
    }
    try {
      await api.post("/auth/reset-password", { email, password: newPassword });
      alert("Password reset successful! Please log in.");
      navigate("/login");
    } catch (err) {
      alert(err.response?.data?.error || "Password reset failed");
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h2>Forgot Password</h2>
        <form onSubmit={handleSubmit}>
          <input
            type="email"
            name="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={otpSent}
            required
          />
          <button
            type="button"
            className="btn-otp"
            onClick={sendOtp}
            disabled={otpLoading || otpSent}
          >
            {!otpSent ? "Send OTP" : "Edit"}
          </button>

          <div>
            {otpLoading && (
              <div className="loading_style">
                <p>Sending OTP . . .</p>
                <div className="loader"></div>
              </div>
            )}
            {otpSent && !otpVerified && !otpLoading && (
              <p style={{ color: "#fff" }}>OTP sent! Please check your email.</p>
            )}
            {otpVerified && (
              <p style={{ color: "green" }}>OTP verified! ✅ Now set your new password.</p>
            )}
          </div>

          {(otpSent && !otpVerified) && (
            <div className="otp-box">
              <input
                type="text"
                placeholder="Enter OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
              />
              <button type="button" onClick={verifyOtp} className="btn-verify">
                Verify OTP
              </button>
            </div>
          )}

          {otpVerified && (
            <>
              <input
                type="password"
                name="password"
                placeholder="New Password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <input
                type="password"
                name="confirmPassword"
                placeholder="Confirm New Password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </>
          )}

          <button
            type="submit"
            className="btn-primary"
            disabled={!otpVerified}
          >
            Reset Password
          </button>
        </form>
      </div>
    </div>
  );
};

export default Forgot;
