const Sequelize = require('sequelize');
require('dotenv').config();

module.exports = new Sequelize(
  process.env.DB_NAME || 'groupChat',
  process.env.DB_USER || 'root',
  process.env.DB_PASSWORD ?? '',
  {
    dialect: 'mysql',
    host: process.env.DB_HOST || 'localhost',
    port: 3306,
    logging: false,
  }
);
