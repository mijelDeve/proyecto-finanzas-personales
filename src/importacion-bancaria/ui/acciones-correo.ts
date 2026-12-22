"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { contenedor } from "@/shared/infrastructure/contenedor";
import { nuevoIntento, urlDeAutorizacion } from "../infrastructure/gmail/oauth-google";
import { CorreoNoConectado } from "../domain/correo";

const COOKIE = "gmail_intento";

export interface EstadoAccionCorreo {
  estado: "inicial" | "ok" | "error";
  mensaje?: string;
  marca: number;
}

function refrescar() {
  for (const ruta of ["/", "/movimientos", "/meses", "/resumen", "/mudanza"]) revalidatePath(ruta, "layout");
}

/** Paso 1: genera la dirección de Google y guarda el intento en una cookie por 15 minutos. */
export async function iniciarConexionAccion(): Promise<{ url?: string; error?: string }> {
  try {
    const intento = nuevoIntento();
    const url = urlDeAutorizacion(intento);
    (await cookies()).set(COOKIE, JSON.stringify(intento), {
      httpOnly: true, sameSite: "lax", maxAge: 15 * 60, path: "/movimientos/correo",
      secure: process.env.COOKIES_SEGURAS === "true",
    });
    return { url };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "No se pudo preparar la conexión." };
  }
}

/** Paso 2: recibe la dirección 127.0.0.1/?code=… y guarda el acceso. */
export async function conectarGmailAccion(_: EstadoAccionCorreo, formData: FormData): Promise<EstadoAccionCorreo> {
  const almacen = await cookies();
  const guardado = almacen.get(COOKIE)?.value;
  if (!guardado) return { estado: "error", mensaje: "Pasaron más de 15 minutos o no se inició la conexión. Toca “Autorizar en Google” otra vez.", marca: Date.now() };
  try {
    const email = await contenedor().conexionGmail.conectar(String(formData.get("direccion") ?? ""), JSON.parse(guardado));
    almacen.delete({ name: COOKIE, path: "/movimientos/correo" });
    revalidatePath("/movimientos/correo");
    return { estado: "ok", mensaje: `Conectado como ${email}`, marca: Date.now() };
  } catch (error) {
    return { estado: "error", mensaje: error instanceof Error ? error.message : "No se pudo conectar.", marca: Date.now() };
  }
}

export async function desconectarGmailAccion(): Promise<void> {
  await contenedor().conexionGmail.desconectar();
  revalidatePath("/movimientos/correo");
}

export async function sincronizarAhoraAccion(): Promise<EstadoAccionCorreo> {
  try {
    const r = await contenedor().sincronizarCorreo().ejecutar();
    refrescar();
    if (r.estado === "ocupado") return { estado: "ok", mensaje: "Ya hay una lectura en curso; espera un momento.", marca: Date.now() };
    const partes = [
      `${r.revisados} ${r.revisados === 1 ? "correo revisado" : "correos revisados"}`,
      `${r.agregados} ${r.agregados === 1 ? "movimiento nuevo" : "movimientos nuevos"}`,
      r.duplicados ? `${r.duplicados} ya estaban` : "",
      r.conProblema ? `${r.conProblema} no se pudieron leer` : "",
    ].filter(Boolean);
    return { estado: "ok", mensaje: partes.join(" · "), marca: Date.now() };
  } catch (error) {
    const mensaje = error instanceof CorreoNoConectado ? error.message : error instanceof Error ? error.message : "Error al leer el correo.";
    revalidatePath("/movimientos/correo");
    return { estado: "error", mensaje, marca: Date.now() };
  }
}
