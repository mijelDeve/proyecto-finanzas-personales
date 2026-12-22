import { filasHojaACsv, type SincronizacionHoja } from "../domain/hoja";
import type { LectorDeHoja, RegistroDeHoja } from "../domain/puertos";
import type { ImportarArchivoCsv } from "./importar-archivo-csv";

export type ResultadoSincronizacionHoja =
  | ({ estado: "listo" } & Omit<SincronizacionHoja, "inicio" | "fin">)
  | { estado: "ocupado" };

/**
 * Trae la pestaña "Movimientos" de la hoja de Google y agrega a la app las filas que falten.
 * - Una fila ya existe si coinciden fecha, hora y monto: nunca se duplica ni se toca lo que ya está.
 * - Se respeta lo que dice la hoja: categoría, "Sí/No" y nota.
 */
export class SincronizarHoja {
  constructor(
    private readonly lector: LectorDeHoja,
    private readonly registro: RegistroDeHoja,
    private readonly importarCsv: ImportarArchivoCsv,
    private readonly ahora: () => Date = () => new Date(),
  ) {}

  async ejecutar(): Promise<ResultadoSincronizacionHoja> {
    return (await this.registro.conBloqueo(() => this.sincronizar())) ?? { estado: "ocupado" };
  }

  private async sincronizar(): Promise<ResultadoSincronizacionHoja> {
    const id = await this.registro.iniciar(this.ahora());
    try {
      const filas = await this.lector.leerFilas();
      const revision = await this.importarCsv.confirmar(filasHojaACsv(filas));
      if (revision.errores.length) throw new Error(revision.errores.join(" "));

      const datos: Omit<SincronizacionHoja, "inicio" | "fin"> = {
        filas: revision.filas.length,
        agregadas: revision.agregadas,
        repetidas: revision.repetidas,
        conError: revision.filas
          .filter((f) => f.estado === "error")
          .map((f) => ({ linea: f.linea, comercio: f.comercio ?? "", motivo: f.motivo ?? "" })),
        nuevas: revision.filas
          .filter((f) => f.estado === "nueva")
          .map((f) => ({ fecha: f.fecha!, hora: f.hora!, comercio: f.comercio!, monto: f.monto! })),
        error: null,
      };
      await this.registro.terminar(id, datos);
      return { estado: "listo", ...datos };
    } catch (error) {
      const mensaje = (error instanceof Error ? error.message : String(error)).slice(0, 500);
      await this.registro.terminar(id, { filas: 0, agregadas: 0, repetidas: 0, conError: [], nuevas: [], error: mensaje });
      throw error;
    }
  }
}
