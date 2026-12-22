"use client";

import { useActionState, useState, useTransition } from "react";
import { ExternalLink, RefreshCw, Unplug } from "lucide-react";
import {
  conectarGmailAccion, desconectarGmailAccion, iniciarConexionAccion, sincronizarAhoraAccion, type EstadoAccionCorreo,
} from "./acciones-correo";

export function PasosConexion() {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preparando, iniciar] = useTransition();
  const [estado, enviar, conectando] = useActionState<EstadoAccionCorreo, FormData>(conectarGmailAccion, { estado: "inicial", marca: 0 });

  return (
    <div className="panel space-y-5 p-4 md:p-5">
      <ol className="space-y-5">
        <li className="flex gap-3">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-tinta text-[13px] font-semibold text-papel">1</span>
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-[15px] font-semibold">Autoriza la lectura en Google</p>
            <p className="text-[13.5px] leading-snug text-tinta-2">
              Se abre Google en otra pestaña. Elige tu cuenta y acepta el permiso de <b>solo lectura</b> de Gmail.
              Si aparece “Google no verificó esta app”, toca <i>Configuración avanzada → Ir a … (no seguro)</i>: es tu propia app.
            </p>
            <button
              type="button" disabled={preparando}
              onClick={() => iniciar(async () => {
                setError(null);
                const r = await iniciarConexionAccion();
                if (r.error) return setError(r.error);
                setUrl(r.url!);
                window.open(r.url, "_blank", "noopener");
              })}
              className="boton boton-primario boton-chico"
            >
              <ExternalLink size={15} aria-hidden /> {preparando ? "Preparando…" : "Autorizar en Google"}
            </button>
            {url && (
              <p className="text-[12.5px] text-tinta-3">
                ¿No se abrió? <a href={url} target="_blank" rel="noopener noreferrer" className="font-medium text-azul">Abre este enlace</a>.
              </p>
            )}
            {error && <p role="alert" className="rounded-xl bg-mal-suave px-3 py-2 text-[13.5px] text-mal">{error}</p>}
          </div>
        </li>
        <li className="flex gap-3">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-tinta text-[13px] font-semibold text-papel">2</span>
          <form action={enviar} className="min-w-0 flex-1 space-y-2">
            <label htmlFor="direccion" className="block text-[15px] font-semibold">Pega la dirección a la que te llevó Google</label>
            <p className="text-[13.5px] leading-snug text-tinta-2">
              Al aceptar, el navegador intenta abrir <code>127.0.0.1:8765</code> y muestra un error: es normal.
              Copia toda la dirección de la barra (empieza con <code>http://127.0.0.1:8765/?state=…</code>) y pégala aquí.
            </p>
            <input id="direccion" name="direccion" required autoComplete="off" placeholder="http://127.0.0.1:8765/?state=…&code=…" className="campo text-[14px] text-tinta" />
            <button type="submit" disabled={conectando} className="boton boton-primario boton-chico">
              {conectando ? "Conectando…" : "Conectar Gmail"}
            </button>
            {estado.estado === "error" && <p role="alert" className="rounded-xl bg-mal-suave px-3 py-2 text-[13.5px] text-mal">{estado.mensaje}</p>}
            {estado.estado === "ok" && <p className="rounded-xl bg-bien-suave px-3 py-2 text-[13.5px] text-bien">{estado.mensaje}</p>}
          </form>
        </li>
      </ol>
    </div>
  );
}

export function AccionesConectado() {
  const [estado, setEstado] = useState<EstadoAccionCorreo | null>(null);
  const [leyendo, leer] = useTransition();
  const [confirmar, setConfirmar] = useState(false);
  const [desconectando, desconectar] = useTransition();

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={leyendo} onClick={() => leer(async () => setEstado(await sincronizarAhoraAccion()))} className="boton boton-primario flex-1">
          <RefreshCw size={16} className={leyendo ? "animate-spin" : ""} aria-hidden /> {leyendo ? "Leyendo el correo…" : "Leer correo ahora"}
        </button>
        <button
          type="button" disabled={desconectando}
          onClick={() => (confirmar ? desconectar(() => desconectarGmailAccion()) : setConfirmar(true))}
          className={`boton ${confirmar ? "boton-peligro" : "boton-suave"}`}
        >
          <Unplug size={16} aria-hidden /> {confirmar ? "Toca otra vez para desconectar" : "Desconectar"}
        </button>
      </div>
      {estado && (
        <p role={estado.estado === "error" ? "alert" : "status"} className={`rounded-xl px-3.5 py-2.5 text-[14px] ${estado.estado === "error" ? "bg-mal-suave text-mal" : "bg-bien-suave text-bien"}`}>
          {estado.mensaje}
        </p>
      )}
    </div>
  );
}
