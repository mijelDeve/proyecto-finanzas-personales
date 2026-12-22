import type { Categoria } from "@/movimientos/domain/categoria";
import type { TipoMovimiento } from "@/movimientos/domain/movimiento";
import { leerCsvMovimientos } from "../domain/archivo-csv";
import type { ImportarMovimientos } from "./importar-movimientos";

export type EstadoFilaCsv = "nueva" | "repetida" | "error";

export interface FilaRevisada {
  linea: number;
  estado: EstadoFilaCsv;
  fecha?: string;
  hora?: string;
  tipo?: TipoMovimiento;
  comercio?: string;
  categoria?: Categoria;
  monto?: number;
  cuenta?: boolean;
  nota?: string;
  ajustes: string[];
  motivo?: string;
}

export interface RevisionCsv {
  /** Problemas del archivo entero; si hay alguno no se importa nada. */
  errores: string[];
  filas: FilaRevisada[];
  nuevas: number;
  repetidas: number;
  conError: number;
  /** Cuántas se escribieron (0 en la vista previa). */
  agregadas: number;
}

/**
 * Importar un CSV con las columnas de "Movimientos". Primero se revisa (sin escribir) y
 * después se confirma. Se respetan tu categoría, tu "Sí/No" y tu nota.
 */
export class ImportarArchivoCsv {
  constructor(private readonly importar: ImportarMovimientos) {}

  revisar(texto: string): Promise<RevisionCsv> {
    return this.procesar(texto, true);
  }

  confirmar(texto: string): Promise<RevisionCsv> {
    return this.procesar(texto, false);
  }

  private async procesar(texto: string, simular: boolean): Promise<RevisionCsv> {
    const lectura = leerCsvMovimientos(texto);
    const vacia: RevisionCsv = { errores: lectura.errores, filas: [], nuevas: 0, repetidas: 0, conError: 0, agregadas: 0 };
    if (lectura.errores.length) return vacia;

    const validas = lectura.filas.flatMap((f) => (f.estado === "valida" ? [f] : []));
    const resultado = await this.importar.ejecutar(
      validas.map((f) => f.entrada),
      { respetarClasificacion: true, simular },
    );
    const repetidas = new Set(resultado.duplicados);
    const rechazadas = new Map(resultado.rechazados.map((r) => [r.entrada, r.motivo]));
    // porAgregar sale en orden cronológico; se empareja por fecha|hora|monto|comercio.
    const clave = (x: { fecha: string; hora: string; monto: number; comercio: string }) =>
      `${x.fecha}|${x.hora}|${Math.abs(x.monto).toFixed(2)}|${x.comercio.trim()}`;
    const preparadas = new Map(resultado.porAgregar.map((d) => [clave(d), d]));

    const filas = lectura.filas.map((f): FilaRevisada => {
      if (f.estado === "error") return { linea: f.linea, estado: "error", motivo: f.motivo, ajustes: [], comercio: f.texto };
      const motivo = rechazadas.get(f.entrada);
      if (motivo) return { linea: f.linea, estado: "error", motivo, ajustes: f.ajustes, comercio: f.entrada.comercio };
      const d = preparadas.get(clave(f.entrada));
      const base = d ?? { ...f.entrada, cuentaParaPresupuesto: f.entrada.cuentaParaPresupuesto };
      return {
        linea: f.linea,
        estado: repetidas.has(f.entrada) ? "repetida" : "nueva",
        fecha: base.fecha,
        hora: base.hora,
        tipo: base.tipo,
        comercio: base.comercio,
        categoria: base.categoria,
        monto: base.monto,
        cuenta: base.cuentaParaPresupuesto,
        nota: base.nota,
        ajustes: f.ajustes,
      };
    });

    return {
      errores: [],
      filas,
      nuevas: filas.filter((f) => f.estado === "nueva").length,
      repetidas: filas.filter((f) => f.estado === "repetida").length,
      conError: filas.filter((f) => f.estado === "error").length,
      agregadas: resultado.agregados.length,
    };
  }
}
