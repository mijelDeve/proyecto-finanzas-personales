import type { TipoMovimiento } from "./movimiento";

export const CATEGORIAS = [
  "Comida",
  "Transporte",
  "Supermercado",
  "Tiendas de conveniencia",
  "Salud y farmacia",
  "Suscripciones",
  "Compras online",
  "Mascotas",
  "Alojamiento",
  "Transferencias a personas",
  "Servicios",
  "Cigarros",
  "Regalo",
  "Pago de deuda",
  "Transferencia propia",
  "Otros",
] as const;
export type Categoria = (typeof CATEGORIAS)[number];

/** Tabla de la sección 3: comercio → categoría. El orden importa: gana la primera que coincide. */
const REGLAS: ReadonlyArray<{ categoria: Categoria; patron: RegExp }> = [
  { categoria: "Transporte", patron: /\b(uber|cabify|didi|indrive(r)?|taxi|beat)\b/i },
  { categoria: "Tiendas de conveniencia", patron: /\b(tambo|oxxo|t2108|listo!?|repshop|mimarket)\b/i },
  { categoria: "Supermercado", patron: /\b(mass|plaza\s*vea|tottus|metro|wong|vivanda|makro|spsa|cencosud)\b/i },
  { categoria: "Salud y farmacia", patron: /\b(apotek|inkafarma|mifarma|botica|farmacia|cl[ií]nica)\w*/i },
  { categoria: "Suscripciones", patron: /\b(apple|itunes|icloud|spotify|netflix|google|youtube|disney|hbo|max\.com|prime\s*video|chatgpt|openai)\b/i },
  { categoria: "Compras online", patron: /\b(temu|mercado\s*libre|mercadolibre|mercadopago|falabella\.com|aliexpress|amazon|shein)\b/i },
  { categoria: "Mascotas", patron: /\b(pet\s*shop|petshop|superpet|veterinari\w*|pet\s*center)\b/i },
  { categoria: "Alojamiento", patron: /\b(hotel\w*|hostal|asturias\s+business|airbnb|booking)\b/i },
  { categoria: "Servicios", patron: /\b(claro|movistar|entel|bitel|win|wow|internet|fibra|luz\s+del\s+sur|enel|sedapal|c[aá]lidda)\b/i },
  {
    categoria: "Comida",
    patron: /\b(restaurant\w*|rest\.|rappi|pedidos\s*ya|pedidosya|delivery|kfc|mc\s*donald'?s|bembos|pizza\w*|chifa|caf[eé]|starbucks|norky'?s|pardos|poller[ií]a|cevicher[ií]a|burger|popeyes|dunkin|juan\s+valdez|tanta|la\s+lucha)\b/i,
  },
];

export function categorizar(comercio: string, tipo: TipoMovimiento): Categoria {
  const regla = REGLAS.find((r) => r.patron.test(comercio));
  if (regla) return regla.categoria;
  if (tipo === "Plin/Yape" || tipo === "Plin con tarjeta") return "Transferencias a personas";
  return "Otros";
}

/** Nombres alternativos que se aceptan al importar (sin tildes ni mayúsculas). */
const ALIAS: Record<string, Categoria> = {
  mascota: "Mascotas",
  regalos: "Regalo",
  transferencia: "Transferencias a personas",
  "transferencia a personas": "Transferencias a personas",
  "transferencias propias": "Transferencia propia",
  "salud": "Salud y farmacia",
  "farmacia": "Salud y farmacia",
  "suscripcion": "Suscripciones",
  "servicio": "Servicios",
};

function sinTildes(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
}

/** Busca la categoría por nombre, sin importar mayúsculas ni tildes. */
export function buscarCategoria(nombre: string): Categoria | null {
  const buscado = sinTildes(nombre);
  if (!buscado) return null;
  return CATEGORIAS.find((c) => sinTildes(c) === buscado) ?? ALIAS[buscado] ?? null;
}
