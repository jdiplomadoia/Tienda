import {AlertTriangle, Download, Search} from 'lucide-react';
import {Fragment, type FormEvent, useCallback, useEffect, useMemo, useState} from 'react';
import {supabase} from '../supabase';
import type {Categoria, ProductoVista, TipoMovimiento} from '../types';
import {type ProductoVendidoMes, ResumenVentas} from './ResumenVentas';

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

function parsearEnteroPositivo(valor: string): number | null {
  const limpio = valor.trim();
  if (!/^\d+$/.test(limpio)) {
    return null;
  }
  const numero = Number.parseInt(limpio, 10);
  return numero > 0 ? numero : null;
}

function escaparCeldaCsv(valor: string | number): string {
  const texto = String(valor);
  const seguro = /^[=+\-@\t\r]/.test(texto) ? `'${texto}` : texto;
  if (/[",\r\n]/.test(seguro)) {
    return `"${seguro.replace(/"/g, '""')}"`;
  }
  return seguro;
}

interface MovimientoRapido {
  producto: ProductoVista;
  tipo: TipoMovimiento;
}

interface VistaInventarioProps {
  onNuevoProducto: () => void;
}

interface SalidaMes {
  producto_id: number | string;
  cantidad: number;
  nota: string | null;
}

function acortarNombre(nombre: string, max: number = 18): string {
  if (nombre.length <= max) {
    return nombre;
  }
  return `${nombre.slice(0, max - 1).trimEnd()}…`;
}

export function VistaInventario({onNuevoProducto}: VistaInventarioProps) {
  const [productos, setProductos] = useState<ProductoVista[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [totalMovimientos, setTotalMovimientos] = useState<number>(0);
  const [salidasMes, setSalidasMes] = useState<SalidaMes[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const [busqueda, setBusqueda] = useState<string>('');
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<string>('');
  const [soloStockBajo, setSoloStockBajo] = useState<boolean>(false);

  const [movimientoRapido, setMovimientoRapido] = useState<MovimientoRapido | null>(null);
  const [cantidadRapida, setCantidadRapida] = useState<string>('');
  const [notaRapida, setNotaRapida] = useState<string>('');
  const [errorCantidadRapida, setErrorCantidadRapida] = useState<string | null>(null);
  const [errorRegistroRapido, setErrorRegistroRapido] = useState<string | null>(null);
  const [guardandoRapido, setGuardandoRapido] = useState<boolean>(false);
  const [avisoExito, setAvisoExito] = useState<string | null>(null);

  const cargarInventario = useCallback(async () => {
    setCargando(true);
    setErrorCarga(null);

    const ahora = new Date();
    const inicioMes = new Date(
      ahora.getFullYear(),
      ahora.getMonth(),
      1,
      0,
      0,
      0,
      0,
    ).toISOString();

    try {
      const [resProductos, resCategorias, resMovimientos, resSalidasMes] =
        await Promise.all([
          supabase
            .from('vista_productos')
            .select(
              'id, nombre, categoria, categoria_id, precio, stock_actual, stock_minimo, stock_bajo',
            )
            .order('nombre', {ascending: true}),
          supabase
            .from('categorias')
            .select('id, nombre')
            .order('nombre', {ascending: true}),
          supabase.from('movimientos').select('id', {count: 'exact', head: true}),
          supabase
            .from('movimientos')
            .select('producto_id, cantidad, nota')
            .eq('tipo', 'salida')
            .gte('creado_en', inicioMes),
        ]);

      const primerError =
        resProductos.error ??
        resCategorias.error ??
        resMovimientos.error ??
        resSalidasMes.error;

      if (primerError) {
        setErrorCarga(primerError.message);
        setProductos([]);
        setCategorias([]);
        setTotalMovimientos(0);
        setSalidasMes([]);
      } else {
        setProductos((resProductos.data as ProductoVista[]) ?? []);
        setCategorias((resCategorias.data as Categoria[]) ?? []);
        setTotalMovimientos(resMovimientos.count ?? 0);
        setSalidasMes((resSalidasMes.data as SalidaMes[]) ?? []);
      }
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : 'No fue posible consultar el inventario.';
      setErrorCarga(mensaje);
      setProductos([]);
      setCategorias([]);
      setTotalMovimientos(0);
      setSalidasMes([]);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarInventario();
  }, [cargarInventario]);

  const mesEtiqueta = useMemo(
    () =>
      new Intl.DateTimeFormat('es-CO', {
        month: 'long',
        year: 'numeric',
      }).format(new Date()),
    [],
  );

  const topVendidosMes = useMemo<ProductoVendidoMes[]>(() => {
    const nombresPorId = new Map<string, string>();
    for (const prod of productos) {
      nombresPorId.set(String(prod.id), prod.nombre);
    }

    const acumulados = new Map<string, number>();
    for (const mov of salidasMes) {
      if (mov.nota && mov.nota.startsWith('Anulación de movimiento #')) {
        continue;
      }
      const key = String(mov.producto_id);
      acumulados.set(key, (acumulados.get(key) ?? 0) + (Number(mov.cantidad) || 0));
    }

    return Array.from(acumulados.entries())
      .filter(([, unidades]) => unidades > 0)
      .map(([productoId, unidades]) => {
        const nombre = nombresPorId.get(productoId) ?? `Producto #${productoId}`;
        return {
          productoId,
          nombre,
          nombreCorto: acortarNombre(nombre),
          unidades,
        };
      })
      .sort((a, b) => b.unidades - a.unidades)
      .slice(0, 5);
  }, [productos, salidasMes]);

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
      const coincideStockBajo = !soloStockBajo || producto.stock_bajo;

      return coincideNombre && coincideCategoria && coincideStockBajo;
    });
  }, [productos, busqueda, categoriaSeleccionada, soloStockBajo]);

  const hayFiltrosActivos =
    busqueda.trim() !== '' || categoriaSeleccionada !== '' || soloStockBajo;

  function limpiarFiltros() {
    setBusqueda('');
    setCategoriaSeleccionada('');
    setSoloStockBajo(false);
  }

  function descargarCsv() {
    if (productosFiltrados.length === 0) {
      return;
    }

    const encabezados = ['Producto', 'Categoría', 'Precio', 'Stock', 'Mínimo', 'Estado'];
    const filas = productosFiltrados.map((producto) => [
      escaparCeldaCsv(producto.nombre),
      escaparCeldaCsv(producto.categoria),
      escaparCeldaCsv(Math.round(Number(producto.precio) || 0)),
      escaparCeldaCsv(producto.stock_actual),
      escaparCeldaCsv(producto.stock_minimo),
      escaparCeldaCsv(producto.stock_bajo ? 'Stock bajo' : 'Normal'),
    ]);

    const contenidoCsv = [
      encabezados.map(escaparCeldaCsv).join(','),
      ...filas.map((fila) => fila.join(',')),
    ].join('\r\n');

    const blob = new Blob([`\uFEFF${contenidoCsv}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);

    const hoy = new Date();
    const anio = hoy.getFullYear();
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const dia = String(hoy.getDate()).padStart(2, '0');

    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `inventario-tienda-la-esquina-${anio}-${mes}-${dia}.csv`;
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
  }

  function abrirMovimientoRapido(producto: ProductoVista, tipo: TipoMovimiento) {
    if (
      movimientoRapido &&
      String(movimientoRapido.producto.id) === String(producto.id) &&
      movimientoRapido.tipo === tipo
    ) {
      cerrarMovimientoRapido();
      return;
    }

    setMovimientoRapido({producto, tipo});
    setCantidadRapida('');
    setNotaRapida('');
    setErrorCantidadRapida(null);
    setErrorRegistroRapido(null);
    setAvisoExito(null);
  }

  function cerrarMovimientoRapido() {
    setMovimientoRapido(null);
    setCantidadRapida('');
    setNotaRapida('');
    setErrorCantidadRapida(null);
    setErrorRegistroRapido(null);
  }

  async function guardarMovimientoRapido(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!movimientoRapido) {
      return;
    }

    setErrorRegistroRapido(null);
    const cantidadNumero = parsearEnteroPositivo(cantidadRapida);

    if (cantidadRapida.trim() === '') {
      setErrorCantidadRapida('Indica la cantidad.');
      return;
    }
    if (cantidadNumero === null) {
      setErrorCantidadRapida('Escribe un número entero mayor que 0.');
      return;
    }

    setErrorCantidadRapida(null);
    setGuardandoRapido(true);

    try {
      const {error} = await supabase.from('movimientos').insert({
        producto_id: movimientoRapido.producto.id,
        tipo: movimientoRapido.tipo,
        cantidad: cantidadNumero,
        nota: notaRapida.trim() === '' ? null : notaRapida.trim(),
      });

      if (error) {
        setErrorRegistroRapido(error.message);
        return;
      }

      const etiquetaTipo =
        movimientoRapido.tipo === 'entrada' ? 'Entrada' : 'Salida';
      const nombreProducto = movimientoRapido.producto.nombre;

      cerrarMovimientoRapido();
      setAvisoExito(`${etiquetaTipo} de ${cantidadNumero} registrada en ${nombreProducto}.`);
      await cargarInventario();
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : 'No fue posible registrar el movimiento.';
      setErrorRegistroRapido(mensaje);
    } finally {
      setGuardandoRapido(false);
    }
  }

  function renderPanelRapido(producto: ProductoVista) {
    if (
      !movimientoRapido ||
      String(movimientoRapido.producto.id) !== String(producto.id)
    ) {
      return null;
    }

    const esEntrada = movimientoRapido.tipo === 'entrada';
    const sufijoId = String(producto.id);

    return (
      <form
        noValidate
        onSubmit={guardarMovimientoRapido}
        className="p-4 bg-[#fafbfc] border-t border-[#d8e0e8]"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <p className="text-sm font-semibold text-[#16202a]">
            {esEntrada ? 'Entrada rápida' : 'Salida rápida'}: {producto.nombre}
          </p>
          <span className="text-xs font-mono tabular-nums text-[#52606d]">
            Stock actual: {producto.stock_actual}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-3">
            <label
              htmlFor={`rapido-cantidad-${sufijoId}`}
              className="block text-xs font-medium text-[#16202a] mb-1"
            >
              Cantidad{' '}
              <span className="text-[#b91c1c]" aria-hidden="true">
                *
              </span>
            </label>
            <input
              id={`rapido-cantidad-${sufijoId}`}
              type="text"
              inputMode="numeric"
              value={cantidadRapida}
              onChange={(e) => {
                setCantidadRapida(e.target.value);
                setErrorCantidadRapida(null);
                setErrorRegistroRapido(null);
              }}
              placeholder="Ej. 2"
              aria-required="true"
              aria-invalid={Boolean(errorCantidadRapida)}
              className={`w-full min-h-[42px] px-3 py-2 text-sm font-mono tabular-nums text-[#16202a] placeholder:text-[#52606d] bg-white border ${
                errorCantidadRapida ? 'border-[#b91c1c]' : 'border-[#d8e0e8]'
              }`}
            />
          </div>

          <div className="sm:col-span-5">
            <label
              htmlFor={`rapido-nota-${sufijoId}`}
              className="block text-xs font-medium text-[#16202a] mb-1"
            >
              Nota <span className="font-normal text-[#52606d]">(opcional)</span>
            </label>
            <input
              id={`rapido-nota-${sufijoId}`}
              type="text"
              value={notaRapida}
              onChange={(e) => setNotaRapida(e.target.value)}
              placeholder={esEntrada ? 'Ej. Pedido proveedor' : 'Ej. Venta mostrador'}
              className="w-full min-h-[42px] px-3 py-2 text-sm text-[#16202a] placeholder:text-[#52606d] bg-white border border-[#d8e0e8]"
            />
          </div>

          <div className="sm:col-span-4 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={cerrarMovimientoRapido}
              disabled={guardandoRapido}
              className="min-h-[42px] px-3 py-2 text-xs font-medium text-[#16202a] bg-white border border-[#d8e0e8] hover:border-[#52606d] disabled:opacity-60 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardandoRapido}
              className={`min-h-[42px] px-3.5 py-2 text-xs font-medium text-white disabled:opacity-60 transition-colors cursor-pointer ${
                esEntrada
                  ? 'bg-[#146c43] hover:bg-[#0f5232]'
                  : 'bg-[#16202a] hover:bg-[#273545]'
              }`}
            >
              {guardandoRapido
                ? 'Guardando...'
                : esEntrada
                  ? 'Registrar entrada'
                  : 'Registrar salida'}
            </button>
          </div>
        </div>

        {errorCantidadRapida && (
          <p className="mt-2 text-xs font-medium text-[#b91c1c]">
            {errorCantidadRapida}
          </p>
        )}

        {errorRegistroRapido && (
          <div
            role="alert"
            className="mt-3 p-3 bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] text-xs font-medium flex items-start gap-2"
          >
            <AlertTriangle aria-hidden="true" className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorRegistroRapido}</span>
          </div>
        )}
      </form>
    );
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
          className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#146c43] hover:bg-[#0f5232] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
              Verifica tu conexión a internet o la configuración de Supabase y pulsa «Reintentar».
            </p>
          </div>
          <button
            type="button"
            onClick={() => void cargarInventario()}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#b91c1c] bg-white border border-[#fecaca] hover:border-[#b91c1c] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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

        <button
          type="button"
          onClick={() => setSoloStockBajo((prev) => !prev)}
          aria-pressed={soloStockBajo}
          className={`px-5 py-4 text-left transition-colors cursor-pointer focus-visible:relative focus-visible:z-10 ${
            soloStockBajo ? 'bg-[#fef2f2]' : 'hover:bg-[#fafbfc]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-[#52606d]">Productos con stock bajo</span>
            <span
              className={`text-xs font-medium ${
                soloStockBajo ? 'text-[#b91c1c]' : 'text-[#52606d]'
              }`}
            >
              {soloStockBajo ? 'Filtro activo' : 'Filtrar'}
            </span>
          </div>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <p
              className={`text-2xl sm:text-3xl font-semibold font-mono tabular-nums ${
                !cargando && totalStockBajo > 0 ? 'text-[#b91c1c]' : 'text-[#16202a]'
              }`}
            >
              {cargando ? '—' : totalStockBajo}
            </p>
            {!cargando && totalStockBajo > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#b91c1c]">
                <AlertTriangle aria-hidden="true" className="w-3.5 h-3.5" />
                <span>Por reponer</span>
              </span>
            )}
          </div>
        </button>

        <div className="px-5 py-4">
          <p className="text-sm text-[#52606d]">Movimientos registrados</p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-[#16202a]">
            {cargando ? '—' : totalMovimientos}
          </p>
        </div>
      </div>

      <ResumenVentas
        datos={topVendidosMes}
        cargando={cargando}
        mesEtiqueta={mesEtiqueta}
      />

      {avisoExito && (
        <div
          role="status"
          className="mb-4 p-3.5 bg-[#f4f8f6] border border-[#cde0d5] text-[#146c43] text-sm font-medium flex flex-wrap items-center justify-between gap-3"
        >
          <span>{avisoExito}</span>
          <button
            type="button"
            onClick={() => setAvisoExito(null)}
            className="text-xs underline underline-offset-2 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* Controles de búsqueda y filtro */}
      <div className="bg-white border border-[#d8e0e8]">
        <div className="p-4 border-b border-[#d8e0e8] bg-[#fafbfc] flex flex-col md:flex-row gap-3 md:items-end md:justify-between">
          <div className="flex-1 max-w-md">
            <label
              htmlFor="buscar-producto"
              className="block text-xs font-medium text-[#16202a] mb-1.5"
            >
              Buscar producto
            </label>
            <div className="relative">
              <Search
                aria-hidden="true"
                className="w-4 h-4 text-[#52606d] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                id="buscar-producto"
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Nombre del producto..."
                className="w-full min-h-[44px] pl-9 pr-3 py-2 text-sm text-[#16202a] placeholder:text-[#52606d] bg-white border border-[#d8e0e8] focus:border-[#146c43]"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
            <div>
              <label
                htmlFor="filtro-categoria"
                className="block text-xs font-medium text-[#16202a] mb-1.5"
              >
                Categoría
              </label>
              <select
                id="filtro-categoria"
                value={categoriaSeleccionada}
                onChange={(e) => setCategoriaSeleccionada(e.target.value)}
                className="w-full sm:w-52 min-h-[44px] px-3 py-2 text-sm text-[#16202a] bg-white border border-[#d8e0e8] focus:border-[#146c43] cursor-pointer"
              >
                <option value="">Todas las categorías</option>
                {categorias.map((categoria) => (
                  <option key={categoria.id} value={String(categoria.id)}>
                    {categoria.nombre}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setSoloStockBajo((prev) => !prev)}
              aria-pressed={soloStockBajo}
              className={`min-h-[44px] px-3.5 py-2 text-sm font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                soloStockBajo
                  ? 'bg-[#fef2f2] border-[#b91c1c] text-[#b91c1c]'
                  : 'bg-white border-[#d8e0e8] text-[#16202a] hover:border-[#52606d]'
              }`}
            >
              <AlertTriangle aria-hidden="true" className="w-4 h-4 shrink-0" />
              <span>Solo stock bajo</span>
            </button>

            <button
              type="button"
              onClick={descargarCsv}
              disabled={cargando || productosFiltrados.length === 0}
              className="min-h-[44px] px-3.5 py-2 text-sm font-medium text-[#16202a] bg-white border border-[#d8e0e8] hover:border-[#52606d] disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <Download aria-hidden="true" className="w-4 h-4 shrink-0" />
              <span>Descargar CSV</span>
            </button>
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
              Ningún producto coincide con los filtros activos.
            </p>
            <p className="mt-1 text-sm text-[#52606d]">
              {soloStockBajo && totalStockBajo === 0
                ? 'En este momento ningún producto tiene stock bajo.'
                : 'Prueba con otro nombre o cambia los filtros seleccionados.'}
            </p>
            {hayFiltrosActivos && (
              <button
                type="button"
                onClick={limpiarFiltros}
                className="mt-4 min-h-[44px] px-4 py-2 text-sm font-medium text-[#16202a] bg-white border border-[#d8e0e8] hover:border-[#52606d] transition-colors cursor-pointer"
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
                    <th scope="col" className="py-3 px-3 text-right">
                      Estado
                    </th>
                    <th scope="col" className="py-3 pl-3 pr-5 text-right">
                      Movimientos
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#d8e0e8] text-sm">
                  {productosFiltrados.map((producto) => {
                    const esStockCritico =
                      producto.stock_bajo ||
                      producto.stock_actual <= producto.stock_minimo;
                    const estaAbierto =
                      movimientoRapido &&
                      String(movimientoRapido.producto.id) === String(producto.id);
                    const entradaActiva =
                      estaAbierto && movimientoRapido.tipo === 'entrada';
                    const salidaActiva =
                      estaAbierto && movimientoRapido.tipo === 'salida';

                    return (
                      <Fragment key={producto.id}>
                        <tr
                          className={`transition-colors ${
                            esStockCritico
                              ? 'bg-[#fffbeb]/75 hover:bg-[#fef3c7]/60'
                              : 'hover:bg-[#f9fafb]'
                          }`}
                        >
                          <td
                            className={`py-3 pl-5 pr-3 font-medium text-[#16202a] ${
                              esStockCritico ? 'shadow-[inset_4px_0_0_#d97706]' : ''
                            }`}
                          >
                            {producto.nombre}
                          </td>
                          <td className="py-3 px-3 text-[#52606d]">
                            {producto.categoria}
                          </td>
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
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            {producto.stock_bajo ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c]">
                                <AlertTriangle
                                  aria-hidden="true"
                                  className="w-3.5 h-3.5 shrink-0"
                                />
                                <span>Stock bajo</span>
                              </span>
                            ) : (
                              <span className="text-xs font-medium text-[#52606d]">
                                Normal
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  abrirMovimientoRapido(producto, 'entrada')
                                }
                                aria-expanded={Boolean(entradaActiva)}
                                className={`min-h-[34px] min-w-[44px] px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                                  entradaActiva
                                    ? 'bg-[#146c43] border-[#146c43] text-white'
                                    : 'bg-white border-[#d8e0e8] text-[#146c43] hover:border-[#146c43]'
                                }`}
                              >
                                + Entrada
                              </button>
                              <button
                                type="button"
                                onClick={() => abrirMovimientoRapido(producto, 'salida')}
                                aria-expanded={Boolean(salidaActiva)}
                                className={`min-h-[34px] min-w-[44px] px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                                  salidaActiva
                                    ? 'bg-[#16202a] border-[#16202a] text-white'
                                    : 'bg-white border-[#d8e0e8] text-[#16202a] hover:border-[#16202a]'
                                }`}
                              >
                                - Salida
                              </button>
                            </div>
                          </td>
                        </tr>
                        {estaAbierto && (
                          <tr>
                            <td colSpan={7} className="p-0">
                              {renderPanelRapido(producto)}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Vista de renglones adaptada para celular */}
            <ul className="md:hidden divide-y divide-[#d8e0e8]">
              {productosFiltrados.map((producto) => {
                const esStockCritico =
                  producto.stock_bajo ||
                  producto.stock_actual <= producto.stock_minimo;
                const estaAbierto =
                  movimientoRapido &&
                  String(movimientoRapido.producto.id) === String(producto.id);
                const entradaActiva =
                  estaAbierto && movimientoRapido.tipo === 'entrada';
                const salidaActiva = estaAbierto && movimientoRapido.tipo === 'salida';

                return (
                  <li
                    key={producto.id}
                    className={
                      esStockCritico
                        ? 'shadow-[inset_4px_0_0_#d97706] bg-[#fffbeb]/75'
                        : ''
                    }
                  >
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[15px] font-medium text-[#16202a]">
                            {producto.nombre}
                          </p>
                          <p className="mt-0.5 text-xs text-[#52606d]">
                            {producto.categoria}
                          </p>
                        </div>
                        {producto.stock_bajo ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] shrink-0">
                            <AlertTriangle
                              aria-hidden="true"
                              className="w-3.5 h-3.5 shrink-0"
                            />
                            <span>Stock bajo</span>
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

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => abrirMovimientoRapido(producto, 'entrada')}
                          aria-expanded={Boolean(entradaActiva)}
                          className={`min-h-[44px] px-3 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                            entradaActiva
                              ? 'bg-[#146c43] border-[#146c43] text-white'
                              : 'bg-white border-[#d8e0e8] text-[#146c43] hover:border-[#146c43]'
                          }`}
                        >
                          + Entrada
                        </button>
                        <button
                          type="button"
                          onClick={() => abrirMovimientoRapido(producto, 'salida')}
                          aria-expanded={Boolean(salidaActiva)}
                          className={`min-h-[44px] px-3 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                            salidaActiva
                              ? 'bg-[#16202a] border-[#16202a] text-white'
                              : 'bg-white border-[#d8e0e8] text-[#16202a] hover:border-[#16202a]'
                          }`}
                        >
                          - Salida
                        </button>
                      </div>
                    </div>

                    {renderPanelRapido(producto)}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
