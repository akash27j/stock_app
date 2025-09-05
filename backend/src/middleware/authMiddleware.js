const jwt = require("jsonwebtoken");

module.exports = (req, res, next) => {
  const auth = req.headers["authorization"];
  if (!auth) return res.status(401).json({ error: "Authorization header missing" });

  const token = auth.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Token missing" });

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: "Invalid or expired token" });
    req.user = user;
    next();
  });
};
