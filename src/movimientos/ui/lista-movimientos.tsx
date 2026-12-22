"use client";

import { useCallback, useState } from "react";
import { Plus } from "lucide-react";
import { formatearFechaLarga, formatearSoles } from "@/shared/domain/formato";
import { Hoja } from "@/shared/ui/hoja";
import type { Movimiento } from "../domain/movimiento";
import { FormularioMovimiento } from "./formulario-movimiento";
import { IconoCategoria } from "./icono-categoria";

interface Props {
  movimientos: Movimiento[];
  agrupar?: boolean;
  vacio?: string;
  /** Muestra el botón flotante "+" para agregar. */
  conBotonAgregar?: boolean;
}

export function ListaMovimientos({ movimientos, agrupar = true, vacio = "Aún no hay movimientos.", conBotonAgregar }: Props) {
  const [editando, setEditando] = useState<Movimiento | null>(null);
  const [nuevo, setNuevo] = useState(false);
  const [clave, setClave] = useState(0);
  const cerrar = useCallback(() => {
    setEditando(null);
    setNuevo(false);
    setClave((k) => k + 1);
  }, []);

  const grupos = agrupar
    ? movimientos.reduce<Array<{ fecha: string; items: Movimiento[] }>>((acc, m) => {
        const ultimo = acc[acc.length - 1];
        if (ultimo?.fecha === m.fecha) ultimo.items.push(m);
        else acc.push({ fecha: m.fecha, items: [m] });
        return acc;
      }, [])
    : [{ fecha: "", items: movimientos }];

  return (
    <>
      {movimientos.length === 0 ? (
        <p className="panel px-5 py-10 text-center text-[15px] text-tinta-2">{vacio}</p>
      ) : (
        <div className="space-y-5">
          {grupos.map((g) => {
            const totalDia = g.items.filter((m) => m.cuentaParaPresupuesto).reduce((t, m) => t + m.monto, 0);
            return (
              <section key={g.fecha || "todos"}>
                {agrupar && (
                  <div className="mb-2 flex items-baseline justify-between px-1">
                    <h3 className="text-[13px] font-semibold text-tinta-2 first-letter:uppercase">{formatearFechaLarga(g.fecha)}</h3>
                    <span className="cifra text-[13px] text-tinta-3">{formatearSoles(totalDia)}</span>
                  </div>
                )}
                <ul className="panel divide-y divide-linea overflow-hidden">
                  {g.items.map((m) => (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => setEditando(m)}
                        className="presionable flex w-full items-center gap-3 px-4 py-3 text-left"
                      >
                        <IconoCategoria categoria={m.categoria} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-medium">{m.comercio}</span>
                          <span className="block truncate text-[13px] text-tinta-3">
                            {m.categoria} · {m.hora}{m.nota ? ` · ${m.nota}` : ""}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className={`cifra block text-[15px] font-semibold ${m.monto < 0 ? "text-bien" : ""}`}>
                            {m.monto < 0 ? `+${formatearSoles(-m.monto)}` : formatearSoles(m.monto)}
                          </span>
                          {!m.cuentaParaPresupuesto && (
                            <span className="chip mt-0.5 bg-hundido text-tinta-2">No cuenta</span>
                          )}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {conBotonAgregar && (
        <button
          type="button"
          onClick={() => setNuevo(true)}
          className="boton boton-primario fixed bottom-[calc(76px+env(safe-area-inset-bottom))] right-4 z-20 h-14 px-5 shadow-[0_8px_24px_rgb(0_0_0/0.18)] md:bottom-8 md:right-8"
        >
          <Plus size={20} aria-hidden /> Agregar
        </button>
      )}

      <Hoja abierta={editando !== null || nuevo} alCerrar={cerrar} titulo={editando ? "Editar movimiento" : "Nuevo movimiento"}>
        {(editando || nuevo) && (
          <FormularioMovimiento key={`${editando?.id ?? "nuevo"}-${clave}`} movimiento={editando ?? undefined} alTerminar={cerrar} />
        )}
      </Hoja>
    </>
  );
}
