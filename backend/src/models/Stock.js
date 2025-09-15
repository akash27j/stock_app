const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");
const Portfolio = require("./Portfolio");

const Stock = sequelize.define("Stock", {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  portfolioId: { type: DataTypes.INTEGER, allowNull: false },
  stockSymbol: { type: DataTypes.STRING(20), allowNull: false },
  companyName: { type: DataTypes.STRING(150), allowNull: false },
  exchange: { type: DataTypes.STRING(10), allowNull: false },
  quantity: { type: DataTypes.BIGINT, allowNull: false },
  avgPrice: { type: DataTypes.DECIMAL(12,2), allowNull: false },
  currentPrice: { type: DataTypes.DECIMAL(12,2), allowNull: false },
  prevClose: { type: DataTypes.DECIMAL(12,2), allowNull: false },
}, { timestamps: true });

// Associations
Portfolio.hasMany(Stock, { foreignKey: "portfolioId" });
Stock.belongsTo(Portfolio, { foreignKey: "portfolioId" });

module.exports = Stock;
