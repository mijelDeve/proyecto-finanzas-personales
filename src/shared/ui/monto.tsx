import { formatearSoles } from "@/shared/domain/formato";

interface Props {
  valor: number;
  cortos?: boolean;
  signo?: boolean;
  /** Pinta verde/rojo según el signo. */
  conColor?: boolean;
  className?: string;
}

export function Monto({ valor, cortos, signo, conColor, className = "" }: Props) {
  const color = conColor ? (valor < 0 ? "text-mal" : valor > 0 ? "text-bien" : "") : "";
  return <span className={`cifra ${color} ${className}`}>{formatearSoles(valor, { cortos, signo })}</span>;
}
