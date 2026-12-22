import type { ReactNode } from "react";

interface Props {
  etiqueta: ReactNode;
  valor: ReactNode;
  nota?: ReactNode;
  fuerte?: boolean;
  resaltado?: boolean;
}

/** Fila concepto · monto · nota, como las columnas A, B y C de la hoja. */
export function FilaDato({ etiqueta, valor, nota, fuerte, resaltado }: Props) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <div className={`text-[15px] ${fuerte ? "font-semibold" : "text-tinta-2"}`}>{etiqueta}</div>
        {nota && <div className="mt-0.5 text-[12.5px] text-tinta-3">{nota}</div>}
      </div>
      <div className={`cifra shrink-0 text-right text-[15px] ${fuerte ? "font-semibold" : ""}`}>
        {resaltado ? <span className="resaltado">{valor}</span> : valor}
      </div>
    </div>
  );
}
