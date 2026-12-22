"use client";

import { useOptimistic, useRef, useTransition } from "react";
import { Check, Plus, X } from "lucide-react";
import { formatearSoles } from "@/shared/domain/formato";
import type { Pendiente } from "../domain/pendiente";
import { agregarPendienteAccion, eliminarPendienteAccion, marcarPendienteAccion } from "./acciones";

export function Pendientes({ mesId, pendientes }: { mesId: string; pendientes: Pendiente[] }) {
  const [lista, aplicar] = useOptimistic(pendientes, (actual: Pendiente[], cambio: { id: string; hecho?: boolean; quitar?: boolean }) =>
    cambio.quitar ? actual.filter((p) => p.id !== cambio.id) : actual.map((p) => (p.id === cambio.id ? { ...p, hecho: cambio.hecho! } : p)),
  );
  const [, iniciar] = useTransition();
  const formulario = useRef<HTMLFormElement>(null);

  const grupos = [
    { tipo: "por_pagar" as const, titulo: "Por pagar" },
    { tipo: "por_cobrar" as const, titulo: "Por cobrar" },
  ];

  return (
    <section className="panel p-4 md:p-5">
      <h2 className="titulo-seccion mb-3">Pendientes</h2>
      {lista.length === 0 && <p className="pb-2 text-[14px] text-tinta-3">Nada pendiente este mes.</p>}
      {grupos.map(({ tipo, titulo }) => {
        const items = lista.filter((p) => p.tipo === tipo);
        if (!items.length) return null;
        return (
          <div key={tipo} className="mb-3">
            <p className="mb-1 text-[12.5px] font-medium text-tinta-3">{titulo}</p>
            <ul className="divide-y divide-linea">
              {items.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2">
                  <button
                    type="button" role="checkbox" aria-checked={p.hecho} aria-label={`Marcar ${p.descripcion}`}
                    onClick={() => iniciar(async () => { aplicar({ id: p.id, hecho: !p.hecho }); await marcarPendienteAccion(p.id, !p.hecho); })}
                    className="grid size-6 shrink-0 place-items-center rounded-full border border-linea transition-colors duration-150 aria-checked:border-bien aria-checked:bg-bien aria-checked:text-papel"
                  >
                    {p.hecho && <Check size={14} strokeWidth={3} aria-hidden />}
                  </button>
                  <span className={`min-w-0 flex-1 truncate text-[15px] ${p.hecho ? "text-tinta-3 line-through" : ""}`}>{p.descripcion}</span>
                  <span className="cifra text-[14px] text-tinta-2">{formatearSoles(p.monto)}</span>
                  <button
                    type="button" aria-label={`Quitar ${p.descripcion}`}
                    onClick={() => iniciar(async () => { aplicar({ id: p.id, quitar: true }); await eliminarPendienteAccion(p.id); })}
                    className="grid size-8 place-items-center rounded-full text-tinta-3"
                  >
                    <X size={16} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <form
        ref={formulario}
        action={async (fd) => { await agregarPendienteAccion(fd); formulario.current?.reset(); }}
        className="mt-2 grid grid-cols-[1fr_96px] gap-2 border-t border-linea pt-3 sm:grid-cols-[1fr_110px_140px_auto]"
      >
        <input type="hidden" name="mesId" value={mesId} />
        <input name="descripcion" required placeholder="Qué (p. ej. Le debo a Ana)" aria-label="Descripción" className="campo h-11" />
        <input name="monto" inputMode="decimal" placeholder="S/ 0" aria-label="Monto" className="campo h-11 text-right" />
        <select name="tipo" aria-label="Tipo" className="campo h-11" defaultValue="por_pagar">
          <option value="por_pagar">Por pagar</option>
          <option value="por_cobrar">Por cobrar</option>
        </select>
        <button type="submit" className="boton boton-suave h-11"><Plus size={16} aria-hidden /> Agregar</button>
      </form>
    </section>
  );
}
