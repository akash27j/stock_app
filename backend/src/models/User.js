const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/db");

const User = sequelize.define("User", {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  username: { type: DataTypes.STRING(100), allowNull: false },
  email: { type: DataTypes.STRING(150), allowNull: false, unique: true },
  mobile: { type: DataTypes.STRING(20), unique: true },
  password_hash: { type: DataTypes.STRING(255) },
  oauth_provider: { type: DataTypes.STRING(50) },
  oauth_id: { type: DataTypes.STRING(255) },
  profile_pic_url: { type: DataTypes.TEXT },
  is_admin: { type: DataTypes.BOOLEAN, defaultValue: false },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
}, { timestamps: true });

module.exports = User;
