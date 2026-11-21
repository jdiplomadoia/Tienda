import {Search} from 'lucide-react';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {supabase} from '../supabase';
import type {Categoria, ProductoVista} from '../types';

function formatearPrecio(precio: number): string {
  const entero = Math.round(Number(precio) || 0);
  const signo = entero < 0 ? '-' : '';
  const absoluto = Math.abs(entero).toString();
  const conPuntos = absoluto.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${signo}$${conPuntos}`;
}

function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

interface VistaInventarioProps {
  onNuevoProducto: () => void;
}

export function VistaInventario({onNuevoProducto}: VistaInventarioProps) {
  const [productos, setProductos] = useState<ProductoVista[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [totalMovimientos, setTotalMovimientos] = useState<number>(0);
  const [cargando, setCargando] = useState<boolean>(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState<string>('');
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<string>('');

  const cargarInventario = useCallback(async () => {
    setCargando(true);
    setErrorCarga(null);

    try {
      const [resProductos, resCategorias, resMovimientos] = await Promise.all([
        supabase
          .from('vista_productos')
          .select(
            'id, nombre, categoria, categoria_id, precio, stock_actual, stock_minimo, stock_bajo',
          )
          .order('nombre', {ascending: true}),
        supabase.from('categorias').select('id, nombre').order('nombre', {ascending: true}),
        supabase.from('movimientos').select('id', {count: 'exact', head: true}),
      ]);

      const primerError = resProductos.error ?? resCategorias.error ?? resMovimientos.error;

      if (primerError) {
        setErrorCarga(primerError.message);
        setProductos([]);
        setCategorias([]);
        setTotalMovimientos(0);
      } else {
        setProductos((resProductos.data as ProductoVista[]) ?? []);
        setCategorias((resCategorias.data as Categoria[]) ?? []);
        setTotalMovimientos(resMovimientos.count ?? 0);
      }
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : 'No fue posible consultar el inventario.';
      setErrorCarga(mensaje);
      setProductos([]);
      setCategorias([]);
      setTotalMovimientos(0);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarInventario();
  }, [cargarInventario]);

  const totalProductos = productos.length;

  const totalStockBajo = useMemo(
    () => productos.filter((producto) => producto.stock_bajo).length,
    [productos],
  );

  const productosFiltrados = useMemo(() => {
    const termino = normalizarTexto(busqueda.trim());

    return productos.filter((producto) => {
      const coincideNombre =
        termino === '' || normalizarTexto(producto.nombre).includes(termino);
      const coincideCategoria =
        categoriaSeleccionada === '' ||
        String(producto.categoria_id) === categoriaSeleccionada;

      return coincideNombre && coincideCategoria;
    });
  }, [productos, busqueda, categoriaSeleccionada]);

  const hayFiltrosActivos = busqueda.trim() !== '' || categoriaSeleccionada !== '';

  function limpiarFiltros() {
    setBusqueda('');
    setCategoriaSeleccionada('');
  }

  return (
    <section aria-labelledby="titulo-inventario">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h2
            id="titulo-inventario"
            className="text-2xl font-semibold tracking-tight text-[#16202a]"
          >
            Inventario
          </h2>
          <p className="mt-1 text-sm text-[#52606d]">
            Existencias actuales y productos que requieren reposición.
          </p>
        </div>

        <button
          type="button"
          onClick={onNuevoProducto}
          className="min-h-[40px] px-4 py-2 text-sm font-medium text-white bg-[#146c43] hover:bg-[#0f5232] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Nuevo producto
        </button>
      </div>

      {errorCarga && (
        <div
          role="alert"
          className="mb-6 p-4 bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] flex flex-wrap items-center justify-between gap-4"
        >
          <div>
            <p className="text-sm font-semibold">No se pudo cargar el inventario</p>
            <p className="mt-1 text-sm">{errorCarga}</p>
            <p className="mt-1 text-xs text-[#7f1d1d]">
              Verifica tu conexión o las credenciales de Supabase e intenta de nuevo.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void cargarInventario()}
            className="min-h-[40px] px-4 py-2 text-sm font-medium text-[#b91c1c] bg-white border border-[#fecaca] hover:border-[#b91c1c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      {/* Resumen contable en tres bloques unidos */}
      <div
        aria-label="Resumen del inventario"
        className="mb-6 bg-white border border-[#d8e0e8] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#d8e0e8]"
      >
        <div className="px-5 py-4">
          <p className="text-sm text-[#52606d]">Total de productos</p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-[#16202a]">
            {cargando ? '—' : totalProductos}
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-sm text-[#52606d]">Productos con stock bajo</p>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <p
              className={`text-2xl sm:text-3xl font-semibold font-mono tabular-nums ${
                !cargando && totalStockBajo > 0 ? 'text-[#b91c1c]' : 'text-[#16202a]'
              }`}
            >
              {cargando ? '—' : totalStockBajo}
            </p>
            {!cargando && totalStockBajo > 0 && (
              <span className="text-xs font-medium text-[#b91c1c]">Por reponer</span>
            )}
          </div>
        </div>

        <div className="px-5 py-4">
          <p className="text-sm text-[#52606d]">Movimientos registrados</p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-[#16202a]">
            {cargando ? '—' : totalMovimientos}
          </p>
        </div>
      </div>

      {/* Controles de búsqueda y filtro */}
      <div className="bg-white border border-[#d8e0e8]">
        <div className="p-4 border-b border-[#d8e0e8] bg-[#fafbfc] flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <label htmlFor="buscar-producto" className="sr-only">
              Buscar producto por nombre
            </label>
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-[#52606d] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              id="buscar-producto"
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar producto por nombre..."
              className="w-full min-h-[42px] pl-9 pr-3 py-2 text-sm text-[#16202a] placeholder:text-[#52606d] bg-white border border-[#d8e0e8] focus:border-[#146c43] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="filtro-categoria" className="sr-only">
              Filtrar por categoría
            </label>
            <select
              id="filtro-categoria"
              value={categoriaSeleccionada}
              onChange={(e) => setCategoriaSeleccionada(e.target.value)}
              className="w-full sm:w-56 min-h-[42px] px-3 py-2 text-sm text-[#16202a] bg-white border border-[#d8e0e8] focus:border-[#146c43] focus:outline-none cursor-pointer"
            >
              <option value="">Todas las categorías</option>
              {categorias.map((categoria) => (
                <option key={categoria.id} value={String(categoria.id)}>
                  {categoria.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Estado de carga / vacío / tabla */}
        {cargando ? (
          <div className="divide-y divide-[#d8e0e8]" aria-busy="true">
            {[0, 1, 2, 3, 4].map((fila) => (
              <div key={fila} className="px-4 py-3.5 flex items-center justify-between gap-4">
                <div className="h-4 w-44 bg-[#e9eef3] animate-pulse" />
                <div className="h-4 w-24 bg-[#e9eef3] animate-pulse hidden sm:block" />
                <div className="h-4 w-20 bg-[#e9eef3] animate-pulse" />
              </div>
            ))}
          </div>
        ) : productos.length === 0 && !errorCarga ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-[#16202a]">
              Aún no hay productos en el inventario.
            </p>
            <p className="mt-1 text-sm text-[#52606d]">
              Usa el botón «Nuevo producto» para registrar el primer artículo de la tienda.
            </p>
          </div>
        ) : productosFiltrados.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-[#16202a]">
              Ningún producto coincide con tu búsqueda.
            </p>
            <p className="mt-1 text-sm text-[#52606d]">
              Prueba con otro nombre o cambia la categoría seleccionada.
            </p>
            {hayFiltrosActivos && (
              <button
                type="button"
                onClick={limpiarFiltros}
                className="mt-4 min-h-[40px] px-4 py-2 text-sm font-medium text-[#16202a] bg-white border border-[#d8e0e8] hover:border-[#52606d] transition-colors cursor-pointer"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Vista de tabla para pantallas medianas y grandes */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#d8e0e8] text-xs font-semibold text-[#52606d] bg-[#fafbfc]">
                    <th scope="col" className="py-3 pl-5 pr-3">
                      Producto
                    </th>
                    <th scope="col" className="py-3 px-3">
                      Categoría
                    </th>
                    <th scope="col" className="py-3 px-3 text-right">
                      Precio
                    </th>
                    <th scope="col" className="py-3 px-3 text-right">
                      Stock
                    </th>
                    <th scope="col" className="py-3 px-3 text-right">
                      Mínimo
                    </th>
                    <th scope="col" className="py-3 pl-3 pr-5 text-right">
                      Estado
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d8e0e8] text-sm">
                  {productosFiltrados.map((producto) => (
                    <tr
                      key={producto.id}
                      className="hover:bg-[#f9fafb] transition-colors"
                    >
                      <td className="py-3 pl-5 pr-3 font-medium text-[#16202a]">
                        {producto.nombre}
                      </td>
                      <td className="py-3 px-3 text-[#52606d]">{producto.categoria}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#16202a]">
                        {formatearPrecio(producto.precio)}
                      </td>
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-medium ${
                          producto.stock_bajo ? 'text-[#b91c1c]' : 'text-[#16202a]'
                        }`}
                      >
                        {producto.stock_actual}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-[#52606d]">
                        {producto.stock_minimo}
                      </td>
                      <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                        {producto.stock_bajo ? (
                          <span className="inline-block px-2 py-0.5 text-xs font-medium bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c]">
                            Stock bajo
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-[#52606d]">Normal</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Vista de renglones adaptada para celular */}
            <ul className="md:hidden divide-y divide-[#d8e0e8]">
              {productosFiltrados.map((producto) => (
                <li key={producto.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[15px] font-medium text-[#16202a]">
                        {producto.nombre}
                      </p>
                      <p className="mt-0.5 text-xs text-[#52606d]">{producto.categoria}</p>
                    </div>
                    {producto.stock_bajo ? (
                      <span className="inline-block px-2 py-0.5 text-xs font-medium bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] shrink-0">
                        Stock bajo
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-[#52606d] shrink-0">
                        Normal
                      </span>
                    )}
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-[#eef2f6] grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <span className="text-[#52606d] block">Precio</span>
                      <span className="font-mono tabular-nums font-medium text-[#16202a]">
                        {formatearPrecio(producto.precio)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#52606d] block">Stock</span>
                      <span
                        className={`font-mono tabular-nums font-medium ${
                          producto.stock_bajo ? 'text-[#b91c1c]' : 'text-[#16202a]'
                        }`}
                      >
                        {producto.stock_actual}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#52606d] block">Mínimo</span>
                      <span className="font-mono tabular-nums text-[#52606d]">
                        {producto.stock_minimo}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
