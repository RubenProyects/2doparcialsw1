import 'dotenv/config';
import pkg from 'pg';
const { Pool } = pkg;

const requireEnv = (name, value) => {
  if (!value) throw new Error(`${name} no está configurado en variables de entorno`);
  return value;
};

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost', 
  database: process.env.DB_DATABASE || 'pizarra',
  password: requireEnv('DB_PASSWORD', process.env.DB_PASSWORD),
  port: parseInt(process.env.DB_PORT) || 5432
});

export default pool;

