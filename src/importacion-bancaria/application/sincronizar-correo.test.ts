import { describe, expect, it } from "vitest";
import type { DatosMovimiento } from "@/movimientos/domain/movimiento";
import type { MovimientoRepository } from "@/movimientos/domain/movimiento-repository";
import { claveDeDuplicado } from "@/movimientos/domain/movimiento";
import type { CorreoDelBanco, CorreoProcesado, Sincronizacion } from "../domain/correo";
import type { BuzonDeCorreo, RegistroDeCorreos } from "../domain/puertos";
import { ImportarMovimientos } from "./importar-movimientos";
import { SincronizarCorreo } from "./sincronizar-correo";

const correo = (id: string, texto: string, recibido = "2026-12-20T17:20:00Z", asunto = "Aviso"): CorreoDelBanco => ({
  id, recibidoEn: new Date(recibido), asunto, texto,
});

function armar(correos: CorreoDelBanco[], opciones: { existentes?: DatosMovimiento[]; procesados?: string[]; ultima?: Sincronizacion } = {}) {
  const guardados: DatosMovimiento[] = [];
  const bitacora: CorreoProcesado[] = [];
  const vueltas: Array<{ revisados: number; agregados: number; error: string | null }> = [];
  let desdePedido: Date | null = null;
  const repo = {
    clavesExistentes: async () => new Set([...(opciones.existentes ?? []), ...guardados].map(claveDeDuplicado)),
    crearVarios: async (datos: DatosMovimiento[]) => {
      guardados.push(...datos);
      return datos.map((d, i) => ({ ...d, id: `m${guardados.length - datos.length + i}` }));
    },
  } as unknown as MovimientoRepository;
  const buzon: BuzonDeCorreo = { buscar: async (_r, desde) => { desdePedido = desde; return correos; } };
  const registro: RegistroDeCorreos = {
    yaProcesados: async (ids) => new Set(ids.filter((i) => (opciones.procesados ?? []).includes(i) || bitacora.some((b) => b.id === i))),
    guardar: async (c) => { bitacora.push(...c); },
    ultimaSincronizacionExitosa: async () => opciones.ultima ?? null,
    iniciarSincronizacion: async () => 1,
    terminarSincronizacion: async (_id, d) => { vueltas.push(d); },
    conBloqueo: (t) => t(),
    ultimaFechaDeMovimiento: async () => "2026-12-19",
  };
  const contexto = { contextoPara: async () => ({ pasajesEstimados: false, pagosFijos: [{ concepto: "Teléfono", monto: 40, palabrasClave: ["claro"] }] }) };
  const caso = new SincronizarCorreo(buzon, registro, new ImportarMovimientos(repo, contexto, "interbank"), () => new Date("2026-12-21T14:00:00Z"));
  return { caso, guardados, bitacora, vueltas, desde: () => desdePedido };
}

const UBER = `Hola Miguel, realizaste un consumo con tu Tarjeta Interbank Visa Clásica
Comercio: UBER *TRIP
Monto: S/ 6.50
Fecha: 20/12/2026 Hora: 12:15`;
const CLARO = `Realizaste un consumo con tu Tarjeta Interbank Visa Clásica
Comercio: CLARO PERU
Monto: S/ 40.00
Fecha: 19/12/2026 Hora: 09:00`;

describe("SincronizarCorreo", () => {
  it("agrega los avisos nuevos, ignora lo que no cuenta y deja todo en la bitácora", async () => {
    const { caso, guardados, bitacora, vueltas } = armar([
      correo("a", UBER),
      correo("b", CLARO),
      correo("c", "Constancia de pago de tu tarjeta de crédito por S/ 1,000.00"),
      correo("d", "Realizaste un consumo con tu tarjeta Comercio: TAMBO"),
    ]);
    const r = await caso.ejecutar();
    expect(r).toMatchObject({ estado: "listo", revisados: 4, agregados: 2, ignorados: 1, conProblema: 1 });
    expect(guardados.map((g) => [g.comercio, g.cuentaParaPresupuesto])).toEqual([["CLARO PERU", false], ["UBER *TRIP", true]]);
    expect(r.alertas.some((a) => a.includes("pago fijo"))).toBe(true);
    expect(Object.fromEntries(bitacora.map((b) => [b.id, b.resultado]))).toEqual({ a: "agregado", b: "agregado", c: "ignorado", d: "incompleto" });
    expect(bitacora.find((b) => b.id === "a")?.movimientoId).toBe("m1");
    expect(bitacora.find((b) => b.id === "b")?.movimientoId).toBe("m0");
    expect(vueltas).toEqual([{ revisados: 4, agregados: 2, error: null }]);
  });

  it("no vuelve a procesar correos ya leídos y no duplica movimientos que ya estaban", async () => {
    const { caso, guardados, bitacora } = armar([correo("a", UBER), correo("b", CLARO)], {
      procesados: ["a"],
      existentes: [{ fecha: "2026-12-19", hora: "09:00", monto: 40 } as DatosMovimiento],
    });
    const r = await caso.ejecutar();
    expect(r).toMatchObject({ agregados: 0, duplicados: 1 });
    expect(guardados).toHaveLength(0);
    expect(bitacora.map((b) => [b.id, b.resultado])).toEqual([["b", "duplicado"]]);
  });

  it("si el aviso no trae hora usa la de llegada del correo (Lima) y lo anota", async () => {
    const { caso, guardados } = armar([correo("a", "Realizaste un consumo con tu Tarjeta Interbank Comercio: TAMBO Monto: S/ 5.00", "2026-12-20T17:20:00Z")]);
    await caso.ejecutar();
    expect(guardados[0]).toMatchObject({ fecha: "2026-12-20", hora: "12:20", comercio: "TAMBO" });
    expect(guardados[0].nota).toContain("llegada del correo");
  });

  it("la primera vez busca desde el último movimiento; después, desde la última vuelta menos 2 días", async () => {
    const primera = armar([]);
    await primera.caso.ejecutar();
    expect(primera.desde()?.toISOString()).toBe("2026-12-19T05:00:00.000Z");

    const luego = armar([], { ultima: { inicio: new Date("2026-12-21T13:00:00Z"), fin: new Date(), revisados: 0, agregados: 0, error: null } });
    await luego.caso.ejecutar();
    expect(luego.desde()?.toISOString()).toBe("2026-12-19T13:00:00.000Z");
  });

  it("si Gmail falla, registra el error en la vuelta", async () => {
    const { caso, vueltas } = armar([]);
    (caso as unknown as { buzon: BuzonDeCorreo }).buzon = { buscar: async () => { throw new Error("Gmail respondió 500"); } };
    await expect(caso.ejecutar()).rejects.toThrow("500");
    expect(vueltas[0].error).toBe("Gmail respondió 500");
  });
});
