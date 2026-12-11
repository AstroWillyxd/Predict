import { neon } from "@neondatabase/serverless";

export interface Mype {
  id: number;
  nombre: string;
  ruc: string | null;
  rubro: string;
  distrito: string;
  descripcion: string | null;
  created_at: string;
}

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return false;
  if (url.includes("ep-ejemplo") || url.includes("usuario:password")) {
    return false;
  }
  return true;
}

export function getSql() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url || !isDatabaseConfigured()) {
    throw new Error(
      "DATABASE_URL no está configurada. Agrega tu cadena de conexión de Neon en .env.local."
    );
  }
  return neon(url);
}

let tableInitialized = false;

export async function ensureMypesTable() {
  const sql = getSql();
  if (tableInitialized) return sql;

  await sql`
    CREATE TABLE IF NOT EXISTS mypes (
      id SERIAL PRIMARY KEY,
      nombre VARCHAR(150) NOT NULL,
      ruc VARCHAR(20),
      rubro VARCHAR(100) NOT NULL,
      distrito VARCHAR(100) NOT NULL,
      descripcion TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `;

  tableInitialized = true;
  return sql;
}
