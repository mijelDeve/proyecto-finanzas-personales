import type { FechaISO } from "@/shared/domain/fecha";
import type { ContextoPresupuesto } from "@/movimientos/domain/regla-presupuesto";
import type { CorreoDelBanco, CorreoProcesado, Sincronizacion } from "./correo";
import type { CeldaHoja, SincronizacionHoja } from "./hoja";

/** Da los pagos fijos y pasajes del mes al que pertenece una fecha. */
export interface ProveedorDeContexto {
  contextoPara(fecha: FechaISO): Promise<ContextoPresupuesto>;
}

/** Puerto de entrada de correos: de dónde salen los avisos (Gmail). */
export interface BuzonDeCorreo {
  /** Correos del remitente recibidos después de `desde`, del más antiguo al más reciente. */
  buscar(remitente: string, desde: Date, maximo: number): Promise<CorreoDelBanco[]>;
}

/** Bitácora: qué correos ya se leyeron y cómo fue cada sincronización. */
export interface RegistroDeCorreos {
  yaProcesados(ids: string[]): Promise<Set<string>>;
  guardar(correos: CorreoProcesado[]): Promise<void>;
  ultimaSincronizacionExitosa(): Promise<Sincronizacion | null>;
  iniciarSincronizacion(inicio: Date): Promise<number>;
  terminarSincronizacion(id: number, datos: Pick<Sincronizacion, "revisados" | "agregados" | "error">): Promise<void>;
  /** Ejecuta `trabajo` solo si no hay otra sincronización corriendo; si la hay devuelve null. */
  conBloqueo<T>(trabajo: () => Promise<T>): Promise<T | null>;
  /** Fecha del movimiento más reciente, para la primera sincronización. */
  ultimaFechaDeMovimiento(): Promise<string | null>;
}

/** Puerto de entrada de la hoja de Google: devuelve la pestaña completa, encabezado incluido. */
export interface LectorDeHoja {
  leerFilas(): Promise<CeldaHoja[][]>;
}

/** Bitácora de las lecturas de la hoja. */
export interface RegistroDeHoja {
  ultimas(limite: number): Promise<SincronizacionHoja[]>;
  iniciar(inicio: Date): Promise<number>;
  terminar(id: number, datos: Omit<SincronizacionHoja, "inicio" | "fin">): Promise<void>;
  conBloqueo<T>(trabajo: () => Promise<T>): Promise<T | null>;
}
