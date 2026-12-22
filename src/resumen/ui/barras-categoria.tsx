import { formatearSoles } from "@/shared/domain/formato";
import type { TotalPorCategoria } from "@/movimientos/domain/movimiento-repository";

/** "Por categoría": magnitud de una sola serie, ordenada, con etiqueta directa. */
export function BarrasCategoria({ datos }: { datos: TotalPorCategoria[] }) {
  if (datos.length === 0) return <p className="py-6 text-center text-[14px] text-tinta-3">Aún no hay movimientos.</p>;
  const max = Math.max(1, ...datos.map((d) => Math.abs(d.total)));
  return (
    <ul className="space-y-3.5">
      {datos.map((d) => (
        <li key={d.categoria}>
          <div className="flex items-baseline justify-between gap-3 text-[14px]">
            <span className="truncate">{d.categoria}</span>
            <span className="cifra shrink-0">
              <span className="font-semibold">{formatearSoles(d.total)}</span>
              <span className="ml-1.5 text-[12.5px] text-tinta-3">{d.cantidad}</span>
            </span>
          </div>
          <div className="mt-1.5 h-2 w-full rounded-full bg-hundido" aria-hidden>
            <div className="h-full rounded-full bg-serie" style={{ width: `${Math.max(1.5, (Math.abs(d.total) / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
