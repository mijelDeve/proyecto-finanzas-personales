import "server-only";
import type { CeldaHoja } from "../../domain/hoja";
import type { LectorDeHoja } from "../../domain/puertos";

/** Adaptador de Google Sheets (solo lectura) para el puerto LectorDeHoja. */
export class LectorHojaGoogle implements LectorDeHoja {
  constructor(
    private readonly hojaId: string,
    private readonly pestana: string,
    private readonly obtenerAcceso: () => Promise<string>,
  ) {}

  async leerFilas(): Promise<CeldaHoja[][]> {
    const rango = encodeURIComponent(`${this.pestana}!A:H`);
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(this.hojaId)}/values/${rango}?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`;
    const respuesta = await fetch(url, {
      headers: { Authorization: `Bearer ${await this.obtenerAcceso()}` },
      signal: AbortSignal.timeout(20_000),
    });
    if (respuesta.status === 403 || respuesta.status === 404) {
      throw new Error("La cuenta de servicio no puede abrir la hoja: compártela con ella como Lector.");
    }
    if (!respuesta.ok) throw new Error(`Google Sheets respondió ${respuesta.status}.`);
    const datos = (await respuesta.json()) as { values?: CeldaHoja[][] };
    if (!datos.values?.length) throw new Error(`La pestaña "${this.pestana}" está vacía o no existe.`);
    return datos.values;
  }
}
