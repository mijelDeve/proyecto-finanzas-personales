import { obtenerPool } from "@/shared/infrastructure/postgres";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await obtenerPool().query("SELECT 1");
    return Response.json({ estado: "ok" });
  } catch {
    return Response.json({ estado: "sin base de datos" }, { status: 503 });
  }
}
