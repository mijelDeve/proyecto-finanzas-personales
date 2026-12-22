import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/** AES-256-GCM con una clave derivada de CLAVE_TOKENS. Formato: iv.tag.datos (base64url). */
function clave(): Buffer {
  const secreto = process.env.CLAVE_TOKENS;
  if (!secreto || secreto.length < 16) throw new Error("Falta CLAVE_TOKENS (mínimo 16 caracteres) para guardar el acceso a Gmail.");
  return createHash("sha256").update(secreto).digest();
}

export function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const cifrador = createCipheriv("aes-256-gcm", clave(), iv);
  const datos = Buffer.concat([cifrador.update(texto, "utf8"), cifrador.final()]);
  return [iv, cifrador.getAuthTag(), datos].map((b) => b.toString("base64url")).join(".");
}

export function descifrar(paquete: string): string {
  const [iv, tag, datos] = paquete.split(".").map((p) => Buffer.from(p, "base64url"));
  const descifrador = createDecipheriv("aes-256-gcm", clave(), iv);
  descifrador.setAuthTag(tag);
  return Buffer.concat([descifrador.update(datos), descifrador.final()]).toString("utf8");
}
