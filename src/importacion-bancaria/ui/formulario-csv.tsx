"use client";

import { useRef, useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, Copy, FileSpreadsheet, Info, Upload } from "lucide-react";
import { formatearFechaCorta, formatearSoles } from "@/shared/domain/formato";
import type { FilaRevisada, RevisionCsv } from "../application/importar-archivo-csv";
import { confirmarCsvAccion, revisarCsvAccion } from "./acciones";

const VISIBLES = 40;

function FilaMovimiento({ f }: { f: FilaRevisada }) {
  return (
    <li className="flex items-baseline justify-between gap-3 py-2.5 text-[14px]">
      <span className="min-w-0">
        <span className="block truncate font-medium">{f.comercio}</span>
        <span className="block truncate text-[12.5px] text-tinta-3">
          {f.fecha && formatearFechaCorta(f.fecha)} · {f.hora} · {f.categoria ?? "categoría automática"}
          {f.cuenta === false ? " · No cuenta" : ""}
        </span>
        {f.ajustes.length > 0 && <span className="block text-[12.5px] text-azul">{f.ajustes.join(" · ")}</span>}
      </span>
      <span className={`cifra shrink-0 font-semibold ${(f.monto ?? 0) < 0 ? "text-bien" : ""}`}>{(f.monto ?? 0) < 0 ? `+${formatearSoles(-(f.monto ?? 0))}` : formatearSoles(f.monto ?? 0)}</span>
    </li>
  );
}

