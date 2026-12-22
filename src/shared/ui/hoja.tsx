"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

interface Props {
  abierta: boolean;
  alCerrar: () => void;
  titulo: string;
  children: ReactNode;
}

/** Hoja inferior en móvil y diálogo centrado en escritorio, sobre <dialog> nativo. */
export function Hoja({ abierta, alCerrar, titulo, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    if (abierta && !dialogo.open) dialogo.showModal();
    if (!abierta && dialogo.open) dialogo.close();
  }, [abierta]);

  return (
    <dialog
      ref={ref}
      className="hoja"
      aria-label={titulo}
      onClose={alCerrar}
      onClick={(e) => {
        if (e.target === e.currentTarget) alCerrar();
      }}
    >
      <div className="flex max-h-[92dvh] flex-col">
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-linea md:hidden" aria-hidden />
        <div className="flex items-center justify-between px-5 pb-2 pt-3">
          <h2 className="text-[17px] font-semibold tracking-tight">{titulo}</h2>
          <button type="button" onClick={alCerrar} className="boton boton-suave size-9 px-0" aria-label="Cerrar">
            <X size={18} aria-hidden />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-[calc(20px+env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </dialog>
  );
}
