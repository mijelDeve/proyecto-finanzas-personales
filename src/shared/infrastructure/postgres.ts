import "server-only";
import pg from "pg";

// DATE → "AAAA-MM-DD" (sin convertir a Date en la zona del servidor); NUMERIC → number.
pg.types.setTypeParser(1082, (valor: string) => valor);
pg.types.setTypeParser(1700, (valor: string) => Number(valor));

const globalParaPool = globalThis as unknown as { __poolFinanzas?: pg.Pool };

export function obtenerPool(): pg.Pool {
  if (!globalParaPool.__poolFinanzas) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("Falta la variable DATABASE_URL.");
    globalParaPool.__poolFinanzas = new pg.Pool({ connectionString, max: 10 });
  }
  return globalParaPool.__poolFinanzas;
}

export async function enTransaccion<T>(trabajo: (cliente: pg.PoolClient) => Promise<T>): Promise<T> {
  const cliente = await obtenerPool().connect();
  try {
    await cliente.query("BEGIN");
    const resultado = await trabajo(cliente);
    await cliente.query("COMMIT");
    return resultado;
  } catch (error) {
    await cliente.query("ROLLBACK");
    throw error;
  } finally {
    cliente.release();
  }
}
