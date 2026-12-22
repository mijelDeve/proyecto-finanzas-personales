import { revalidatePath } from "next/cache";
import { contenedor } from "@/shared/infrastructure/contenedor";
import { verificarToken } from "@/shared/infrastructure/autorizacion-api";

export const dynamic = "force-dynamic";

/** Lo llama el servicio "sincronizador" de Docker cada pocos minutos. */
export async function POST(peticion: Request) {
  const rechazo = verificarToken(peticion);
  if (rechazo) return rechazo;
  const caso = contenedor().sincronizarHoja();
  if (!caso) return Response.json({ error: "Falta configurar HOJA_ID y HOJA_CREDENCIALES_B64." }, { status: 409 });
  try {
    const resultado = await caso.ejecutar();
    if (resultado.estado === "listo" && resultado.agregadas) {
      for (const ruta of ["/", "/movimientos", "/meses", "/resumen", "/mudanza"]) revalidatePath(ruta, "layout");
    }
    return Response.json(resultado);
  } catch (error) {
    console.error("[hoja] Error al sincronizar:", error);
    return Response.json({ error: error instanceof Error ? error.message : "Error al leer la hoja" }, { status: 502 });
  }
}
