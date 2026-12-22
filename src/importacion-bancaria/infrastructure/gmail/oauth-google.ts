import "server-only";
import { createHash, randomBytes } from "node:crypto";

/**
 * OAuth de Google para un cliente de tipo "App de escritorio".
 * Google redirige a 127.0.0.1 (en tu propio navegador): la página no carga, pero la
 * dirección trae el código, y esa dirección se pega en la app. Así funciona aunque el
 * servidor esté en una IP privada.
 */
export const REDIRECCION = "http://127.0.0.1:8765/";
export const ALCANCE = "https://www.googleapis.com/auth/gmail.readonly";
const TIEMPO_LIMITE = 15_000;

export class AccesoRevocado extends Error {
  constructor() {
    super("Google ya no acepta el acceso guardado (se revocó o venció). Vuelve a conectar Gmail.");
    this.name = "AccesoRevocado";
  }
}

export function configuracionOAuth(): { clientId: string; clientSecret: string } | null {
  const clientId = process.env.GMAIL_CLIENT_ID?.trim();
  const clientSecret = process.env.GMAIL_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

function requerirConfiguracion() {
  const c = configuracionOAuth();
  if (!c) throw new Error("Faltan GMAIL_CLIENT_ID y GMAIL_CLIENT_SECRET en el servidor.");
  return c;
}

/** Datos de un intento de conexión (se guardan en una cookie hasta que pegues la dirección). */
export function nuevoIntento(): { estado: string; verificador: string } {
  return { estado: randomBytes(16).toString("base64url"), verificador: randomBytes(48).toString("base64url") };
}

export function urlDeAutorizacion(intento: { estado: string; verificador: string }): string {
  const { clientId } = requerirConfiguracion();
  const desafio = createHash("sha256").update(intento.verificador).digest("base64url");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: REDIRECCION,
    response_type: "code",
    scope: ALCANCE,
    access_type: "offline",
    prompt: "consent",
    state: intento.estado,
    code_challenge: desafio,
    code_challenge_method: "S256",
  }).toString();
  return url.toString();
}

async function pedirToken(parametros: Record<string, string>) {
  const respuesta = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(parametros),
    signal: AbortSignal.timeout(TIEMPO_LIMITE),
  });
  const datos = (await respuesta.json().catch(() => ({}))) as Record<string, string>;
  if (!respuesta.ok) {
    if (datos.error === "invalid_grant") throw new AccesoRevocado();
    throw new Error(`Google respondió ${respuesta.status}: ${datos.error_description ?? datos.error ?? "error desconocido"}`);
  }
  return datos;
}

export async function canjearCodigo(codigo: string, verificador: string): Promise<{ refreshToken: string; accessToken: string }> {
  const { clientId, clientSecret } = requerirConfiguracion();
  const datos = await pedirToken({
    code: codigo, client_id: clientId, client_secret: clientSecret, redirect_uri: REDIRECCION,
    grant_type: "authorization_code", code_verifier: verificador,
  });
  if (!datos.refresh_token) throw new Error("Google no entregó un token de actualización. Quita el acceso de la app en tu cuenta de Google y vuelve a intentar.");
  return { refreshToken: datos.refresh_token, accessToken: datos.access_token };
}

export async function renovarAcceso(refreshToken: string): Promise<string> {
  const { clientId, clientSecret } = requerirConfiguracion();
  const datos = await pedirToken({ refresh_token: refreshToken, client_id: clientId, client_secret: clientSecret, grant_type: "refresh_token" });
  return datos.access_token;
}

export async function correoDeLaCuenta(accessToken: string): Promise<string> {
  const respuesta = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(TIEMPO_LIMITE),
  });
  if (!respuesta.ok) throw new Error(`No se pudo leer la cuenta de Gmail (${respuesta.status}).`);
  return ((await respuesta.json()) as { emailAddress: string }).emailAddress;
}

export async function revocar(token: string): Promise<void> {
  await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`, {
    method: "POST", signal: AbortSignal.timeout(TIEMPO_LIMITE),
  }).catch(() => undefined);
}