export function FormularioCsv() {
  const entrada = useRef<HTMLInputElement>(null);
  const [archivo, setArchivo] = useState<{ nombre: string; texto: string } | null>(null);
  const [revision, setRevision] = useState<RevisionCsv | null>(null);
  const [resultado, setResultado] = useState<RevisionCsv | null>(null);
  const [verTodas, setVerTodas] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, iniciar] = useTransition();

  function reiniciar() {
    setArchivo(null);
    setRevision(null);
    setResultado(null);
    setVerTodas(false);
    setError(null);
    if (entrada.current) entrada.current.value = "";
  }

  async function elegir(lista: FileList | null) {
    const elegido = lista?.[0];
    if (!elegido) return;
    reiniciar();
    if (elegido.size > 2_000_000) return setError("El archivo pesa más de 2 MB.");
    const texto = await elegido.text();
    setArchivo({ nombre: elegido.name, texto });
    iniciar(async () => {
      try {
        setRevision(await revisarCsvAccion(texto));
      } catch {
        setError("No se pudo revisar el archivo. Intenta otra vez.");
      }
    });
  }

  function importar() {
    if (!archivo) return;
    iniciar(async () => {
      try {
        const r = await confirmarCsvAccion(archivo.texto);
        setResultado(r);
        setRevision(null);
      } catch {
        setError("No se pudo importar. No se guardó nada.");
      }
    });
  }

  const nuevas = revision?.filas.filter((f) => f.estado === "nueva") ?? [];
  const repetidas = revision?.filas.filter((f) => f.estado === "repetida") ?? [];
  const conError = revision?.filas.filter((f) => f.estado === "error") ?? [];

  return (
    <div className="space-y-4">
      <div className="panel p-4 md:p-5">
        <input
          ref={entrada} id="archivo-csv" type="file" accept=".csv,text/csv"
          className="sr-only" onChange={(e) => elegir(e.target.files)}
        />
        <label
          htmlFor="archivo-csv"
          className="presionable flex cursor-pointer flex-col items-center gap-2 rounded-2xl border border-dashed border-linea px-4 py-8 text-center"
        >
          {archivo ? <FileSpreadsheet size={26} className="text-azul" aria-hidden /> : <Upload size={26} className="text-tinta-3" aria-hidden />}
          <span className="text-[15px] font-semibold">{archivo ? archivo.nombre : "Elegir archivo CSV"}</span>
          <span className="text-[13px] text-tinta-3">{archivo ? "Toca para elegir otro" : "Exportado de la hoja “Movimientos”"}</span>
        </label>
        <p className="mt-3 text-[13px] leading-snug text-tinta-3">
          Columnas: <code className="break-all text-tinta-2">fecha,hora,tipo,comercio,categoria,monto,cuenta_presupuesto,nota</code>.
          Primero ves qué entra; no se guarda nada hasta que confirmes. Se respetan tu categoría, tu “Sí/No” y tu nota.
        </p>
      </div>

      {ocupado && !revision && !resultado && (
        <p className="panel px-4 py-3 text-[14px] text-tinta-2" aria-live="polite">Revisando el archivo…</p>
      )}
      {error && <p role="alert" className="rounded-xl bg-mal-suave px-4 py-3 text-[14px] text-mal">{error}</p>}

      {revision && revision.errores.length > 0 && (
        <div role="alert" className="rounded-xl bg-mal-suave px-4 py-3 text-[14px] text-mal">
          {revision.errores.map((e) => <p key={e}>{e}</p>)}
        </div>
      )}

      {revision && revision.errores.length === 0 && (
        <section aria-live="polite" className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {[
              { n: revision.nuevas, t: "Nuevas", c: "bg-bien-suave text-bien" },
              { n: revision.repetidas, t: "Ya existen", c: "bg-hundido text-tinta-2" },
              { n: revision.conError, t: "Con error", c: revision.conError ? "bg-mal-suave text-mal" : "bg-hundido text-tinta-2" },
            ].map(({ n, t, c }) => (
              <div key={t} className={`rounded-2xl px-3 py-3 ${c}`}>
                <p className="cifra text-[22px] font-semibold leading-none">{n}</p>
                <p className="mt-1 text-[12.5px] font-medium">{t}</p>
              </div>
            ))}
          </div>

          {conError.length > 0 && (
            <div className="panel p-4">
              <p className="flex items-center gap-2 text-[14px] font-semibold">
                <AlertCircle size={16} className="text-mal" aria-hidden /> No se importan
              </p>
              <ul className="mt-2 space-y-2">
                {conError.map((f) => (
                  <li key={f.linea} className="text-[13.5px]">
                    <span className="font-medium">Línea {f.linea}:</span> {f.motivo}
                    {f.comercio && <span className="block truncate text-tinta-3">{f.comercio}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {repetidas.length > 0 && (
            <details className="panel p-4">
              <summary className="flex cursor-pointer items-center gap-2 text-[14px] font-semibold">
                <Copy size={16} className="text-tinta-3" aria-hidden /> {repetidas.length} ya estaban (misma fecha, hora y monto)
              </summary>
              <ul className="mt-2 divide-y divide-linea">{repetidas.map((f) => <FilaMovimiento key={f.linea} f={f} />)}</ul>
            </details>
          )}

          {nuevas.length > 0 && (
            <div className="panel p-4">
              <p className="flex items-center gap-2 text-[14px] font-semibold">
                <Info size={16} className="text-azul" aria-hidden /> Se agregarán
                {nuevas.some((f) => f.ajustes.length) && (
                  <span className="text-[12.5px] font-normal text-tinta-3">· en azul, lo que se ajustó</span>
                )}
              </p>
              <ul className="mt-1 divide-y divide-linea">
                {[...nuevas.filter((f) => f.ajustes.length), ...nuevas.filter((f) => !f.ajustes.length)]
                  .slice(0, verTodas ? undefined : VISIBLES)
                  .map((f) => <FilaMovimiento key={f.linea} f={f} />)}
              </ul>
              {!verTodas && nuevas.length > VISIBLES && (
                <button type="button" onClick={() => setVerTodas(true)} className="mt-2 text-[14px] font-medium text-azul">
                  Ver las {nuevas.length - VISIBLES} restantes
                </button>
              )}
            </div>
          )}

          <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] z-10 flex gap-2 md:bottom-6">
            <button type="button" onClick={reiniciar} className="boton boton-suave">Cancelar</button>
            <button
              type="button" onClick={importar} disabled={ocupado || revision.nuevas === 0}
              className="boton boton-primario flex-1 shadow-[0_8px_24px_rgb(0_0_0/0.14)]"
            >
              {ocupado ? "Importando…" : revision.nuevas === 0 ? "No hay nada nuevo" : `Importar ${revision.nuevas} ${revision.nuevas === 1 ? "movimiento" : "movimientos"}`}
            </button>
          </div>
        </section>
      )}

      {resultado && (
        <div className="panel p-4" aria-live="polite">
          <p className="flex items-center gap-2 text-[15px] font-semibold">
            <CheckCircle2 size={18} className="text-bien" aria-hidden />
            Se agregaron {resultado.agregadas} {resultado.agregadas === 1 ? "movimiento" : "movimientos"}
          </p>
          <p className="mt-1 text-[14px] text-tinta-2">
            {resultado.repetidas > 0 && `${resultado.repetidas} ya existían. `}
            {resultado.conError > 0 && `${resultado.conError} con error no se importaron.`}
          </p>
          <button type="button" onClick={reiniciar} className="boton boton-suave boton-chico mt-3">Importar otro archivo</button>
        </div>
      )}
    </div>
  );
}
