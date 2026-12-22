import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { cifrar, descifrar } = await import("./cifrado");

describe("cifrado del acceso a Gmail", () => {
  beforeEach(() => { process.env.CLAVE_TOKENS = "una-clave-de-prueba-bien-larga"; });

  it("ida y vuelta, y cada cifrado es distinto", () => {
    const a = cifrar("1//token-de-google");
    expect(a).not.toContain("token");
    expect(a).not.toBe(cifrar("1//token-de-google"));
    expect(descifrar(a)).toBe("1//token-de-google");
  });

  it("con otra clave no se puede leer", () => {
    const a = cifrar("secreto");
    process.env.CLAVE_TOKENS = "otra-clave-distinta-y-larga";
    expect(() => descifrar(a)).toThrow();
  });

  it("exige una clave", () => {
    delete process.env.CLAVE_TOKENS;
    expect(() => cifrar("x")).toThrow(/CLAVE_TOKENS/);
  });
});
