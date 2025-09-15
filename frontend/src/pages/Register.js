import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import "../styles/loading.css"
import Header from "./Header";
const Register = () => {
  const [form, setForm] = useState({
    fullName: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [otp, setOtp] = useState("");
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading,setOtpLoading] = useState(false);
  const [isEmailPresent,setIsEmailPresent] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const editInput =()=>{
    setOtpSent(false);
    setOtpVerified(false);
    setOtpLoading(false);
    setOtp("");
}
  const sendOtp = async () => {
    if(otpSent || otpLoading){
      editInput();
      return;
    }
    setOtpLoading(false);
    setOtpSent(false);
    setOtpVerified(false);
    setOtp("");
    if (!form.email) {
      alert("Enter email first");
      return;
    }
    setOtpLoading(true);
    try {
      const emailExist = await api.post("/auth/send-otp", { email: form.email });
      setOtpSent(true);
      // alert("OTP sent to email");
    } catch (err) {
      // alert("Failed to send OTP");
    }
    setOtpLoading(false);
  };

  const verifyOtp = async () => {
    try {
      const res = await api.post("/auth/verify-otp", { email: form.email, otp });
      if (res.data.success) {
        setOtpVerified(true);
        // alert("OTP verified!");
      } else {
        alert("Invalid OTP");
      }
    } catch (err) {
      alert("OTP verification failed");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!otpVerified) {
      alert("Please verify OTP first");
      return;
    }

    if (form.password !== form.confirmPassword) {
      alert("Passwords do not match");
      return;
    }

    try {
      await api.post("/auth/register", {
        username: form.fullName,
        email: form.email,
        password: form.password,
      });
      alert("Registration successful, please log in.");
      navigate("/");
    } catch (err) {
      alert(err.response?.data?.error || "Registration failed");
    }
  };

  return (
    <>
    {/* <Header/>  */}
    <div className="auth-container">
      <div className="auth-card">
        <h2>Create Account</h2>
        <form onSubmit={handleSubmit}>
          <input
            type="text"
            name="fullName"
            placeholder="Full Name"
            value={form.fullName}
            onChange={handleChange}
            disabled={otpSent || otpVerified || otpLoading}
            required
          />
          <input
            type="tel"
            name="phone"
            placeholder="Phone Number"
            value={form.phone}
            onChange={handleChange}
            disabled={otpSent || otpVerified || otpLoading}
            required
          />
          <div className="otp-row">
  <input
    type="email"
    name="email"
    placeholder="Email ID"
    value={form.email}
    onChange={handleChange}
    disabled={otpSent || otpVerified || otpLoading}
    required
  />
  <button type="button" onClick={sendOtp} className="btn-otp">
    {!otpSent?"Send OTP":"Edit"}
  </button>
</div>
<div>
  {otpLoading && 
  <div className="loading_style">
    <p>Sending OTP . . .</p>
    <div className="loader"></div>
  </div>
  }
  {otpSent && !otpVerified && <p>OTP sent! Please check your email.</p>}
  {otpVerified && <p style={{ color: 'green' }}>OTP verified! ✅</p>}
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
      Verify
    </button>
  </div>
)}


          <input
            type="password"
            name="password"
            placeholder="Password"
            value={form.password}
            onChange={handleChange}
            required
          />
          <input
            type="password"
            name="confirmPassword"
            placeholder="Confirm Password"
            value={form.confirmPassword}
            onChange={handleChange}
            required
          />
          <button type="submit" className="btn-primary" disabled={!otpVerified}>
            Submit
          </button>
        </form>
        <p>
          Already have an account? <Link to="/login">Log In</Link>
        </p>
      </div>
    </div>
    </>
  );
};

export default Register;
