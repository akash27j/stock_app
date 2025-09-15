const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");
const User = require("./User");
const Portfolio = require("./Portfolio");

const Earning = sequelize.define("Earning", {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  userId: { type: DataTypes.INTEGER, allowNull: false },
  portfolioId: { type: DataTypes.INTEGER, allowNull: false },
  stockSymbol: { type: DataTypes.STRING(20), allowNull: false },
  quantity: { type: DataTypes.BIGINT, allowNull: false },
  profitLoss: { type: DataTypes.DECIMAL(15,2), allowNull: false },
  txnDate: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, { timestamps: true });

// Associations
User.hasMany(Earning, { foreignKey: "userId" });
Portfolio.hasMany(Earning, { foreignKey: "portfolioId" });
Earning.belongsTo(User, { foreignKey: "userId" });
Earning.belongsTo(Portfolio, { foreignKey: "portfolioId" });

module.exports = Earning;
