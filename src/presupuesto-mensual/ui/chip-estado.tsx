import type { EstadoMes } from "../domain/plan-mensual";

const ESTILO: Record<EstadoMes, string> = {
  Cerrado: "bg-hundido text-tinta-2",
  "En curso": "bg-azul-suave text-azul",
  Estimado: "border border-dashed border-linea text-tinta-3",
};

export function ChipEstado({ estado }: { estado: EstadoMes }) {
  return <span className={`chip ${ESTILO[estado]}`}>{estado}</span>;
}
