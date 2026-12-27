"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { Check, CreditCard, Plus, Trash2 } from "lucide-react";
import { interpretarMonto } from "@/shared/domain/dinero";
import { formatearDiaMes, formatearSoles } from "@/shared/domain/formato";
import { FilaDato } from "@/shared/ui/fila-dato";
import { calcularPlan, type DatosCalculados, type PlanMensual } from "../domain/plan-mensual";
import type { CicloTarjeta } from "../domain/corte-tarjeta";
import { guardarPlanAccion, type EstadoGuardado } from "./acciones";
import { CampoMonto } from "./campo-monto";

interface Props {
  plan: PlanMensual;
  datos: DatosCalculados;
  /** Compras que entran en el corte de este mes. */
  ciclo: CicloTarjeta;
  nombreAnterior: string | null;
  hoy: string;
}

interface PagoEnEdicion {
  id: string;
  concepto: string;
  monto: string;
  enTarjeta: boolean;
  palabrasClave: string;
}

const texto = (n: number) => (n === 0 ? "" : String(n));
const numero = (t: string) => {
  const n = interpretarMonto(t);
  return Number.isFinite(n) ? n : 0;
};

function Seccion({ titulo, children, id }: { titulo: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="panel scroll-mt-20 p-4 md:p-5">
      <h2 className="titulo-seccion mb-3">{titulo}</h2>
      {children}
    </section>
  );
}

