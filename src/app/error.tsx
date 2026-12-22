"use client";

export default function ErrorDePagina({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="py-24 text-center">
      <p className="text-[17px] font-semibold">Algo salió mal</p>
      <p className="mt-1 text-[15px] text-tinta-2">Puede que la base de datos no esté disponible.</p>
      <button type="button" onClick={reset} className="boton boton-primario mt-5">Reintentar</button>
    </div>
  );
}
