"use client";

import { useActionState, useState } from "react";
import { guardarDiaDeCorteAccion, type EstadoGuardado } from "./acciones";

/** Día en que corta la tarjeta todos los meses. */
export function FormularioCorte({ dia }: { dia: number }) {
  const [estado, enviar, guardando] = useActionState<EstadoGuardado, FormData>(guardarDiaDeCorteAccion, { estado: "inicial", marca: 0 });
  const [valor, setValor] = useState(String(dia));

  return (
    <section className="panel mt-6 p-4 md:max-w-md md:p-5" aria-labelledby="titulo-corte">
      <h2 id="titulo-corte" className="titulo-seccion mb-3">Corte de la tarjeta</h2>
      <form action={enviar}>
        <label htmlFor="dia-corte" className="etiqueta">Día de corte de cada mes</label>
        <div className="flex gap-2">
          <input
            id="dia-corte" name="diaCorte" type="number" inputMode="numeric" min={1} max={31} required
            value={valor} onChange={(e) => setValor(e.target.value)} className="campo w-28 text-right" aria-describedby="nota-corte"
          />
          <button type="submit" disabled={guardando || valor.trim() === String(dia)} className="boton boton-primario">
            {guardando ? "Guardando…" : "Guardar"}
          </button>
        </div>
      </form>
      <p id="nota-corte" className="mt-2 text-[12.5px] text-tinta-3">
        Cambia los meses que aún no cierran y los que crees después. Si un mes tiene una fecha puesta a mano, se respeta.
      </p>
      <p role="status" className={`text-[13px] ${estado.estado === "error" ? "mt-2 text-mal" : estado.estado === "ok" ? "mt-2 text-tinta-2" : ""}`}>
        {estado.mensaje}
      </p>
    </section>
  );
}
