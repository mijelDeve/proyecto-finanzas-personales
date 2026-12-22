import {
  ArrowLeftRight, Bus, Car, CircleEllipsis, Cat, Cigarette, Gift, HandCoins, Hotel, Pill, Repeat, ShoppingBag, ShoppingCart, Store, Users, Utensils, Wifi,
  type LucideIcon,
} from "lucide-react";
import type { Categoria } from "../domain/categoria";

const ICONOS: Record<Categoria, LucideIcon> = {
  Comida: Utensils,
  Transporte: Car,
  Supermercado: ShoppingCart,
  "Tiendas de conveniencia": Store,
  "Salud y farmacia": Pill,
  Suscripciones: Repeat,
  "Compras online": ShoppingBag,
  Mascotas: Cat,
  Alojamiento: Hotel,
  "Transferencias a personas": Users,
  Servicios: Wifi,
  Cigarros: Cigarette,
  Regalo: Gift,
  "Pago de deuda": HandCoins,
  "Transferencia propia": ArrowLeftRight,
  Otros: CircleEllipsis,
};

export function IconoCategoria({ categoria, pasajes }: { categoria: Categoria; pasajes?: boolean }) {
  const Icono = pasajes ? Bus : (ICONOS[categoria] ?? CircleEllipsis);
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-hundido text-tinta-2" aria-hidden>
      <Icono size={18} strokeWidth={1.9} />
    </span>
  );
}
