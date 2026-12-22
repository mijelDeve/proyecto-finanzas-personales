/** Un correo del banco ya convertido a texto plano. */
export interface CorreoDelBanco {
  /** Id del mensaje en el proveedor (Gmail). */
  id: string;
  recibidoEn: Date;
  asunto: string;
  texto: string;
}

export type ResultadoCorreo = "agregado" | "duplicado" | "ignorado" | "incompleto" | "rechazado";

export interface CorreoProcesado {
  id: string;
  recibidoEn: Date;
  asunto: string;
  resultado: ResultadoCorreo;
  /** Motivo, comercio y monto, o la alerta que generó. */
  detalle: string;
  movimientoId: string | null;
}

export interface Sincronizacion {
  inicio: Date;
  fin: Date | null;
  revisados: number;
  agregados: number;
  error: string | null;
}

export class CorreoNoConectado extends Error {
  constructor(mensaje = "Gmail no está conectado.") {
    super(mensaje);
    this.name = "CorreoNoConectado";
  }
}
