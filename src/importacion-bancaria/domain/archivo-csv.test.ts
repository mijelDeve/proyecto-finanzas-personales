import { describe, expect, it } from "vitest";
import { leerCsvMovimientos, separarCeldas } from "./archivo-csv";

const ENCABEZADO = "fecha,hora,tipo,comercio,categoria,monto,cuenta_presupuesto,nota";

describe("separarCeldas", () => {
  it("respeta comillas, comas internas y comillas dobles", () => {
    expect(separarCeldas('a,"b, c","d ""x"""\r\n1,2,3', ",")).toEqual([["a", "b, c", 'd "x"'], ["1", "2", "3"]]);
  });
});

describe("leerCsvMovimientos", () => {
  it("lee una fila completa respetando categoría, Sí/No y nota", () => {
    const { filas, errores } = leerCsvMovimientos(`${ENCABEZADO}\n2026-11-01,05:59,Consumo,Uber Rides,Transporte,15.90,No,Incluido en lo consumido`);
    expect(errores).toEqual([]);
    expect(filas[0]).toEqual({
      linea: 2, estado: "valida", ajustes: [],
      entrada: {
        fecha: "2026-11-01", hora: "05:59", tipo: "Consumo", comercio: "Uber Rides", monto: 15.9,
        categoria: "Transporte", cuentaParaPresupuesto: false, nota: "Incluido en lo consumido",
      },
    });
  });

  it("aplica las decisiones para datos incompletos", () => {
    const { filas } = leerCsvMovimientos([
      ENCABEZADO,
      "2026-12-04,,Devolución,Devolución del Yape,Transferencias a personas,-36.00,Sí,",
      "2026-12-05,,Gasto,Gasto con lo devuelto,Comida,37.00,Sí,Dato tuyo",
      "2026-12-05,10:00,Pago de tarjeta,Pago parte en dólares,Pago de deuda,,No,",
      "2026-12-06,09:00,Consumo,Tambo,Cigarros,8.50,Sí,",
      "2026-12-07,10:00,Plin/Yape,Giovanna,Mascota,50,Sí,",
      "2026-12-08,10:00,Consumo,X,Inventada,5,,",
    ].join("\n"));
    expect(filas[0]).toMatchObject({ estado: "valida", entrada: { hora: "00:00", monto: -36 }, ajustes: ["Sin hora: se usa 00:00"] });
    expect(filas[1]).toMatchObject({ estado: "valida", entrada: { tipo: "Consumo", nota: "Dato tuyo" } });
    expect(filas[1].estado === "valida" && filas[1].ajustes).toContain('Tipo "Gasto" → Consumo');
    expect(filas[2]).toMatchObject({ estado: "error", motivo: "Sin monto: la fila no se importa." });
    expect(filas[3]).toMatchObject({ estado: "valida", entrada: { categoria: "Cigarros" }, ajustes: [] });
    expect(filas[4]).toMatchObject({ estado: "valida", entrada: { categoria: "Mascotas" } });
    expect(filas[5]).toMatchObject({ estado: "valida", entrada: { categoria: "Otros", cuentaParaPresupuesto: undefined } });
  });

  it("acepta punto y coma, BOM y fechas dd/mm/aaaa", () => {
    const { filas } = leerCsvMovimientos(`﻿Fecha;Hora;Tipo;Comercio;Categoría;Monto;Cuenta;Nota\n20/12/2026;12:15;Consumo;Uber;Transporte;6,50;Sí;`);
    expect(filas[0]).toMatchObject({ estado: "valida", entrada: { fecha: "2026-12-20", monto: 6.5, cuentaParaPresupuesto: true } });
  });

  it("rechaza el archivo si faltan columnas obligatorias", () => {
    expect(leerCsvMovimientos("fecha,hora\n2026-01-01,10:00").errores[0]).toContain("Faltan columnas: comercio, monto");
  });

  it("marca errores por fila sin detener el resto", () => {
    const { filas } = leerCsvMovimientos(`${ENCABEZADO}\n2026-13-01,10:00,Consumo,A,,5,Sí,\n2026-12-01,10:00,Raro,B,,5,Sí,\n2026-12-01,10:00,Consumo,C,,5,Quizás,`);
    expect(filas.map((f) => f.estado)).toEqual(["error", "error", "error"]);
  });
});
