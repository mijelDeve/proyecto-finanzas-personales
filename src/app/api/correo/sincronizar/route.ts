import { revalidatePath } from "next/cache";
import { contenedor } from "@/shared/infrastructure/contenedor";
import { verificarToken } from "@/shared/infrastructure/autorizacion-api";
import { CorreoNoConectado } from "@/importacion-bancaria/domain/correo";

export const dynamic = "force-dynamic";

/** Lo llama el servicio "sincronizador" de Docker cada pocos minutos. */
export async function POST(peticion: Request) {
  const rechazo = verificarToken(peticion);
  if (rechazo) return rechazo;
  try {
    const resultado = await contenedor().sincronizarCorreo().ejecutar();
    if (resultado.agregados) for (const ruta of ["/", "/movimientos", "/meses", "/resumen", "/mudanza"]) revalidatePath(ruta, "layout");
    return Response.json(resultado);
  } catch (error) {
    if (error instanceof CorreoNoConectado) return Response.json({ error: error.message }, { status: 409 });
    console.error("[correo] Error al sincronizar:", error);
    return Response.json({ error: error instanceof Error ? error.message : "Error al sincronizar" }, { status: 502 });
  }
}
