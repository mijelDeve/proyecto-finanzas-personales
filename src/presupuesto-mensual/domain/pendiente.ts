export type TipoPendiente = "por_pagar" | "por_cobrar";

export interface Pendiente {
  id: string;
  mesId: string;
  descripcion: string;
  monto: number;
  tipo: TipoPendiente;
  hecho: boolean;
}
