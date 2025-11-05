const mysql = require('mysql2/promise');
require('dotenv').config();

// MySQL connection configuration
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'amazon_optimizer',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

// Create connection pool
const pool = mysql.createPool(dbConfig);

// Database helper functions
const dbRun = async (sql, params = []) => {
  const connection = await pool.getConnection();
  try {
    const [result] = await connection.execute(sql, params);
    return { 
      insertId: result.insertId || null, 
      affectedRows: result.affectedRows || 0,
      // For compatibility with existing code that uses lastID
      lastID: result.insertId || null,
      changes: result.affectedRows || 0
    };
  } finally {
    connection.release();
  }
};

const dbGet = async (sql, params = []) => {
  const connection = await pool.getConnection();
  try {
    const [rows] = await connection.execute(sql, params);
    return rows[0] || null;
  } finally {
    connection.release();
  }
};

const dbAll = async (sql, params = []) => {
  const connection = await pool.getConnection();
  try {
    const [rows] = await connection.execute(sql, params);
    return rows;
  } finally {
    connection.release();
  }
};

const dbExec = async (sql) => {
  const connection = await pool.getConnection();
  try {
    await connection.execute(sql);
  } finally {
    connection.release();
  }
};

async function initializeDatabase() {
  try {
    // Create database if it doesn't exist
    const tempConnection = await mysql.createConnection({
      host: dbConfig.host,
      user: dbConfig.user,
      password: dbConfig.password
    });
    
    await tempConnection.execute(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\``);
    await tempConnection.end();
    
    // Now create tables
    await dbExec(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    await dbExec(`
      CREATE TABLE IF NOT EXISTS products (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        asin VARCHAR(10) NOT NULL,
        title TEXT,
        price VARCHAR(255),
        image_url TEXT,
        brand VARCHAR(255),
        color VARCHAR(255),
        material VARCHAR(255),
        dimensions VARCHAR(255),
        size VARCHAR(255),
        back_style VARCHAR(255),
        special_feature VARCHAR(255),
        care_instructions TEXT,
        item_weight VARCHAR(255),
        frame_material VARCHAR(255),
        max_weight VARCHAR(255),
        style VARCHAR(255),
        description TEXT,
        features TEXT,
        optimized_title TEXT,
        optimized_bullets TEXT,
        optimized_description TEXT,
        keywords TEXT,
        optimized_at DATETIME,
        model_used VARCHAR(255),
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        UNIQUE KEY unique_user_asin (user_id, asin)
      )
    `);
    
    // Try to add columns if they don't exist (MySQL doesn't support IF NOT EXISTS for ALTER TABLE)
    try {
      await dbRun('ALTER TABLE products ADD COLUMN optimized_title TEXT');
    } catch (e) {
      // Column already exists, ignore
    }
    try {
      await dbRun('ALTER TABLE products ADD COLUMN optimized_bullets TEXT');
    } catch (e) {}
    try {
      await dbRun('ALTER TABLE products ADD COLUMN optimized_description TEXT');
    } catch (e) {}
    try {
      await dbRun('ALTER TABLE products ADD COLUMN keywords TEXT');
    } catch (e) {}
    try {
      await dbRun('ALTER TABLE products ADD COLUMN optimized_at DATETIME');
    } catch (e) {}
    try {
      await dbRun('ALTER TABLE products ADD COLUMN model_used VARCHAR(255)');
    } catch (e) {}
    
    await dbExec(`
      CREATE TABLE IF NOT EXISTS product_versions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        product_id INT NOT NULL,
        version_type VARCHAR(50) NOT NULL,
        title TEXT,
        bullets TEXT,
        description TEXT,
        keywords TEXT,
        model_used VARCHAR(255),
        custom_guidelines TEXT,
        description_text TEXT,
        is_initial TINYINT DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
      )
    `);
    
    try {
      await dbRun('ALTER TABLE product_versions ADD COLUMN description_text TEXT');
    } catch (e) {}
    try {
      await dbRun('ALTER TABLE product_versions ADD COLUMN is_initial TINYINT DEFAULT 0');
    } catch (e) {}
    
    console.log('Database initialized successfully');
    console.log(`Database: ${dbConfig.database} on ${dbConfig.host}`);
  } catch (error) {
    console.error('Database initialization error:', error);
    throw error;
  }
}

// Export pool for direct access if needed, and helper functions
module.exports = { 
  pool,
  dbRun, 
  dbGet, 
  dbAll, 
  dbExec, 
  initializeDatabase 
};
