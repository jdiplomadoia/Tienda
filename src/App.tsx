import {useState} from 'react';
import {VistaInventario} from './components/VistaInventario';
import {VistaNuevoProducto} from './components/VistaNuevoProducto';

type VistaActiva = 'inventario' | 'nuevo-producto' | 'movimientos';

export default function App() {
  const [vistaActiva, setVistaActiva] = useState<VistaActiva>('inventario');
  const [claveRecargaInventario, setClaveRecargaInventario] = useState<number>(0);

  const esSeccionInventario =
    vistaActiva === 'inventario' || vistaActiva === 'nuevo-producto';

  function volverAInventario(recargar: boolean) {
    if (recargar) {
      setClaveRecargaInventario((prev) => prev + 1);
    }
    setVistaActiva('inventario');
  }

  return (
    <div className="min-h-screen bg-[#f4f6f8] text-[#16202a] border-t-[3px] border-[#146c43]">
      <header className="bg-white border-b border-[#d8e0e8]">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 sm:gap-8">
          <h1 className="py-4 text-lg sm:text-xl font-bold tracking-tight text-[#16202a] whitespace-nowrap shrink-0">
            Tienda La Esquina
          </h1>

          <nav aria-label="Menú principal" className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setVistaActiva('inventario')}
              aria-current={esSeccionInventario ? 'page' : undefined}
              className={`min-h-[44px] py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                esSeccionInventario
                  ? 'border-[#146c43] text-[#146c43] font-semibold'
                  : 'border-transparent text-[#52606d] hover:text-[#16202a]'
              }`}
            >
              Inventario
            </button>

            <button
              type="button"
              onClick={() => setVistaActiva('movimientos')}
              aria-current={vistaActiva === 'movimientos' ? 'page' : undefined}
              className={`min-h-[44px] py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                vistaActiva === 'movimientos'
                  ? 'border-[#146c43] text-[#146c43] font-semibold'
                  : 'border-transparent text-[#52606d] hover:text-[#16202a]'
              }`}
            >
              Movimientos
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-[1120px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {vistaActiva === 'inventario' ? (
          <VistaInventario
            key={claveRecargaInventario}
            onNuevoProducto={() => setVistaActiva('nuevo-producto')}
          />
        ) : vistaActiva === 'nuevo-producto' ? (
          <VistaNuevoProducto
            onCancelar={() => volverAInventario(false)}
            onGuardado={() => volverAInventario(true)}
          />
        ) : (
          <section aria-labelledby="titulo-movimientos">
            <h2
              id="titulo-movimientos"
              className="text-2xl font-semibold tracking-tight text-[#16202a]"
            >
              Movimientos
            </h2>
            <div className="mt-4 bg-white border border-[#d8e0e8] px-4 sm:px-5 py-8 text-sm text-[#52606d]">
              El registro de entradas y salidas se construirá en los próximos pasos.
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
