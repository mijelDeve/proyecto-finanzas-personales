import { AlertTriangle, Info } from "lucide-react";
import type { Alerta } from "../application/obtener-tablero";

export function Alertas({ alertas }: { alertas: Alerta[] }) {
  if (alertas.length === 0) return null;
  return (
    <section aria-label="Alertas" className="space-y-2">
      {alertas.map((a, i) => {
        const atencion = a.nivel === "atencion";
        const Icono = atencion ? AlertTriangle : Info;
        return (
          <div
            key={i}
            role={atencion ? "alert" : "status"}
            className={`flex gap-3 rounded-2xl px-4 py-3 ${atencion ? "bg-mal-suave" : "bg-azul-suave"}`}
          >
            <Icono size={18} className={`mt-0.5 shrink-0 ${atencion ? "text-mal" : "text-azul"}`} aria-hidden />
            <div className="min-w-0 text-[14px] leading-snug">
              <p className="font-semibold">{a.titulo}</p>
              {a.detalle && <p className="mt-0.5 text-tinta-2">{a.detalle}</p>}
            </div>
          </div>
        );
      })}
    </section>
  );
}
