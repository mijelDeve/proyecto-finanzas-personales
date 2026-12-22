"use client";

import { useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { leerHojaAhoraAccion, type EstadoLecturaHoja } from "./acciones-hoja";

export function LeerHojaAhora() {
  const [estado, setEstado] = useState<EstadoLecturaHoja | null>(null);
  const [leyendo, leer] = useTransition();
  return (
    <div className="space-y-3">
      <button type="button" disabled={leyendo} onClick={() => leer(async () => setEstado(await leerHojaAhoraAccion()))} className="boton boton-primario w-full">
        <RefreshCw size={16} className={leyendo ? "animate-spin" : ""} aria-hidden /> {leyendo ? "Leyendo la hoja…" : "Leer la hoja ahora"}
      </button>
      {estado && (
        <p role={estado.estado === "error" ? "alert" : "status"} className={`rounded-xl px-3.5 py-2.5 text-[14px] ${estado.estado === "error" ? "bg-mal-suave text-mal" : "bg-bien-suave text-bien"}`}>
          {estado.mensaje}
        </p>
      )}
    </div>
  );
}
