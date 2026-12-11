import mysql from 'mysql2/promise';

const globalForDb = globalThis;

export function database() {
  if (!process.env.DATABASE_URL) throw new Error('A base de dados não está configurada.');
  if (!globalForDb.flySmartDb) {
    globalForDb.flySmartDb = mysql.createPool({
      uri: process.env.DATABASE_URL,
      connectionLimit: 5,
      enableKeepAlive: true,
      timezone: 'Z',
    });
  }
  return globalForDb.flySmartDb;
}
