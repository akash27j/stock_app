const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");
const Portfolio = require("./Portfolio");

const PortfolioTransaction = sequelize.define("PortfolioTransaction", {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  portfolioId: { type: DataTypes.INTEGER, allowNull: false },
  stockSymbol: { type: DataTypes.STRING(20), allowNull: false },
  isBuy: { type: DataTypes.BOOLEAN, allowNull: false },
  quantity: { type: DataTypes.BIGINT, allowNull: false },
  price: { type: DataTypes.DECIMAL(12,2), allowNull: false },
  charges: { type: DataTypes.DECIMAL(12,2), defaultValue: 0 },
  txnDate: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, { timestamps: true });

Portfolio.hasMany(PortfolioTransaction, { foreignKey: "portfolioId" });
PortfolioTransaction.belongsTo(Portfolio, { foreignKey: "portfolioId" });

module.exports = PortfolioTransaction;
