"use client";

interface Props {
  id: string;
  etiqueta: string;
  valor: string;
  alCambiar: (valor: string) => void;
  nota?: string;
  sufijo?: string;
  entero?: boolean;
  /** Lo que se usa si se deja vacío. */
  siVacio?: string;
}

/** Dato editable (azul). Se guarda como texto para permitir escribir "12," o "1,2". */
export function CampoMonto({ id, etiqueta, valor, alCambiar, nota, sufijo = "S/", entero, siVacio = "0" }: Props) {
  return (
    <div>
      <label htmlFor={id} className="etiqueta">{etiqueta}</label>
      <div className="relative">
        <input
          id={id}
          inputMode={entero ? "numeric" : "decimal"}
          autoComplete="off"
          value={valor}
          placeholder={siVacio}
          onChange={(e) => alCambiar(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          className="campo pr-12 text-right"
        />
        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[13px] text-tinta-3">{sufijo}</span>
      </div>
      {nota && <p className="mt-1 text-[12.5px] text-tinta-3">{nota}</p>}
    </div>
  );
}
