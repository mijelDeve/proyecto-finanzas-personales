// Aplica las migraciones SQL pendientes (carpeta /migrations) en orden.
// Se ejecuta al arrancar el contenedor, antes del servidor de Next.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const carpeta = process.env.MIGRATIONS_DIR ?? path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "migrations");
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("[migrate] Falta DATABASE_URL");
  process.exit(1);
}

async function conectar(intentos = 30) {
  for (let i = 1; ; i++) {
    const cliente = new pg.Client({ connectionString: url });
    try {
      await cliente.connect();
      return cliente;
    } catch (error) {
      await cliente.end().catch(() => {});
      if (i >= intentos) throw error;
      console.log(`[migrate] Postgres aún no responde (${i}/${intentos}), reintento en 2 s…`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

const cliente = await conectar();
try {
  await cliente.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    nombre text PRIMARY KEY, aplicada_en timestamptz NOT NULL DEFAULT now())`);
  const { rows } = await cliente.query("SELECT nombre FROM schema_migrations");
  const aplicadas = new Set(rows.map((r) => r.nombre));
  const archivos = (await readdir(carpeta)).filter((a) => a.endsWith(".sql")).sort();

  for (const archivo of archivos) {
    if (aplicadas.has(archivo)) continue;
    const sql = await readFile(path.join(carpeta, archivo), "utf8");
    console.log(`[migrate] Aplicando ${archivo}`);
    await cliente.query("BEGIN");
    try {
      await cliente.query(sql);
      await cliente.query("INSERT INTO schema_migrations (nombre) VALUES ($1)", [archivo]);
      await cliente.query("COMMIT");
    } catch (error) {
      await cliente.query("ROLLBACK");
      throw error;
    }
  }
  console.log("[migrate] Base de datos al día.");
} catch (error) {
  console.error("[migrate] Error:", error);
  process.exitCode = 1;
} finally {
  await cliente.end();
}
