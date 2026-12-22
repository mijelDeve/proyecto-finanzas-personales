import { formatearSoles } from "@/shared/domain/formato";
import type { ColumnaResumen } from "../application/construir-resumen";

/**
 * Ahorro por mes: una sola serie, barras desde cero (negativas hacia abajo).
 * Sólido = plata real; rayado = estimado (te sobraría). Etiqueta directa en cada barra.
 */
export function GraficoAhorro({ columnas }: { columnas: ColumnaResumen[] }) {
  const max = Math.max(1, ...columnas.map((c) => Math.abs(c.ahorro)));
  const hayNegativos = columnas.some((c) => c.ahorro < 0);
  const alto = 150;
  const altoPositivo = hayNegativos ? alto * 0.7 : alto;
  const altoNegativo = hayNegativos ? alto * 0.3 : 0;
  const escalaPos = altoPositivo / max;
  const escalaNeg = altoNegativo / max;

  return (
    <figure>
      <div className="flex items-stretch gap-2 sm:gap-4" style={{ height: alto + 48 }}>
        {columnas.map((c, i) => {
          const positivo = c.ahorro >= 0;
          const h = Math.max(2, Math.abs(c.ahorro) * (positivo ? escalaPos : escalaNeg));
          return (
            <div
              key={c.slug}
              tabIndex={0}
              aria-label={`${c.nombre}: ${formatearSoles(c.ahorro)} ${c.ahorroEsReal ? "real" : "estimado"}`}
              className="group relative flex min-w-0 flex-1 flex-col items-center rounded-lg outline-none"
            >
              <div className="relative w-full" style={{ height: altoPositivo + 18 }}>
                {positivo && (
                  <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">
                    <span className="cifra mb-1 text-[12px] font-semibold">{formatearSoles(c.ahorro, { cortos: true })}</span>
                    <div
                      className={`w-full max-w-14 rounded-t-[4px] ${c.ahorroEsReal ? "bg-serie" : "rayado text-serie/55 ring-1 ring-inset ring-serie/50"}`}
                      style={{ height: h }}
                    />
                  </div>
                )}
              </div>
              <div className="h-px w-full bg-tinta-3/60" aria-hidden />
              <div className="relative w-full" style={{ height: altoNegativo }}>
                {!positivo && (
                  <div className="absolute inset-x-0 top-0 flex flex-col items-center">
                    <div
                      className={`w-full max-w-14 rounded-b-[4px] ${c.ahorroEsReal ? "bg-mal" : "rayado text-mal/60 ring-1 ring-inset ring-mal/50"}`}
                      style={{ height: h }}
                    />
                    <span className="cifra mt-1 text-[12px] font-semibold text-mal">{formatearSoles(c.ahorro, { cortos: true })}</span>
                  </div>
                )}
              </div>
              <span className="mt-auto pt-2 text-[12px] text-tinta-2">{c.nombre.slice(0, 3)}</span>

              {/* Tooltip al pasar o enfocar */}
              <div
                role="tooltip"
                className={`pointer-events-none absolute bottom-full z-10 mb-1 w-max ${i === 0 ? "left-0" : i === columnas.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2"} translate-y-1 rounded-xl bg-tinta px-3 py-2 text-[12.5px] text-papel opacity-0 shadow-lg transition-[opacity,transform] duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100`}
              >
                <p className="font-semibold">{c.nombre}</p>
                <p className="cifra">Ahorro {formatearSoles(c.ahorro)} · {c.ahorroEsReal ? "real" : "estimado"}</p>
                <p className="cifra opacity-75">Acumulado {formatearSoles(c.ahorroAcumulado)}</p>
              </div>
            </div>
          );
        })}
      </div>
      <figcaption className="mt-3 flex gap-4 text-[12.5px] text-tinta-2">
        <span className="inline-flex items-center gap-1.5"><span className="size-3 rounded-[3px] bg-serie" aria-hidden /> Real</span>
        <span className="inline-flex items-center gap-1.5"><span className="rayado size-3 rounded-[3px] text-serie/55 ring-1 ring-inset ring-serie/50" aria-hidden /> Estimado</span>
      </figcaption>
    </figure>
  );
}
