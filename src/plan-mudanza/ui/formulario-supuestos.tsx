"use client";

import { useActionState, useEffect, useState } from "react";
import { interpretarMonto } from "@/shared/domain/dinero";
import { CampoMonto } from "@/presupuesto-mensual/ui/campo-monto";
import type { SupuestosMudanza } from "../domain/plan-mudanza";
import { guardarSupuestosAccion, type EstadoMudanza } from "./acciones";

type Numericos = Exclude<keyof SupuestosMudanza, "companerosElegidos" | "fechaMudanza" | "condiciones">;

const GRUPOS: Array<{ titulo: string; campos: Array<{ campo: Numericos; etiqueta: string; sufijo?: string }> }> = [
  { titulo: "Ingresos", campos: [
    { campo: "sueldoBruto", etiqueta: "Sueldo bruto" },
    { campo: "afpPorcentaje", etiqueta: "AFP", sufijo: "%" },
    { campo: "bonoMensual", etiqueta: "Bono mensual" },
  ] },
  { titulo: "Vivienda (total del depa)", campos: [
    { campo: "alquilerTotal", etiqueta: "Alquiler total" },
    { campo: "servicios", etiqueta: "Servicios" },
  ] },
  { titulo: "Necesidades básicas", campos: [
    { campo: "comida", etiqueta: "Comida" },
    { campo: "pasajes", etiqueta: "Pasajes" },
    { campo: "aseo", etiqueta: "Aseo" },
    { campo: "telefono", etiqueta: "Teléfono" },
    { campo: "salud", etiqueta: "Salud" },
    { campo: "gata", etiqueta: "Gata" },
  ] },
  { titulo: "Deudas y personal", campos: [
    { campo: "cuotaYape", etiqueta: "Cuota crédito Yape" },
    { campo: "junta", etiqueta: "Junta" },
    { campo: "gym", etiqueta: "Gym" },
    { campo: "apple", etiqueta: "Apple" },
    { campo: "salidas", etiqueta: "Salidas" },
  ] },
  { titulo: "Entrada y colchón", campos: [
    { campo: "mesesGarantia", etiqueta: "Meses de garantía", sufijo: "meses" },
    { campo: "mesesAdelanto", etiqueta: "Meses de adelanto", sufijo: "meses" },
    { campo: "costoMudanza", etiqueta: "Costo de la mudanza" },
    { campo: "mesesColchon", etiqueta: "Meses de colchón", sufijo: "meses" },
    { campo: "ahorroInicial", etiqueta: "Ahorro que ya tienes aparte" },
  ] },
];

export function FormularioSupuestos({ supuestos }: { supuestos: SupuestosMudanza }) {
  const [estado, enviar, guardando] = useActionState<EstadoMudanza, FormData>(guardarSupuestosAccion, { estado: "inicial", marca: 0 });
  const [valores, setValores] = useState<Record<Numericos, string>>(
    () => Object.fromEntries(GRUPOS.flatMap((g) => g.campos).map(({ campo }) => [campo, supuestos[campo] ? String(supuestos[campo]) : ""])) as Record<Numericos, string>,
  );
  const [companeros, setCompaneros] = useState(supuestos.companerosElegidos);
  const [fecha, setFecha] = useState(supuestos.fechaMudanza);
  const [condiciones, setCondiciones] = useState(supuestos.condiciones);
  const [cambios, setCambios] = useState(false);

  useEffect(() => {
    if (estado.estado === "ok") setCambios(false);
  }, [estado]);

  const datos: SupuestosMudanza = {
    ...(Object.fromEntries(
      Object.entries(valores).map(([k, v]) => {
        const n = interpretarMonto(v);
        return [k, Number.isFinite(n) ? n : 0];
      }),
    ) as Record<Numericos, number>),
    companerosElegidos: companeros,
    fechaMudanza: fecha,
    condiciones,
  };

  return (
    <form action={enviar} className="space-y-4">
      <input type="hidden" name="supuestos" value={JSON.stringify(datos)} />

      <div className="panel p-4 md:p-5">
        <h3 className="titulo-seccion mb-3">Plan elegido</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <span className="etiqueta">Con cuántos amigos</span>
            <div className="grid grid-cols-2 gap-1 rounded-[14px] bg-hundido p-1" role="radiogroup">
              {([1, 2] as const).map((n) => (
                <button
                  key={n} type="button" role="radio" aria-checked={companeros === n}
                  onClick={() => { setCompaneros(n); setCambios(true); }}
                  className="h-10 rounded-[10px] text-[14px] font-medium text-tinta-2 transition-[background-color,color] duration-150 aria-checked:bg-superficie aria-checked:text-tinta aria-checked:shadow-[0_1px_2px_rgb(0_0_0/0.08)]"
                >
                  {n === 1 ? "1 amigo" : "2 amigos"}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label htmlFor="fecha-mudanza" className="etiqueta">Meta hasta</label>
            <input id="fecha-mudanza" type="date" value={fecha} onChange={(e) => { setFecha(e.target.value); setCambios(true); }} className="campo" />
          </div>
        </div>
      </div>

      {GRUPOS.map((g) => (
        <div key={g.titulo} className="panel p-4 md:p-5">
          <h3 className="titulo-seccion mb-3">{g.titulo}</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {g.campos.map(({ campo, etiqueta, sufijo }) => (
              <CampoMonto
                key={campo} id={campo} etiqueta={etiqueta} sufijo={sufijo} valor={valores[campo]}
                alCambiar={(v) => { setValores((prev) => ({ ...prev, [campo]: v })); setCambios(true); }}
              />
            ))}
          </div>
        </div>
      ))}

      <div className="panel p-4 md:p-5">
        <label htmlFor="condiciones" className="titulo-seccion mb-3 block">Para que se cumpla</label>
        <textarea id="condiciones" rows={4} value={condiciones} onChange={(e) => { setCondiciones(e.target.value); setCambios(true); }} className="campo text-tinta" />
        <p className="mt-1 text-[12.5px] text-tinta-3">Un supuesto por línea.</p>
      </div>

      {estado.estado === "error" && <p role="alert" className="rounded-xl bg-mal-suave px-3.5 py-2.5 text-[14px] text-mal">{estado.mensaje}</p>}
      <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] z-10 md:bottom-6">
        <button type="submit" disabled={guardando || !cambios} className="boton boton-primario w-full shadow-[0_8px_24px_rgb(0_0_0/0.14)]">
          {guardando ? "Guardando…" : cambios ? "Guardar supuestos" : estado.estado === "ok" ? "Guardado" : "Sin cambios"}
        </button>
      </div>
    </form>
  );
}
