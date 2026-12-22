import "server-only";
import type { CorreoDelBanco } from "../../domain/correo";
import type { BuzonDeCorreo } from "../../domain/puertos";
import { htmlATexto } from "./html-a-texto";

const API = "https://gmail.googleapis.com/gmail/v1/users/me";
const TIEMPO_LIMITE = 20_000;

interface Parte {
  mimeType?: string;
  body?: { data?: string };
  parts?: Parte[];
  headers?: Array<{ name: string; value: string }>;
}
interface Mensaje {
  id: string;
  internalDate: string;
  payload: Parte;
}

function decodificar(datos?: string): string {
  return datos ? Buffer.from(datos, "base64url").toString("utf8") : "";
}

/** Prefiere el texto plano; si el correo solo trae HTML, lo convierte. */
export function textoDelMensaje(parte: Parte): string {
  const planos: string[] = [];
  const htmls: string[] = [];
  const recorrer = (p: Parte) => {
    if (p.mimeType === "text/plain") planos.push(decodificar(p.body?.data));
    else if (p.mimeType === "text/html") htmls.push(decodificar(p.body?.data));
    p.parts?.forEach(recorrer);
  };
  recorrer(parte);
  const plano = planos.join("\n").trim();
  return plano.length > 40 ? plano : htmlATexto(htmls.join("\n"));
}

/** Adaptador de Gmail (solo lectura) para el puerto BuzonDeCorreo. */
export class BuzonGmail implements BuzonDeCorreo {
  constructor(private readonly obtenerAcceso: () => Promise<string>) {}

  private async pedir<T>(ruta: string, acceso: string): Promise<T> {
    const respuesta = await fetch(`${API}${ruta}`, {
      headers: { Authorization: `Bearer ${acceso}` },
      signal: AbortSignal.timeout(TIEMPO_LIMITE),
    });
    if (!respuesta.ok) throw new Error(`Gmail respondió ${respuesta.status} en ${ruta.split("?")[0]}.`);
    return (await respuesta.json()) as T;
  }

  async buscar(remitente: string, desde: Date, maximo: number): Promise<CorreoDelBanco[]> {
    const acceso = await this.obtenerAcceso();
    const consulta = `from:${remitente} after:${Math.floor(desde.getTime() / 1000)}`;
    const ids: string[] = [];
    let pagina: string | undefined;
    do {
      const params = new URLSearchParams({ q: consulta, maxResults: String(Math.min(100, maximo)), includeSpamTrash: "false" });
      if (pagina) params.set("pageToken", pagina);
      const lista = await this.pedir<{ messages?: Array<{ id: string }>; nextPageToken?: string }>(`/messages?${params}`, acceso);
      ids.push(...(lista.messages ?? []).map((m) => m.id));
      pagina = lista.nextPageToken;
    } while (pagina && ids.length < maximo);

    const correos: CorreoDelBanco[] = [];
    // De 5 en 5 para no saturar la API.
    for (let i = 0; i < Math.min(ids.length, maximo); i += 5) {
      const lote = await Promise.all(
        ids.slice(i, i + 5).map((id) => this.pedir<Mensaje>(`/messages/${id}?format=full`, acceso)),
      );
      for (const m of lote) {
        const asunto = m.payload.headers?.find((h) => h.name.toLowerCase() === "subject")?.value ?? "";
        correos.push({ id: m.id, recibidoEn: new Date(Number(m.internalDate)), asunto, texto: textoDelMensaje(m.payload) });
      }
    }
    return correos.sort((a, b) => a.recibidoEn.getTime() - b.recibidoEn.getTime());
  }
}
