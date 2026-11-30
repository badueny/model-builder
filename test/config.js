
const mysql = require('mysql2/promise');

const db_main = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'test_model_builder',
  waitForConnections: true,
  connectionLimit: 5
});

const db_report = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'test_report',
  waitForConnections: true,
  connectionLimit: 5
});

module.exports = { db_main, db_report };
