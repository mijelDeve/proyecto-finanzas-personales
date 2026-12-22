"use client";

import { useActionState } from "react";
import { CheckCircle2, CircleSlash } from "lucide-react";
import { formatearFechaCorta, formatearSoles } from "@/shared/domain/formato";
import { importarAvisosAccion, type EstadoImportacion } from "./acciones";

const EJEMPLO = `Realizaste un consumo con tu Tarjeta Interbank Visa Clásica
Comercio: UBER *TRIP
Monto: S/ 6.50
Fecha: 20/12/2026 Hora: 12:15
---
Constancia de Pago Plin TC
Destinatario: Ana Torres
Monto: S/ 25.00
Fecha y hora: 20/12/2026 - 18:02`;

export function FormularioImportar() {
  const [estado, enviar, enviando] = useActionState<EstadoImportacion, FormData>(importarAvisosAccion, { estado: "inicial" });

  return (
    <div className="space-y-4">
      <form action={enviar} className="panel space-y-3 p-4 md:p-5">
        <label htmlFor="texto" className="etiqueta">Avisos de Interbank</label>
        <textarea
          id="texto" name="texto" rows={10} required placeholder={EJEMPLO}
          className="campo min-h-56 font-mono text-[14px] text-tinta"
        />
        <p className="text-[13px] leading-snug text-tinta-3">
          Copia el texto de cada correo de servicioalcliente@netinterbank.com.pe. Separa varios con una línea <code>---</code>.
          Se usan la fecha y hora que dice el aviso; los que ya existen (misma fecha, hora y monto) no se duplican.
        </p>
        <button type="submit" disabled={enviando} className="boton boton-primario w-full">
          {enviando ? "Leyendo avisos…" : "Agregar movimientos nuevos"}
        </button>
      </form>

      {estado.estado === "error" && (
        <p role="alert" className="rounded-xl bg-mal-suave px-4 py-3 text-[14px] text-mal">{estado.mensaje}</p>
      )}

      {estado.estado === "listo" && (
        <section aria-live="polite" className="space-y-3">
          <div className="panel p-4">
            <p className="flex items-center gap-2 text-[15px] font-semibold">
              <CheckCircle2 size={18} className="text-bien" aria-hidden />
              {estado.agregados?.length
                ? `${estado.agregados.length} ${estado.agregados.length === 1 ? "movimiento agregado" : "movimientos agregados"}`
                : "No había movimientos nuevos"}
            </p>
            {Boolean(estado.duplicados) && (
              <p className="mt-1 text-[14px] text-tinta-2">{estado.duplicados} ya estaban registrados y no se tocaron.</p>
            )}
            {Boolean(estado.agregados?.length) && (
              <ul className="mt-3 divide-y divide-linea border-t border-linea">
                {estado.agregados!.map((m, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-3 py-2.5 text-[14px]">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{m.comercio}</span>
                      <span className="block text-[12.5px] text-tinta-3">
                        {formatearFechaCorta(m.fecha)} · {m.hora}{m.nota ? ` · ${m.nota}` : ""}{m.cuenta ? "" : " · No cuenta"}
                      </span>
                    </span>
                    <span className="cifra shrink-0 font-semibold">{formatearSoles(m.monto)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {estado.alertas?.map((a, i) => (
            <p key={i} className="rounded-xl bg-azul-suave px-4 py-3 text-[14px] leading-snug">{a}</p>
          ))}

          {Boolean(estado.noUsados?.length) && (
            <div className="panel p-4">
              <p className="text-[14px] font-semibold">No se registraron</p>
              <ul className="mt-2 space-y-2">
                {estado.noUsados!.map((a, i) => (
                  <li key={i} className="flex gap-2 text-[13.5px]">
                    <CircleSlash size={16} className="mt-0.5 shrink-0 text-tinta-3" aria-hidden />
                    <span className="min-w-0">
                      <span className="block">{a.motivo}</span>
                      <span className="block truncate text-tinta-3">{a.fragmento}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
