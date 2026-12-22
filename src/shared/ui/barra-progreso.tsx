interface Props {
  /** 0 a 1 (se recorta). */
  valor: number;
  etiqueta: string;
  tono?: "normal" | "alerta" | "bien";
}

export function BarraProgreso({ valor, etiqueta, tono = "normal" }: Props) {
  const ancho = Math.max(0, Math.min(1, valor)) * 100;
  const color = tono === "alerta" ? "bg-mal" : tono === "bien" ? "bg-bien" : "bg-serie";
  return (
    <div
      role="meter"
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ancho)}
      className="h-2 w-full overflow-hidden rounded-full bg-hundido"
    >
      <div className={`h-full rounded-full ${color}`} style={{ width: `${ancho}%` }} />
    </div>
  );
}
