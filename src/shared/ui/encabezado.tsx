import type { ReactNode } from "react";
import { SelectorSistemas } from "./selector-sistemas";

interface Props {
  titulo: string;
  subtitulo?: ReactNode;
  accion?: ReactNode;
}

export function Encabezado({ titulo, subtitulo, accion }: Props) {
  return (
    <div className="flex items-end justify-between gap-4 pb-5 pt-6 md:pt-10">
      <div className="min-w-0">
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em] md:text-[34px]">{titulo}</h1>
        {subtitulo && <p className="mt-1 text-[15px] text-tinta-2">{subtitulo}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {accion}
        {/* En escritorio está en la barra superior */}
        <SelectorSistemas className="-mr-2 md:hidden" />
      </div>
    </div>
  );
}
