import "server-only";
import { cifrar, descifrar } from "@/shared/infrastructure/cifrado";
import { CorreoNoConectado } from "../../domain/correo";
import type { PostgresConexionCorreo } from "../postgres-correo";
import {
  AccesoRevocado, canjearCodigo, configuracionOAuth, correoDeLaCuenta, renovarAcceso, revocar,
} from "./oauth-google";

export interface EstadoConexion {
  configurado: boolean;
  faltaClave: boolean;
  conectado: boolean;
  email: string | null;
  conectadoEn: Date | null;
  ultimoError: string | null;
}

/** Conectar, usar y desconectar la cuenta de Gmail. */
export class ConexionGmail {
  private accesoEnCache: { token: string; vence: number } | null = null;

  constructor(private readonly repositorio: PostgresConexionCorreo) {}

  async estado(): Promise<EstadoConexion> {
    const guardada = await this.repositorio.obtener();
    return {
      configurado: configuracionOAuth() !== null,
      faltaClave: !process.env.CLAVE_TOKENS || process.env.CLAVE_TOKENS.length < 16,
      conectado: guardada !== null,
      email: guardada?.email ?? null,
      conectadoEn: guardada?.conectadoEn ?? null,
      ultimoError: guardada?.ultimoError ?? null,
    };
  }

  /** Recibe la dirección 127.0.0.1/?code=… que quedó en tu navegador después de autorizar. */
  async conectar(direccionPegada: string, intento: { estado: string; verificador: string }): Promise<string> {
    let url: URL;
    try {
      url = new URL(direccionPegada.trim());
    } catch {
      throw new Error("Eso no parece una dirección. Copia todo lo que quedó en la barra del navegador.");
    }
    if (url.searchParams.get("error")) throw new Error(`Google no dio acceso: ${url.searchParams.get("error")}.`);
    const codigo = url.searchParams.get("code");
    if (!codigo) throw new Error("La dirección no trae el código de Google. Vuelve a tocar “Autorizar en Google”.");
    if (url.searchParams.get("state") !== intento.estado) {
      throw new Error("La dirección no corresponde al último intento. Toca “Autorizar en Google” otra vez.");
    }
    const { refreshToken, accessToken } = await canjearCodigo(codigo, intento.verificador);
    const email = await correoDeLaCuenta(accessToken);
    await this.repositorio.guardar(email, cifrar(refreshToken));
    this.accesoEnCache = { token: accessToken, vence: Date.now() + 50 * 60_000 };
    return email;
  }

  async desconectar(): Promise<void> {
    const guardada = await this.repositorio.obtener();
    if (guardada) await revocar(descifrar(guardada.refreshTokenCifrado));
    await this.repositorio.borrar();
    this.accesoEnCache = null;
  }

  /** Token de acceso vigente (se renueva solo). */
  obtenerAcceso = async (): Promise<string> => {
    if (this.accesoEnCache && this.accesoEnCache.vence > Date.now()) return this.accesoEnCache.token;
    const guardada = await this.repositorio.obtener();
    if (!guardada) throw new CorreoNoConectado();
    try {
      const token = await renovarAcceso(descifrar(guardada.refreshTokenCifrado));
      this.accesoEnCache = { token, vence: Date.now() + 50 * 60_000 };
      if (guardada.ultimoError) await this.repositorio.registrarError(null);
      return token;
    } catch (error) {
      await this.repositorio.registrarError(error instanceof Error ? error.message : String(error));
      if (error instanceof AccesoRevocado) throw new CorreoNoConectado(error.message);
      throw error;
    }
  };
}
