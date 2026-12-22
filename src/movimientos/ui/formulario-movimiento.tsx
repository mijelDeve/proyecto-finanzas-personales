"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { horaEnLima, hoyEnLima } from "@/shared/domain/fecha";
import { CATEGORIAS, categorizar, type Categoria } from "../domain/categoria";
import { TIPOS_MOVIMIENTO, type Movimiento, type TipoMovimiento } from "../domain/movimiento";
import { eliminarMovimientoAccion, guardarMovimientoAccion, type EstadoFormulario } from "./acciones";

interface Props {
  movimiento?: Movimiento;
  alTerminar: () => void;
}

const INICIAL: EstadoFormulario = { estado: "inicial", marca: 0 };

export function FormularioMovimiento({ movimiento, alTerminar }: Props) {
  const [estado, enviar, enviando] = useActionState(guardarMovimientoAccion, INICIAL);
  const [tipo, setTipo] = useState<TipoMovimiento>(movimiento?.tipo ?? "Consumo");
  const [comercio, setComercio] = useState(movimiento?.comercio ?? "");
  const [categoria, setCategoria] = useState<Categoria>(movimiento?.categoria ?? "Otros");
  const [categoriaManual, setCategoriaManual] = useState(Boolean(movimiento));
  const [cuenta, setCuenta] = useState(movimiento ? movimiento.cuentaParaPresupuesto : true);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [borrando, iniciarBorrado] = useTransition();

  useEffect(() => {
    if (estado.estado === "ok") alTerminar();
  }, [estado, alTerminar]);

  function cambiarComercio(valor: string) {
    setComercio(valor);
    if (!categoriaManual) setCategoria(categorizar(valor, tipo));
  }

  function cambiarTipo(valor: TipoMovimiento) {
    setTipo(valor);
    if (!categoriaManual) setCategoria(categorizar(comercio, valor));
    if (valor === "Pago de tarjeta") setCuenta(false);
  }

  return (
    <form action={enviar} className="space-y-4 pt-2">
      {movimiento && <input type="hidden" name="id" value={movimiento.id} />}
      <input type="hidden" name="cuenta" value={cuenta ? "si" : "no"} />

      <div>
        <label className="etiqueta" htmlFor="monto">Monto (S/)</label>
        <input
          id="monto" name="monto" required inputMode="decimal" autoComplete="off" placeholder="0.00"
          defaultValue={movimiento ? Math.abs(movimiento.monto).toFixed(2) : ""}
          className="campo h-14 text-[24px] font-semibold"
          autoFocus={!movimiento}
        />
      </div>

      <div>
        <label className="etiqueta" htmlFor="comercio">Comercio o destinatario</label>
        <input
          id="comercio" name="comercio" required autoComplete="off" placeholder="Uber, Tambo, Ana…"
          value={comercio} onChange={(e) => cambiarComercio(e.target.value)} className="campo"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="etiqueta" htmlFor="fecha">Fecha</label>
          <input id="fecha" name="fecha" type="date" required defaultValue={movimiento?.fecha ?? hoyEnLima()} className="campo" />
        </div>
        <div>
          <label className="etiqueta" htmlFor="hora">Hora</label>
          <input id="hora" name="hora" type="time" required defaultValue={movimiento?.hora ?? horaEnLima()} className="campo" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="etiqueta" htmlFor="tipo">Tipo</label>
          <select id="tipo" name="tipo" value={tipo} onChange={(e) => cambiarTipo(e.target.value as TipoMovimiento)} className="campo">
            {TIPOS_MOVIMIENTO.map((t) => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label className="etiqueta" htmlFor="categoria">Categoría</label>
          <select
            id="categoria" name="categoria" value={categoria} className="campo"
            onChange={(e) => { setCategoria(e.target.value as Categoria); setCategoriaManual(true); }}
          >
            {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      </div>

      <fieldset>
        <legend className="etiqueta">¿Cuenta para tu presupuesto?</legend>
        <div className="grid grid-cols-2 gap-1 rounded-[14px] bg-hundido p-1" role="radiogroup">
          {[{ v: true, t: "Sí, lo descuento" }, { v: false, t: "No (fijo / extra)" }].map(({ v, t }) => (
            <button
              key={t} type="button" role="radio" aria-checked={cuenta === v} onClick={() => setCuenta(v)}
              className="h-10 rounded-[10px] text-[14px] font-medium text-tinta-2 transition-[background-color,color,box-shadow] duration-150 aria-checked:bg-superficie aria-checked:text-tinta aria-checked:shadow-[0_1px_2px_rgb(0_0_0/0.08)]"
            >
              {t}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label className="etiqueta" htmlFor="nota">Nota</label>
        <input id="nota" name="nota" autoComplete="off" placeholder="Pago fijo: teléfono, regalo…" defaultValue={movimiento?.nota ?? ""} className="campo" />
      </div>

      {estado.estado === "error" && (
        <p role="alert" className="rounded-xl bg-mal-suave px-3.5 py-2.5 text-[14px] text-mal">{estado.mensaje}</p>
      )}

      <div className="flex gap-2 pt-1">
        {movimiento && (
          <button
            type="button" disabled={borrando}
            onClick={() => {
              if (!confirmarBorrar) return setConfirmarBorrar(true);
              iniciarBorrado(async () => { await eliminarMovimientoAccion(movimiento.id); alTerminar(); });
            }}
            className={`boton ${confirmarBorrar ? "boton-peligro" : "boton-suave"}`}
          >
            <Trash2 size={16} aria-hidden />
            {confirmarBorrar ? "Toca otra vez para borrar" : "Borrar"}
          </button>
        )}
        <button type="submit" disabled={enviando} className="boton boton-primario flex-1">
          {enviando ? "Guardando…" : movimiento ? "Guardar cambios" : "Agregar movimiento"}
        </button>
      </div>
    </form>
  );
}
