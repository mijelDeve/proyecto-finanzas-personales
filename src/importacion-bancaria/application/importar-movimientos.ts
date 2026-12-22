import { categorizar, CATEGORIAS } from "@/movimientos/domain/categoria";
import {
  claveDeDuplicado, ordenarCronologicamente, validarMovimiento,
  type DatosMovimiento, type Movimiento, type OrigenMovimiento,
} from "@/movimientos/domain/movimiento";
import type { MovimientoRepository } from "@/movimientos/domain/movimiento-repository";
import { decidirPresupuesto } from "@/movimientos/domain/regla-presupuesto";
import { analizarAviso, separarAvisos, type ResultadoAnalisis } from "../domain/aviso-interbank";
import type { EntradaImportacion } from "../domain/entrada-importacion";
import type { ProveedorDeContexto } from "../domain/puertos";

export type { EntradaImportacion };

export interface OpcionesImportacion {
  /**
   * Usa la categoría, el "Sí/No" y la nota que vienen en la entrada (p. ej. un CSV tuyo)
   * en lugar de recalcularlos. Si alguno falta, se calcula como siempre.
   */
  respetarClasificacion?: boolean;
  /** Calcula todo pero no escribe: para la vista previa. */
  simular?: boolean;
}

export interface ResultadoImportacion {
  agregados: Movimiento[];
  /** Lo que se escribiría (o se escribió), ya validado. */
  porAgregar: DatosMovimiento[];
  duplicados: EntradaImportacion[];
  rechazados: Array<{ entrada: EntradaImportacion; motivo: string }>;
  alertas: string[];
}

/**
 * Parte A de la tarea diaria, pasos 2–4: comparar con Movimientos, agregar solo los
 * nuevos en orden y en una sola escritura, y marcar la columna G.
 */
export class ImportarMovimientos {
  constructor(
    private readonly movimientos: MovimientoRepository,
    private readonly contexto: ProveedorDeContexto,
    private readonly origen: OrigenMovimiento = "api",
  ) {}

  async ejecutar(entradas: EntradaImportacion[], opciones: OpcionesImportacion = {}): Promise<ResultadoImportacion> {
    const resultado: ResultadoImportacion = { agregados: [], porAgregar: [], duplicados: [], rechazados: [], alertas: [] };
    if (entradas.length === 0) return resultado;

    const fechas = entradas.map((e) => e.fecha).sort();
    const existentes = await this.movimientos.clavesExistentes(fechas[0], fechas[fechas.length - 1]);
    const nuevos: DatosMovimiento[] = [];

    for (const entrada of ordenarCronologicamente(entradas)) {
      let datos: DatosMovimiento;
      const alertas: string[] = [];
      try {
        const respetar = opciones.respetarClasificacion && entrada.cuentaParaPresupuesto !== undefined;
        const decision = respetar
          ? { cuentaParaPresupuesto: entrada.cuentaParaPresupuesto!, nota: "", esPagoFijo: false, alerta: null }
          : decidirPresupuesto(entrada.comercio, entrada.monto, entrada.tipo, await this.contexto.contextoPara(entrada.fecha));
        const notas = [
          entrada.nota?.trim(),
          decision.nota,
          entrada.moneda === "USD" && !/US\$/.test(entrada.nota ?? "") ? "Monto en US$" : "",
        ].filter(Boolean);
        datos = validarMovimiento({
          fecha: entrada.fecha,
          hora: entrada.hora,
          tipo: entrada.tipo,
          comercio: entrada.comercio,
          categoria:
            entrada.categoria && CATEGORIAS.includes(entrada.categoria)
              ? entrada.categoria
              : categorizar(entrada.comercio, entrada.tipo),
          monto: entrada.monto,
          cuentaParaPresupuesto: entrada.cuentaParaPresupuesto ?? decision.cuentaParaPresupuesto,
          nota: notas.join(" · "),
          origen: this.origen,
        });
        if (decision.esPagoFijo) alertas.push(`Apareció un pago fijo: ${datos.comercio} (${decision.nota.replace("Pago fijo: ", "")}).`);
        if (decision.alerta) alertas.push(decision.alerta);
      } catch (error) {
        resultado.rechazados.push({ entrada, motivo: error instanceof Error ? error.message : "Dato inválido" });
        continue;
      }

      const clave = claveDeDuplicado(datos);
      if (existentes.has(clave)) {
        resultado.duplicados.push(entrada);
        continue;
      }
      existentes.add(clave);
      nuevos.push(datos);
      resultado.alertas.push(...alertas);
    }

    resultado.porAgregar = nuevos;
    if (nuevos.length && !opciones.simular) resultado.agregados = await this.movimientos.crearVarios(nuevos);
    return resultado;
  }
}

export interface ResultadoImportacionDeTexto extends ResultadoImportacion {
  analisis: ResultadoAnalisis[];
}

/** Pegar uno o varios avisos de Interbank y registrar los que cuentan. */
export class ImportarAvisosDeTexto {
  constructor(private readonly importar: ImportarMovimientos) {}

  async ejecutar(texto: string): Promise<ResultadoImportacionDeTexto> {
    const analisis = separarAvisos(texto).map((aviso) => analizarAviso(aviso));
    const entradas = analisis.flatMap((a) => (a.estado === "reconocido" ? [a.aviso] : []));
    const resultado = await this.importar.ejecutar(entradas);
    return { ...resultado, analisis };
  }
}
