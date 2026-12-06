import mysql from 'mysql2/promise';

export const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'tidal',
  password: process.env.DB_PASSWORD || 'tidal_pass',
  database: process.env.DB_NAME || 'tidal',
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4_unicode_ci',
});

export async function waitDb(retries = 40) {
  for (let i = 0; i < retries; i++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch {
      await new Promise(r => setTimeout(r, 1500));
    }
  }
  throw new Error('database unreachable');
}