import Link from "next/link";

export default function NoEncontrado() {
  return (
    <div className="py-24 text-center">
      <p className="text-[15px] text-tinta-2">No encontré esa página.</p>
      <Link href="/" className="boton boton-primario mt-4">Volver al inicio</Link>
    </div>
  );
}
