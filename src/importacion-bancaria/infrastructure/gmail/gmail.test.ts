import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { htmlATexto } = await import("./html-a-texto");
const { textoDelMensaje } = await import("./buzon-gmail");

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");

describe("htmlATexto", () => {
  it("deja cada fila de tabla en su línea y decodifica entidades", () => {
    const html = `<html><head><style>td{color:red}</style></head><body>
      <p>Hola Miguel, realizaste un consumo con tu Tarjeta Interbank Visa Cl&aacute;sica</p>
      <table><tr><td>Comercio</td><td>UBER&nbsp;*TRIP</td></tr><tr><td>Monto</td><td>S/ 6.50</td></tr>
      <tr><td>Fecha</td><td>20/12/2026</td></tr><tr><td>Hora</td><td>12:15</td></tr></table></body></html>`;
    expect(htmlATexto(html)).toBe(
      "Hola Miguel, realizaste un consumo con tu Tarjeta Interbank Visa Clásica\nComercio UBER *TRIP\nMonto S/ 6.50\nFecha 20/12/2026\nHora 12:15",
    );
  });
});

describe("textoDelMensaje", () => {
  it("prefiere el texto plano cuando trae contenido", () => {
    const plano = "Realizaste un consumo de S/ 10.00 en TAMBO el 20/12/2026 a las 10:00";
    expect(textoDelMensaje({
      mimeType: "multipart/alternative",
      parts: [{ mimeType: "text/plain", body: { data: b64(plano) } }, { mimeType: "text/html", body: { data: b64("<p>otro</p>") } }],
    })).toBe(plano);
  });

  it("usa el HTML (anidado) si no hay texto plano", () => {
    expect(textoDelMensaje({
      mimeType: "multipart/mixed",
      parts: [{ mimeType: "multipart/alternative", parts: [{ mimeType: "text/html", body: { data: b64("<div>Monto: S/ 6.50</div><div>Hora: 12:15</div>") } }] }],
    })).toBe("Monto: S/ 6.50\nHora: 12:15");
  });
});
