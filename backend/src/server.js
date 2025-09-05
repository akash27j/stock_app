const express = require("express");
const cors = require("cors");
const passport = require("passport");
require("dotenv").config();
require("./passport");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes"); // ⬅️ new

const app = express();

// const stockRoutes = require("./routes/stockRoutes");
// app.use("/api/stocks", stockRoutes);

app.use(cors());
app.use(express.json());
app.use(passport.initialize());

app.use("/api/auth", authRoutes);
app.use("/api/user", userRoutes); // ⬅️ new

app.get("/", (_, res) => res.send("Backend is running ✅"));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