export function FormularioPlan({ plan, datos, ciclo, nombreAnterior, hoy }: Props) {
  const [estado, enviar, guardando] = useActionState<EstadoGuardado, FormData>(guardarPlanAccion, { estado: "inicial", marca: 0 });
  const [cambios, setCambios] = useState(false);

  const [sueldo, setSueldo] = useState(texto(plan.sueldo));
  const [otros, setOtros] = useState(texto(plan.otrosIngresos));
  const [pagos, setPagos] = useState<PagoEnEdicion[]>(
    plan.pagosFijos.map((p) => ({ ...p, monto: texto(p.monto), palabrasClave: p.palabrasClave.join(", ") })),
  );
  const [pasajeDia, setPasajeDia] = useState(texto(plan.pasajesCostoDia));
  const [pasajeDias, setPasajeDias] = useState(texto(plan.pasajesDias));
  const [deuda, setDeuda] = useState(plan.deudaAnterior === null ? "" : String(plan.deudaAnterior));
  const [estimado, setEstimado] = useState(texto(plan.gastoEstimado));
  const [extras, setExtras] = useState(texto(plan.gastosExtra));
  const [inicio, setInicio] = useState(plan.inicioPeriodo);
  const [fin, setFin] = useState(plan.finPeriodo);
  const [consumido, setConsumido] = useState(texto(plan.tarjeta.consumidoSegunBanco));
  const [desde, setDesde] = useState(plan.tarjeta.gastosDesde ?? "");
  const [corte, setCorte] = useState(plan.tarjeta.fechaCorte ?? "");
  const [ahorroReal, setAhorroReal] = useState(plan.ahorroReal === null ? "" : String(plan.ahorroReal));
  const [notas, setNotas] = useState(plan.notas);

  useEffect(() => {
    if (estado.estado === "ok") setCambios(false);
  }, [estado]);

  const editar = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setCambios(true);
  };

  const borrador: PlanMensual = useMemo(
    () => ({
      ...plan,
      sueldo: numero(sueldo),
      otrosIngresos: numero(otros),
      pagosFijos: pagos.map((p) => ({
        id: p.id,
        concepto: p.concepto,
        monto: numero(p.monto),
        enTarjeta: p.enTarjeta,
        palabrasClave: p.palabrasClave.split(",").map((s) => s.trim()).filter(Boolean),
      })),
      pasajesCostoDia: numero(pasajeDia),
      pasajesDias: Math.round(numero(pasajeDias)),
      deudaAnterior: deuda.trim() === "" ? null : numero(deuda),
      gastoEstimado: numero(estimado),
      gastosExtra: numero(extras),
      inicioPeriodo: inicio,
      finPeriodo: fin,
      tarjeta: { consumidoSegunBanco: numero(consumido), gastosDesde: desde || null, fechaCorte: corte || null },
      ahorroReal: ahorroReal.trim() === "" ? null : numero(ahorroReal),
      notas,
    }),
    [plan, sueldo, otros, pagos, pasajeDia, pasajeDias, deuda, estimado, extras, inicio, fin, consumido, desde, corte, ahorroReal, notas],
  );

  const r = calcularPlan(borrador, datos, hoy);
  const fechasCambiaron = inicio !== plan.inicioPeriodo || fin !== plan.finPeriodo || desde !== (plan.tarjeta.gastosDesde ?? "") || corte !== (plan.tarjeta.fechaCorte ?? "");

  const actualizarPago = (i: number, cambio: Partial<PagoEnEdicion>) =>
    editar(setPagos)(pagos.map((p, j) => (j === i ? { ...p, ...cambio } : p)));

  return (
    <form action={enviar} className="grid gap-4 md:grid-cols-[minmax(0,1fr)_340px] md:items-start">
      <input type="hidden" name="plan" value={JSON.stringify(borrador)} />

      {/* Resultados: arriba en móvil, columna fija a la derecha en escritorio */}
      <div className="space-y-4 md:sticky md:top-20 md:order-2">
        <section className="panel p-4 md:p-5" aria-label="Resultado del mes">
          <h2 className="titulo-seccion mb-1">Resultado</h2>
          <div className="divide-y divide-linea">
            <FilaDato etiqueta="Ingresos" valor={formatearSoles(r.totalIngresos)} />
            <FilaDato etiqueta="(−) Pagos fijos" valor={formatearSoles(r.totalPagosFijos)} />
            {r.deudaAnterior > 0 && (
              <FilaDato
                etiqueta="(−) Deuda"
                nota={r.deudaEsManual ? "La escribiste tú" : `Lo que faltó en ${nombreAnterior}`}
                valor={formatearSoles(r.deudaAnterior)}
              />
            )}
            <FilaDato
              etiqueta="(−) Gasto mensual"
              nota={r.gastado > borrador.gastoEstimado ? "Lo gastado supera lo estimado" : "Lo mayor entre estimado y gastado"}
              valor={formatearSoles(r.gastoMensualAplicado)}
            />
            {borrador.gastosExtra > 0 && <FilaDato etiqueta="(−) Gastos extra" valor={formatearSoles(borrador.gastosExtra)} />}
            <FilaDato etiqueta="Te sobraría" fuerte resaltado valor={formatearSoles(r.teSobraria)} />
          </div>
        </section>

        <section className="panel p-4 md:p-5" aria-label="Gasto del mes">
          <h2 className="titulo-seccion mb-1">Gasto del mes</h2>
          <div className="divide-y divide-linea">
            <FilaDato etiqueta="Gastado en el mes" nota="Movimientos con “Sí” en el periodo" valor={formatearSoles(r.gastado)} />
            <FilaDato etiqueta={r.teQueda < 0 ? "Te pasaste por" : "Te queda"} fuerte resaltado valor={formatearSoles(Math.abs(r.teQueda))} />
            <FilaDato etiqueta="Días que faltan" valor={r.diasQueFaltan} />
            <FilaDato etiqueta="Puedes gastar por día" fuerte resaltado valor={formatearSoles(r.puedesGastarPorDia)} />
          </div>
        </section>

        <div className="hidden md:block">
          <BotonGuardar cambios={cambios} guardando={guardando} estado={estado} fechasCambiaron={fechasCambiaron} />
        </div>
      </div>

      <div className="space-y-4 md:order-1">
        <Seccion titulo="Ingresos">
          <div className="grid grid-cols-2 gap-3">
            <CampoMonto id="sueldo" etiqueta="Sueldo" valor={sueldo} alCambiar={editar(setSueldo)} />
            <CampoMonto id="otros" etiqueta="Otros ingresos" valor={otros} alCambiar={editar(setOtros)} nota="Grati, bono…" />
          </div>
          <FilaDato etiqueta="Total ingresos" valor={formatearSoles(r.totalIngresos)} />
        </Seccion>

        <Seccion titulo="Pagos fijos">
          <ul className="space-y-3">
            {pagos.map((p, i) => (
              <li key={p.id} className="rounded-2xl bg-hundido/60 p-3">
                <div className="flex gap-2">
                  <input
                    aria-label="Concepto" value={p.concepto} placeholder="Concepto"
                    onChange={(e) => actualizarPago(i, { concepto: e.target.value })}
                    className="campo h-11 flex-1 bg-superficie text-tinta"
                  />
                  <input
                    aria-label={`Monto de ${p.concepto || "pago fijo"}`} inputMode="decimal" value={p.monto} placeholder="0"
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => actualizarPago(i, { monto: e.target.value })}
                    className="campo h-11 w-28 bg-superficie text-right"
                  />
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button" aria-pressed={p.enTarjeta}
                    onClick={() => actualizarPago(i, { enTarjeta: !p.enTarjeta })}
                    className="chip h-8 border border-linea bg-superficie px-3 text-[12.5px] text-tinta-2 transition-colors duration-150 aria-pressed:border-azul aria-pressed:text-azul"
                  >
                    {p.enTarjeta ? <Check size={14} aria-hidden /> : <CreditCard size={14} aria-hidden />} En la tarjeta
                  </button>
                  <input
                    aria-label="Palabras del comercio que lo confirman" value={p.palabrasClave} placeholder="Comercio que lo confirma (claro, gym…)"
                    onChange={(e) => actualizarPago(i, { palabrasClave: e.target.value })}
                    className="campo h-8 flex-1 rounded-full bg-superficie px-3 text-[13px]"
                  />
                  <button
                    type="button" aria-label={`Quitar ${p.concepto}`}
                    onClick={() => editar(setPagos)(pagos.filter((_, j) => j !== i))}
                    className="boton boton-suave size-8 shrink-0 px-0"
                  >
                    <Trash2 size={15} aria-hidden />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => editar(setPagos)([...pagos, { id: `nuevo-${Date.now()}`, concepto: "", monto: "", enTarjeta: false, palabrasClave: "" }])}
            className="boton boton-suave boton-chico mt-3"
          >
            <Plus size={16} aria-hidden /> Agregar pago fijo
          </button>

          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-linea pt-4">
            <CampoMonto id="pasaje-dia" etiqueta="Pasajes por día" valor={pasajeDia} alCambiar={editar(setPasajeDia)} />
            <CampoMonto id="pasaje-dias" etiqueta="Días al mes" valor={pasajeDias} alCambiar={editar(setPasajeDias)} sufijo="días" entero />
          </div>
          <div className="mt-2 divide-y divide-linea">
            <FilaDato etiqueta="Pasajes del mes" valor={formatearSoles(r.pasajesDelMes)} />
            <FilaDato etiqueta="Total pagos fijos" fuerte valor={formatearSoles(r.totalPagosFijos)} />
          </div>
        </Seccion>

        <Seccion titulo="Gasto y deuda">
          <div className="grid gap-3 sm:grid-cols-3">
            <CampoMonto id="estimado" etiqueta="Gasto mensual estimado" valor={estimado} alCambiar={editar(setEstimado)} nota="Comida, salidas, compras" />
            <CampoMonto id="deuda" etiqueta="Deuda del mes anterior" valor={deuda} alCambiar={editar(setDeuda)}
              siVacio={String(datos.deudaArrastrada)} nota="Vacío = lo que faltó el mes anterior" />
            <CampoMonto id="extras" etiqueta="Gastos extra" valor={extras} alCambiar={editar(setExtras)} nota="No salen del gasto mensual" />
          </div>
        </Seccion>

        <Seccion titulo="Periodo">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="inicio" className="etiqueta">Inicio</label>
              <input id="inicio" type="date" value={inicio} onChange={(e) => editar(setInicio)(e.target.value)} className="campo" />
            </div>
            <div>
              <label htmlFor="fin" className="etiqueta">Fin</label>
              <input id="fin" type="date" value={fin} onChange={(e) => editar(setFin)(e.target.value)} className="campo" />
            </div>
          </div>
        </Seccion>

        <Seccion titulo="Estado de cuenta de la tarjeta" id="tarjeta">
          <div className="grid gap-3 sm:grid-cols-3">
            <CampoMonto id="consumido" etiqueta="Consumido según Interbank" valor={consumido} alCambiar={editar(setConsumido)} nota="Cópialo de la app" />
            <div>
              <label htmlFor="desde" className="etiqueta">Gastos nuevos desde</label>
              <input id="desde" type="date" value={desde} onChange={(e) => editar(setDesde)(e.target.value)} className="campo" />
            </div>
            <div>
              <label htmlFor="corte" className="etiqueta">Fecha de corte</label>
              <input id="corte" type="date" value={corte} onChange={(e) => editar(setCorte)(e.target.value)} className="campo" />
              <p className="mt-1 text-[12.5px] text-tinta-3">Solo este mes. El día habitual se cambia en Meses.</p>
            </div>
          </div>
          <div className="mt-2 divide-y divide-linea">
            <FilaDato
              etiqueta={r.tarjeta.esAutomatica ? "Compras del ciclo" : "Gastos nuevos hasta el corte"}
              nota={r.tarjeta.esAutomatica
                ? `Tus movimientos con tarjeta del ${formatearDiaMes(ciclo.desde)} al ${formatearDiaMes(ciclo.hasta)}`
                : desde ? `Del ${formatearDiaMes(desde)} al ${formatearDiaMes(corte || ciclo.hasta)}` : "Elige desde qué fecha sumar"}
              valor={formatearSoles(r.tarjeta.gastosNuevos)}
            />
            <FilaDato etiqueta="Total a pagar de la tarjeta" fuerte resaltado valor={formatearSoles(r.tarjeta.total)} />
            <FilaDato
              etiqueta="Te queda en efectivo"
              nota="Ingresos − tarjeta − pagos fijos fuera de la tarjeta − pasajes − deuda"
              fuerte
              valor={formatearSoles(r.efectivoTrasPagos)}
            />
          </div>
        </Seccion>

        <Seccion titulo="Cierre del mes">
          <CampoMonto
            id="ahorro-real" etiqueta="Plata real que juntaste" valor={ahorroReal} alCambiar={editar(setAhorroReal)}
            nota="Lo que quedó del sueldo después de pagar todo. Si lo dejas vacío se usa “Te sobraría”."
          />
          <div className="mt-3">
            <label htmlFor="notas" className="etiqueta">Notas</label>
            <textarea id="notas" rows={3} value={notas} onChange={(e) => editar(setNotas)(e.target.value)} className="campo text-tinta" />
          </div>
        </Seccion>
      </div>

      {/* Guardar: barra fija sobre la navegación en móvil */}
      {(cambios || guardando || estado.estado === "error") && (
        <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] z-10 md:hidden">
          <BotonGuardar cambios={cambios} guardando={guardando} estado={estado} fechasCambiaron={fechasCambiaron} />
        </div>
      )}
    </form>
  );
}

function BotonGuardar({ cambios, guardando, estado, fechasCambiaron }: { cambios: boolean; guardando: boolean; estado: EstadoGuardado; fechasCambiaron: boolean }) {
  return (
    <div className="space-y-2">
      {estado.estado === "error" && <p role="alert" className="rounded-xl bg-mal-suave px-3.5 py-2.5 text-[14px] text-mal">{estado.mensaje}</p>}
      {cambios && fechasCambiaron && (
        <p className="rounded-xl bg-resaltador-suave px-3.5 py-2 text-[13px] text-tinta-2">Cambiaste fechas: lo gastado se recalcula al guardar.</p>
      )}
      <button
        type="submit"
        disabled={guardando || !cambios}
        className="boton boton-primario w-full shadow-[0_8px_24px_rgb(0_0_0/0.14)] md:shadow-none"
      >
        {guardando ? "Guardando…" : cambios ? "Guardar cambios" : estado.estado === "ok" ? "Guardado" : "Sin cambios"}
      </button>
    </div>
  );
}
