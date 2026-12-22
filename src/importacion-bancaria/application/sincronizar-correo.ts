import { formatearSoles } from "@/shared/domain/formato";
import { hoyEnLima, horaEnLima, sumarDias } from "@/shared/domain/fecha";
import { analizarAviso, REMITENTE_INTERBANK } from "../domain/aviso-interbank";
import type { CorreoProcesado } from "../domain/correo";
import type { BuzonDeCorreo, RegistroDeCorreos } from "../domain/puertos";
import type { EntradaImportacion, ImportarMovimientos } from "./importar-movimientos";

export interface ResultadoSincronizacion {
  estado: "listo" | "ocupado";
  revisados: number;
  agregados: number;
  duplicados: number;
  ignorados: number;
  conProblema: number;
  alertas: string[];
  desde: Date | null;
}

const MAXIMO_POR_VUELTA = 200;
/** Cuánto se repasa hacia atrás en cada vuelta, por si un correo llegó tarde. */
const SOLAPE_MS = 2 * 24 * 60 * 60 * 1000;

/**
 * Parte A de la tarea diaria, hecha por la app: lee los avisos de Interbank del buzón,
 * los convierte en movimientos y agrega solo los nuevos.
 */
export class SincronizarCorreo {
  constructor(
    private readonly buzon: BuzonDeCorreo,
    private readonly registro: RegistroDeCorreos,
    private readonly importar: ImportarMovimientos,
    private readonly ahora: () => Date = () => new Date(),
  ) {}

  async ejecutar(): Promise<ResultadoSincronizacion> {
    const resultado = await this.registro.conBloqueo(() => this.sincronizar());
    return resultado ?? {
      estado: "ocupado", revisados: 0, agregados: 0, duplicados: 0, ignorados: 0, conProblema: 0, alertas: [], desde: null,
    };
  }

  private async desde(): Promise<Date> {
    const ultima = await this.registro.ultimaSincronizacionExitosa();
    if (ultima) return new Date(ultima.inicio.getTime() - SOLAPE_MS);
    // Primera vez: desde el último movimiento registrado (lo anterior ya está cargado).
    const ultimaFecha = await this.registro.ultimaFechaDeMovimiento();
    const fecha = ultimaFecha ?? sumarDias(hoyEnLima(this.ahora()), -7);
    return new Date(`${fecha}T00:00:00-05:00`);
  }

  private async sincronizar(): Promise<ResultadoSincronizacion> {
    const inicio = this.ahora();
    const id = await this.registro.iniciarSincronizacion(inicio);
    const desde = await this.desde();
    try {
      const correos = await this.buzon.buscar(REMITENTE_INTERBANK, desde, MAXIMO_POR_VUELTA);
      const vistos = await this.registro.yaProcesados(correos.map((c) => c.id));
      const nuevos = correos.filter((c) => !vistos.has(c.id));

      const procesados: CorreoProcesado[] = [];
      const porImportar: Array<{ correo: (typeof nuevos)[number]; entrada: EntradaImportacion }> = [];
      for (const correo of nuevos) {
        const respaldo = { fecha: hoyEnLima(correo.recibidoEn), hora: horaEnLima(correo.recibidoEn) };
        const analisis = analizarAviso(`${correo.asunto}\n${correo.texto}`, respaldo);
        const base = { id: correo.id, recibidoEn: correo.recibidoEn, asunto: correo.asunto, movimientoId: null };
        if (analisis.estado === "reconocido") porImportar.push({ correo, entrada: analisis.aviso });
        else procesados.push({ ...base, resultado: analisis.estado, detalle: `${analisis.motivo} ${analisis.fragmento}`.slice(0, 400) });
      }

      const importacion = await this.importar.ejecutar(porImportar.map((p) => p.entrada));
      const duplicados = new Set(importacion.duplicados);
      const rechazados = new Map(importacion.rechazados.map((r) => [r.entrada, r.motivo]));
      const agregados = [...importacion.agregados];
      for (const { correo, entrada } of porImportar) {
        const base = { id: correo.id, recibidoEn: correo.recibidoEn, asunto: correo.asunto };
        const descripcion = `${entrada.comercio} · ${formatearSoles(entrada.monto)}${entrada.moneda === "USD" ? " (US$)" : ""} · ${entrada.fecha} ${entrada.hora}`;
        if (rechazados.has(entrada)) {
          procesados.push({ ...base, resultado: "rechazado", detalle: `${rechazados.get(entrada)} ${descripcion}`, movimientoId: null });
        } else if (duplicados.has(entrada)) {
          procesados.push({ ...base, resultado: "duplicado", detalle: `Ya estaba: ${descripcion}`, movimientoId: null });
        } else {
          const indice = agregados.findIndex((m) => m.fecha === entrada.fecha && m.hora === entrada.hora && Math.abs(m.monto) === Math.abs(entrada.monto));
          const movimiento = indice >= 0 ? agregados.splice(indice, 1)[0] : null;
          procesados.push({ ...base, resultado: "agregado", detalle: descripcion, movimientoId: movimiento?.id ?? null });
        }
      }

      await this.registro.guardar(procesados);
      const cuenta = (r: CorreoProcesado["resultado"]) => procesados.filter((p) => p.resultado === r).length;
      const resultado: ResultadoSincronizacion = {
        estado: "listo",
        revisados: correos.length,
        agregados: importacion.agregados.length,
        duplicados: cuenta("duplicado"),
        ignorados: cuenta("ignorado"),
        conProblema: cuenta("incompleto") + cuenta("rechazado"),
        alertas: importacion.alertas,
        desde,
      };
      await this.registro.terminarSincronizacion(id, { revisados: correos.length, agregados: resultado.agregados, error: null });
      return resultado;
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : String(error);
      await this.registro.terminarSincronizacion(id, { revisados: 0, agregados: 0, error: mensaje.slice(0, 500) });
      throw error;
    }
  }
}
