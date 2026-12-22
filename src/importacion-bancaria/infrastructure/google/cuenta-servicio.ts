import "server-only";
import { createSign } from "node:crypto";

interface Credenciales {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

const TIEMPO_LIMITE = 15_000;

/** Lee la clave JSON de la cuenta de servicio desde HOJA_CREDENCIALES_B64 (el archivo en base64). */
export function credencialesDeEntorno(): Credenciales | null {
  const b64 = process.env.HOJA_CREDENCIALES_B64?.trim();
  if (!b64) return null;
  try {
    const c = JSON.parse(Buffer.from(b64, "base64").toString("utf8")) as Credenciales;
    return c.client_email && c.private_key ? c : null;
  } catch {
    return null;
  }
}

/** Token de acceso de Google para una cuenta de servicio (JWT firmado con su clave). Se reutiliza ~50 min. */
export class AccesoCuentaDeServicio {
  private enCache: { token: string; vence: number } | null = null;

  constructor(private readonly credenciales: Credenciales, private readonly alcance: string) {}

  get email(): string {
    return this.credenciales.client_email;
  }

  obtener = async (): Promise<string> => {
    if (this.enCache && this.enCache.vence > Date.now()) return this.enCache.token;
    const uri = this.credenciales.token_uri ?? "https://oauth2.googleapis.com/token";
    const ahora = Math.floor(Date.now() / 1000);
    const parte = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const sinFirma = `${parte({ alg: "RS256", typ: "JWT" })}.${parte({
      iss: this.credenciales.client_email, scope: this.alcance, aud: uri, iat: ahora, exp: ahora + 3600,
    })}`;
    const firma = createSign("RSA-SHA256").update(sinFirma).sign(this.credenciales.private_key, "base64url");
    const respuesta = await fetch(uri, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${sinFirma}.${firma}` }),
      signal: AbortSignal.timeout(TIEMPO_LIMITE),
    });
    const datos = (await respuesta.json().catch(() => ({}))) as { access_token?: string; error_description?: string; error?: string };
    if (!respuesta.ok || !datos.access_token) {
      throw new Error(`Google rechazó la cuenta de servicio: ${datos.error_description ?? datos.error ?? respuesta.status}.`);
    }
    this.enCache = { token: datos.access_token, vence: Date.now() + 50 * 60_000 };
    return datos.access_token;
  };
}
