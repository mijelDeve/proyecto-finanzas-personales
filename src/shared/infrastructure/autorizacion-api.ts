import "server-only";
import { timingSafeEqual } from "node:crypto";

/** Devuelve una respuesta de error si el token Bearer no coincide con API_TOKEN. */
export function verificarToken(peticion: Request): Response | null {
  const esperado = process.env.API_TOKEN;
  if (!esperado) return Response.json({ error: "La API está desactivada: falta API_TOKEN." }, { status: 503 });
  const recibido = peticion.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(recibido);
  const b = Buffer.from(esperado);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return Response.json({ error: "No autorizado" }, { status: 401 });
  }
  return null;
}
