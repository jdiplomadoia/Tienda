import {useCallback, useEffect, useState} from 'react';
import {supabase} from './supabase';

type VistaActiva = 'inventario' | 'movimientos';

interface Categoria {
  id: number | string;
  nombre: string;
}

export default function App() {
  const [vistaActiva, setVistaActiva] = useState<VistaActiva>('inventario');
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [errorConexion, setErrorConexion] = useState<string | null>(null);

  const cargarCategorias = useCallback(async () => {
    setCargando(true);
    setErrorConexion(null);

    try {
      const {data, error} = await supabase
        .from('categorias')
        .select('id, nombre')
        .order('nombre', {ascending: true});

      if (error) {
        setErrorConexion(error.message);
        setCategorias([]);
      } else {
        setCategorias(data ?? []);
      }
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : 'No fue posible comunicarse con Supabase.';
      setErrorConexion(mensaje);
      setCategorias([]);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarCategorias();
  }, [cargarCategorias]);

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
              aria-current={vistaActiva === 'inventario' ? 'page' : undefined}
              className={`min-h-[44px] py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                vistaActiva === 'inventario'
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
          <section aria-labelledby="titulo-inventario">
            <div className="flex flex-wrap items-baseline justify-between gap-4 mb-5">
              <div>
                <h2
                  id="titulo-inventario"
                  className="text-2xl font-semibold tracking-tight text-[#16202a]"
                >
                  Inventario
                </h2>
                <p className="mt-1 text-sm text-[#52606d] max-w-[68ch]">
                  Prueba de conexión con Supabase: categorías disponibles en la tienda.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void cargarCategorias()}
                disabled={cargando}
                className="min-h-[40px] px-4 py-2 text-sm font-medium text-[#16202a] bg-white border border-[#d8e0e8] hover:border-[#52606d] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {cargando ? 'Consultando...' : 'Actualizar'}
              </button>
            </div>

            {errorConexion && (
              <div
                role="alert"
                className="mb-5 p-4 bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c]"
              >
                <p className="text-sm font-semibold">Error de conexión con Supabase</p>
                <p className="mt-1 text-sm">{errorConexion}</p>
                <p className="mt-2 text-xs text-[#7f1d1d]">
                  Verifica la URL o la clave pública en src/config.ts y vuelve a intentar.
                </p>
              </div>
            )}

            <div className="bg-white border border-[#d8e0e8]">
              <div className="px-4 sm:px-5 py-3 border-b border-[#d8e0e8] flex items-center justify-between gap-4 bg-[#fafbfc]">
                <span className="text-sm font-semibold text-[#16202a]">
                  Categorías registradas
                </span>
                <span className="text-sm font-mono tabular-nums text-[#52606d]">
                  {cargando ? '—' : `${categorias.length} en total`}
                </span>
              </div>

              {cargando ? (
                <div className="divide-y divide-[#d8e0e8]" aria-busy="true">
                  {[0, 1, 2].map((item) => (
                    <div key={item} className="px-4 sm:px-5 py-3.5">
                      <div className="h-4 w-40 bg-[#e9eef3] animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : !errorConexion && categorias.length === 0 ? (
                <div className="px-4 sm:px-5 py-8 text-sm text-[#52606d]">
                  No hay categorías registradas en la tabla categorias.
                </div>
              ) : (
                <ul className="divide-y divide-[#d8e0e8]">
                  {categorias.map((categoria) => (
                    <li
                      key={categoria.id}
                      className="px-4 sm:px-5 py-3 flex items-center justify-between gap-4 text-[15px] text-[#16202a]"
                    >
                      <span>{categoria.nombre}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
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
