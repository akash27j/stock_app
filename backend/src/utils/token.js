const jwt = require("jsonwebtoken");


const generateRefreshToken = (user) => {
  return jwt.sign(
    { id: user.user_id }, // Use user.user_id here
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};



const generateAccessToken = (user) => {
  return jwt.sign(
    { id: user.user_id, email: user.email }, // Use user.user_id
    process.env.JWT_SECRET,
    { expiresIn: "60m" }
  );
};
module.exports = { generateAccessToken, generateRefreshToken };