import dotenv from 'dotenv';

dotenv.config();

// Aceita uma ou várias origens separadas por vírgula.
// '*' libera todas (útil para testar, não recomendado em produção).
const corsOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

export const env = {
  port: parseInt(process.env.PORT || '3001', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigins,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET || 'damas-secret-change-me',
  databaseUrl: process.env.DATABASE_URL || 'file:./dev.db',
};

/**
 * Verifica se uma origem é permitida.
 * Requisições sem Origin (health checks, curl) sempre passam.
 */
export function isOriginAllowed(origin: string | undefined): boolean {
  if (!origin) return true;
  if (corsOrigins.includes('*')) return true;
  return corsOrigins.includes(origin);
}
