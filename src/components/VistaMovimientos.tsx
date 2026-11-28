import {AlertTriangle, X} from 'lucide-react';
import {
  Fragment,
  type FormEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {supabase} from '../supabase';
import type {Movimiento, ProductoVista, TipoMovimiento} from '../types';

interface VistaMovimientosProps {
  onMovimientoRegistrado: () => void;
}

interface ErroresMovimiento {
  productoId?: string;
  cantidad?: string;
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

function formatearFecha(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) {
    return iso;
  }

  const ahora = new Date();
  const inicioHoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const inicioAyer = new Date(inicioHoy);
  inicioAyer.setDate(inicioAyer.getDate() - 1);
  const inicioFecha = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());

  const hora = new Intl.DateTimeFormat('es-CO', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: false,
  }).format(fecha);

  if (inicioFecha.getTime() === inicioHoy.getTime()) {
    return `Hoy ${hora}`;
  }
  if (inicioFecha.getTime() === inicioAyer.getTime()) {
    return `Ayer ${hora}`;
  }

  const diaMes = new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
  }).format(fecha);

  return `${diaMes} ${hora}`;
}

export function VistaMovimientos({onMovimientoRegistrado}: VistaMovimientosProps) {
  const [productos, setProductos] = useState<ProductoVista[]>([]);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const [productoId, setProductoId] = useState<string>('');
  const [textoProducto, setTextoProducto] = useState<string>('');
  const [listaAbierta, setListaAbierta] = useState<boolean>(false);
  const [indiceResaltado, setIndiceResaltado] = useState<number>(-1);
  const contenedorAutocompletadoRef = useRef<HTMLDivElement>(null);

  const [tipo, setTipo] = useState<TipoMovimiento>('entrada');
  const [cantidad, setCantidad] = useState<string>('');
  const [nota, setNota] = useState<string>('');

  const [errores, setErrores] = useState<ErroresMovimiento>({});
  const [registrando, setRegistrando] = useState<boolean>(false);
  const [errorRegistro, setErrorRegistro] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);

  const [filtroHistorialProducto, setFiltroHistorialProducto] = useState<string>('');
  const [movimientoAAnular, setMovimientoAAnular] = useState<Movimiento | null>(null);
  const [anulando, setAnulando] = useState<boolean>(false);
  const [errorAnulacion, setErrorAnulacion] = useState<string | null>(null);
  const [avisoHistorial, setAvisoHistorial] = useState<string | null>(null);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setErrorCarga(null);

    try {
      const [resProductos, resMovimientos] = await Promise.all([
        supabase
          .from('vista_productos')
          .select(
            'id, nombre, categoria, categoria_id, precio, stock_actual, stock_minimo, stock_bajo',
          )
          .order('nombre', {ascending: true}),
        supabase
          .from('movimientos')
          .select('id, producto_id, tipo, cantidad, nota, creado_en')
          .order('creado_en', {ascending: false})
          .order('id', {ascending: false}),
      ]);

      const primerError = resProductos.error ?? resMovimientos.error;

      if (primerError) {
        setErrorCarga(primerError.message);
        setProductos([]);
        setMovimientos([]);
      } else {
        setProductos((resProductos.data as ProductoVista[]) ?? []);
        setMovimientos((resMovimientos.data as Movimiento[]) ?? []);
      }
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : 'No fue posible cargar los movimientos.';
      setErrorCarga(mensaje);
      setProductos([]);
      setMovimientos([]);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarDatos();
  }, [cargarDatos]);

  useEffect(() => {
    function manejarClicExterior(evento: MouseEvent) {
      if (
        contenedorAutocompletadoRef.current &&
        !contenedorAutocompletadoRef.current.contains(evento.target as Node)
      ) {
        setListaAbierta(false);
        setIndiceResaltado(-1);
      }
    }

    document.addEventListener('mousedown', manejarClicExterior);
    return () => {
      document.removeEventListener('mousedown', manejarClicExterior);
    };
  }, []);

  const mapaProductos = useMemo(() => {
    const mapa = new Map<string, ProductoVista>();
    for (const prod of productos) {
      mapa.set(String(prod.id), prod);
    }
    return mapa;
  }, [productos]);

  const productoSeleccionado = useMemo(
    () => (productoId ? mapaProductos.get(productoId) ?? null : null),
    [mapaProductos, productoId],
  );

  const productosSugeridos = useMemo(() => {
    const termino = normalizarTexto(textoProducto.trim());
    if (termino === '') {
      return productos;
    }

    // Si el texto coincide exactamente con la etiqueta del producto ya elegido, muestra toda la lista
    if (
      productoSeleccionado &&
      textoProducto === `${productoSeleccionado.nombre} (stock: ${productoSeleccionado.stock_actual})`
    ) {
      return productos;
    }

    return productos.filter((prod) => normalizarTexto(prod.nombre).includes(termino));
  }, [productos, textoProducto, productoSeleccionado]);

  const movimientosFiltrados = useMemo(() => {
    if (filtroHistorialProducto === '') {
      return movimientos;
    }
    return movimientos.filter(
      (mov) => String(mov.producto_id) === filtroHistorialProducto,
    );
  }, [movimientos, filtroHistorialProducto]);

  function seleccionarProducto(prod: ProductoVista) {
    setProductoId(String(prod.id));
    setTextoProducto(`${prod.nombre} (stock: ${prod.stock_actual})`);
    setListaAbierta(false);
    setIndiceResaltado(-1);
    setErrorRegistro(null);
    setMensajeExito(null);
    if (errores.productoId) {
      setErrores((prev) => ({...prev, productoId: undefined}));
    }
  }

  function limpiarProductoSeleccionado() {
    setProductoId('');
    setTextoProducto('');
    setListaAbierta(true);
    setIndiceResaltado(-1);
    setErrorRegistro(null);
    setMensajeExito(null);
  }

  function manejarTeclasAutocompletado(evento: KeyboardEvent<HTMLInputElement>) {
    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      if (!listaAbierta) {
        setListaAbierta(true);
        setIndiceResaltado(productosSugeridos.length > 0 ? 0 : -1);
      } else if (productosSugeridos.length > 0) {
        setIndiceResaltado((prev) =>
          prev < productosSugeridos.length - 1 ? prev + 1 : 0,
        );
      }
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      if (listaAbierta && productosSugeridos.length > 0) {
        setIndiceResaltado((prev) =>
          prev > 0 ? prev - 1 : productosSugeridos.length - 1,
        );
      }
    } else if (evento.key === 'Enter' && listaAbierta && indiceResaltado >= 0) {
      evento.preventDefault();
      const elegido = productosSugeridos[indiceResaltado];
      if (elegido) {
        seleccionarProducto(elegido);
      }
    } else if (evento.key === 'Escape' && listaAbierta) {
      setListaAbierta(false);
      setIndiceResaltado(-1);
    }
  }

  function validarFormulario(): {valido: boolean; cantidadNumero: number | null} {
    const nuevosErrores: ErroresMovimiento = {};

    if (productoId === '') {
      nuevosErrores.productoId = 'Elige un producto de la lista.';
    }

    const cantidadNumero = parsearEnteroPositivo(cantidad);
    if (cantidad.trim() === '') {
      nuevosErrores.cantidad = 'Indica la cantidad.';
    } else if (cantidadNumero === null) {
      nuevosErrores.cantidad = 'Escribe un número entero mayor que 0.';
    }

    setErrores(nuevosErrores);

    return {
      valido: Object.keys(nuevosErrores).length === 0,
      cantidadNumero,
    };
  }

  async function manejarRegistro(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErrorRegistro(null);
    setMensajeExito(null);

    const {valido, cantidadNumero} = validarFormulario();
    if (!valido || cantidadNumero === null) {
      return;
    }

    setRegistrando(true);

    try {
      const productoIdValor = /^\d+$/.test(productoId)
        ? Number.parseInt(productoId, 10)
        : productoId;

      const {error} = await supabase.from('movimientos').insert({
        producto_id: productoIdValor,
        tipo,
        cantidad: cantidadNumero,
        nota: nota.trim() === '' ? null : nota.trim(),
      });

      if (error) {
        setErrorRegistro(error.message);
        return;
      }

      setProductoId('');
      setTextoProducto('');
      setListaAbierta(false);
      setTipo('entrada');
      setCantidad('');
      setNota('');
      setErrores({});
      setMensajeExito('Movimiento registrado.');

      onMovimientoRegistrado();
      await cargarDatos();
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : 'No fue posible registrar el movimiento.';
      setErrorRegistro(mensaje);
    } finally {
      setRegistrando(false);
    }
  }

  async function confirmarAnulacion(movimiento: Movimiento) {
    setAnulando(true);
    setErrorAnulacion(null);
    setAvisoHistorial(null);

    try {
      const tipoCompensatorio: TipoMovimiento =
        movimiento.tipo === 'entrada' ? 'salida' : 'entrada';

      const {error} = await supabase.from('movimientos').insert({
        producto_id: movimiento.producto_id,
        tipo: tipoCompensatorio,
        cantidad: movimiento.cantidad,
        nota: `Anulación de movimiento #${movimiento.id}`,
      });

      if (error) {
        setErrorAnulacion(error.message);
        return;
      }

      const prod = mapaProductos.get(String(movimiento.producto_id));
      const nombreProd = prod ? prod.nombre : `Producto #${movimiento.producto_id}`;
      setMovimientoAAnular(null);
      setAvisoHistorial(
        `Se anuló el movimiento #${movimiento.id} (${nombreProd}) mediante un registro inverso.`,
      );

      onMovimientoRegistrado();
      await cargarDatos();
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : 'No fue posible anular el movimiento.';
      setErrorAnulacion(mensaje);
    } finally {
      setAnulando(false);
    }
  }

  function renderConfirmacionAnular(mov: Movimiento) {
    if (!movimientoAAnular || String(movimientoAAnular.id) !== String(mov.id)) {
      return null;
    }

    const prod = mapaProductos.get(String(mov.producto_id));
    const nombreProd = prod ? prod.nombre : `Producto #${mov.producto_id}`;
    const tipoTexto = mov.tipo === 'entrada' ? 'entrada' : 'salida';
    const tipoInverso = mov.tipo === 'entrada' ? 'salida' : 'entrada';

    return (
      <div className="p-4 bg-[#fafbfc] border-t border-[#d8e0e8]">
        <p className="text-xs font-medium text-[#16202a]">
          ¿Anular esta {tipoTexto} de {mov.cantidad} unidades de {nombreProd}?
        </p>
        <p className="mt-1 text-xs text-[#52606d]">
          Se registrará una {tipoInverso} compensatoria por {mov.cantidad} unidades para
          ajustar el stock sin borrar el historial.
        </p>

        {errorAnulacion && (
          <div
            role="alert"
            className="mt-2.5 p-3 bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] text-xs font-medium flex items-start gap-2"
          >
            <AlertTriangle aria-hidden="true" className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorAnulacion}</span>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={anulando}
            onClick={() => {
              setMovimientoAAnular(null);
              setErrorAnulacion(null);
            }}
            className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-[#16202a] bg-white border border-[#d8e0e8] hover:border-[#52606d] disabled:opacity-60 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={anulando}
            onClick={() => void confirmarAnulacion(mov)}
            className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-white bg-[#b91c1c] hover:bg-[#991b1b] disabled:opacity-60 cursor-pointer"
          >
            {anulando ? 'Anulando...' : 'Confirmar anulación'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <section aria-labelledby="titulo-movimientos">
      <div className="mb-6">
        <h2
          id="titulo-movimientos"
          className="text-2xl font-semibold tracking-tight text-[#16202a]"
        >
          Registrar movimiento
        </h2>
        <p className="mt-1 text-sm text-[#52606d]">
          Una entrada suma al stock; una salida resta.
        </p>
      </div>

      {errorCarga && (
        <div
          role="alert"
          className="mb-6 p-4 bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] flex flex-wrap items-center justify-between gap-4"
        >
          <div>
            <p className="text-sm font-semibold">No se pudieron cargar los movimientos</p>
            <p className="mt-1 text-sm">{errorCarga}</p>
            <p className="mt-1 text-xs text-[#7f1d1d]">
              Verifica tu conexión a internet o la configuración de Supabase y pulsa «Reintentar».
            </p>
          </div>
          <button
            type="button"
            onClick={() => void cargarDatos()}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#b91c1c] bg-white border border-[#fecaca] hover:border-[#b91c1c] transition-colors cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Columna izquierda: formulario + aviso de rechazo */}
        <div className="lg:col-span-5">
          <form
            noValidate
            onSubmit={manejarRegistro}
            className="bg-white border border-[#d8e0e8] p-5 sm:p-6 space-y-5"
          >
            <div ref={contenedorAutocompletadoRef} className="relative">
              <label
                htmlFor="movimiento-producto"
                className="block text-sm font-medium text-[#16202a]"
              >
                Producto{' '}
                <span className="text-[#b91c1c]" aria-hidden="true">
                  *
                </span>
              </label>

              <div className="relative mt-1.5">
                <input
                  id="movimiento-producto"
                  type="text"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={listaAbierta}
                  aria-controls="lista-productos-mov"
                  aria-activedescendant={
                    indiceResaltado >= 0 && productosSugeridos[indiceResaltado]
                      ? `opcion-prod-${productosSugeridos[indiceResaltado].id}`
                      : undefined
                  }
                  aria-required="true"
                  aria-invalid={Boolean(errores.productoId)}
                  aria-describedby={errores.productoId ? 'error-mov-producto' : undefined}
                  disabled={cargando}
                  value={textoProducto}
                  onFocus={() => setListaAbierta(true)}
                  onChange={(e) => {
                    setTextoProducto(e.target.value);
                    setProductoId('');
                    setListaAbierta(true);
                    setIndiceResaltado(0);
                    setErrorRegistro(null);
                    setMensajeExito(null);
                    if (errores.productoId) {
                      setErrores((prev) => ({...prev, productoId: undefined}));
                    }
                  }}
                  onKeyDown={manejarTeclasAutocompletado}
                  placeholder={
                    cargando
                      ? 'Cargando productos...'
                      : 'Escribe para buscar un producto...'
                  }
                  className={`w-full min-h-[44px] pl-3 pr-10 py-2 text-sm text-[#16202a] placeholder:text-[#52606d] bg-white border disabled:bg-[#f4f6f8] ${
                    errores.productoId
                      ? 'border-[#b91c1c] focus:border-[#b91c1c]'
                      : 'border-[#d8e0e8] focus:border-[#146c43]'
                  }`}
                />

                {textoProducto !== '' && !cargando && (
                  <button
                    type="button"
                    onClick={limpiarProductoSeleccionado}
                    aria-label="Limpiar producto seleccionado"
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[#52606d] hover:text-[#16202a] cursor-pointer"
                  >
                    <X aria-hidden="true" className="w-4 h-4" />
                  </button>
                )}
              </div>

              {listaAbierta && !cargando && (
                <ul
                  id="lista-productos-mov"
                  role="listbox"
                  aria-label="Productos disponibles"
                  className="absolute z-20 left-0 right-0 mt-1 max-h-60 overflow-y-auto bg-white border border-[#d8e0e8] divide-y divide-[#eef2f6]"
                >
                  {productosSugeridos.length === 0 ? (
                    <li className="px-3 py-2.5 text-sm text-[#52606d]">
                      No hay productos que coincidan con «{textoProducto}».
                    </li>
                  ) : (
                    productosSugeridos.map((prod, idx) => {
                      const seleccionado = String(prod.id) === productoId;
                      const resaltado = idx === indiceResaltado;
                      return (
                        <li
                          key={prod.id}
                          id={`opcion-prod-${prod.id}`}
                          role="option"
                          aria-selected={seleccionado}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            seleccionarProducto(prod);
                          }}
                          className={`px-3 py-2.5 text-sm flex items-center justify-between gap-3 cursor-pointer ${
                            resaltado
                              ? 'bg-[#f4f8f6] text-[#146c43]'
                              : seleccionado
                                ? 'bg-[#fafbfc] font-medium text-[#16202a]'
                                : 'text-[#16202a] hover:bg-[#f9fafb]'
                          }`}
                        >
                          <span className="truncate">{prod.nombre}</span>
                          <span
                            className={`text-xs font-mono tabular-nums shrink-0 ${
                              prod.stock_bajo ? 'text-[#b91c1c]' : 'text-[#52606d]'
                            }`}
                          >
                            stock: {prod.stock_actual}
                          </span>
                        </li>
                      );
                    })
                  )}
                </ul>
              )}

              {errores.productoId && (
                <p
                  id="error-mov-producto"
                  className="mt-1.5 text-xs font-medium text-[#b91c1c]"
                >
                  {errores.productoId}
                </p>
              )}
            </div>

            <div>
              <span className="block text-sm font-medium text-[#16202a]">
                Tipo{' '}
                <span className="text-[#b91c1c]" aria-hidden="true">
                  *
                </span>
              </span>
              <div
                role="radiogroup"
                aria-label="Tipo de movimiento"
                className="mt-1.5 grid grid-cols-2 border border-[#d8e0e8] bg-[#fafbfc]"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={tipo === 'entrada'}
                  onClick={() => {
                    setTipo('entrada');
                    setErrorRegistro(null);
                    setMensajeExito(null);
                  }}
                  className={`min-h-[44px] px-3 py-2 text-sm font-medium transition-colors cursor-pointer focus-visible:relative focus-visible:z-10 ${
                    tipo === 'entrada'
                      ? 'bg-[#146c43] text-white'
                      : 'text-[#52606d] hover:text-[#16202a]'
                  }`}
                >
                  Entrada
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={tipo === 'salida'}
                  onClick={() => {
                    setTipo('salida');
                    setErrorRegistro(null);
                    setMensajeExito(null);
                  }}
                  className={`min-h-[44px] px-3 py-2 text-sm font-medium border-l border-[#d8e0e8] transition-colors cursor-pointer focus-visible:relative focus-visible:z-10 ${
                    tipo === 'salida'
                      ? 'bg-[#16202a] text-white'
                      : 'text-[#52606d] hover:text-[#16202a]'
                  }`}
                >
                  Salida
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="movimiento-cantidad"
                className="block text-sm font-medium text-[#16202a]"
              >
                Cantidad{' '}
                <span className="text-[#b91c1c]" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="movimiento-cantidad"
                type="text"
                inputMode="numeric"
                value={cantidad}
                onChange={(e) => {
                  setCantidad(e.target.value);
                  setErrorRegistro(null);
                  setMensajeExito(null);
                  if (errores.cantidad) {
                    setErrores((prev) => ({...prev, cantidad: undefined}));
                  }
                }}
                placeholder="Ej. 5"
                aria-required="true"
                aria-invalid={Boolean(errores.cantidad)}
                aria-describedby={errores.cantidad ? 'error-mov-cantidad' : undefined}
                className={`mt-1.5 w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums text-[#16202a] placeholder:text-[#52606d] bg-white border ${
                  errores.cantidad
                    ? 'border-[#b91c1c] focus:border-[#b91c1c]'
                    : 'border-[#d8e0e8] focus:border-[#146c43]'
                }`}
              />
              {errores.cantidad && (
                <p
                  id="error-mov-cantidad"
                  className="mt-1.5 text-xs font-medium text-[#b91c1c]"
                >
                  {errores.cantidad}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="movimiento-nota"
                className="block text-sm font-medium text-[#16202a]"
              >
                Nota <span className="font-normal text-[#52606d]">(opcional)</span>
              </label>
              <input
                id="movimiento-nota"
                type="text"
                value={nota}
                onChange={(e) => {
                  setNota(e.target.value);
                  setMensajeExito(null);
                }}
                placeholder="Ej. Compra al proveedor o venta"
                className="mt-1.5 w-full min-h-[44px] px-3 py-2 text-sm text-[#16202a] placeholder:text-[#52606d] bg-white border border-[#d8e0e8] focus:border-[#146c43]"
              />
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="submit"
                disabled={registrando}
                className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#146c43] hover:bg-[#0f5232] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {registrando ? 'Registrando...' : 'Registrar'}
              </button>
            </div>
          </form>

          {errorRegistro && (
            <div
              role="alert"
              className="mt-4 p-4 bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] text-sm flex items-start gap-2.5"
            >
              <AlertTriangle aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{errorRegistro}</span>
            </div>
          )}

          {mensajeExito && !errorRegistro && (
            <div
              role="status"
              className="mt-4 p-3.5 bg-[#f4f8f6] border border-[#cde0d5] text-[#146c43] text-sm font-medium"
            >
              {mensajeExito}
            </div>
          )}
        </div>

        {/* Columna derecha: historial del más reciente al más antiguo */}
        <div className="lg:col-span-7 bg-white border border-[#d8e0e8]">
          <div className="px-4 sm:px-5 py-3.5 border-b border-[#d8e0e8] bg-[#fafbfc] flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#16202a]">
                Historial de movimientos
              </h3>
              <p className="mt-0.5 text-xs font-mono tabular-nums text-[#52606d]">
                {cargando
                  ? '—'
                  : filtroHistorialProducto
                    ? `${movimientosFiltrados.length} de ${movimientos.length} registros`
                    : `${movimientos.length} registros`}
              </p>
            </div>

            <div className="sm:w-64">
              <label
                htmlFor="filtro-historial-producto"
                className="block text-xs font-medium text-[#16202a] mb-1"
              >
                Filtrar por producto
              </label>
              <select
                id="filtro-historial-producto"
                value={filtroHistorialProducto}
                onChange={(e) => {
                  setFiltroHistorialProducto(e.target.value);
                  setMovimientoAAnular(null);
                  setErrorAnulacion(null);
                }}
                className="w-full min-h-[40px] px-3 py-1.5 text-xs sm:text-sm text-[#16202a] bg-white border border-[#d8e0e8] focus:border-[#146c43] cursor-pointer"
              >
                <option value="">Todos los productos</option>
                {productos.map((prod) => (
                  <option key={prod.id} value={String(prod.id)}>
                    {prod.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {avisoHistorial && (
            <div
              role="status"
              className="px-4 sm:px-5 py-3 bg-[#f4f8f6] border-b border-[#cde0d5] text-[#146c43] text-xs sm:text-sm font-medium flex items-center justify-between gap-3"
            >
              <span>{avisoHistorial}</span>
              <button
                type="button"
                onClick={() => setAvisoHistorial(null)}
                className="text-xs underline underline-offset-2 cursor-pointer shrink-0"
              >
                Cerrar
              </button>
            </div>
          )}

          {cargando ? (
            <div className="divide-y divide-[#d8e0e8]" aria-busy="true">
              {[0, 1, 2, 3].map((fila) => (
                <div key={fila} className="px-4 sm:px-5 py-3.5 flex justify-between gap-4">
                  <div className="h-4 w-36 bg-[#e9eef3] animate-pulse" />
                  <div className="h-4 w-20 bg-[#e9eef3] animate-pulse" />
                </div>
              ))}
            </div>
          ) : movimientos.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-[#16202a]">
                Todavía no hay movimientos registrados.
              </p>
              <p className="mt-1 text-sm text-[#52606d]">
                Registra una entrada o una salida en el formulario para ver el historial.
              </p>
            </div>
          ) : movimientosFiltrados.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-[#16202a]">
                Este producto no tiene movimientos registrados todavía.
              </p>
              <button
                type="button"
                onClick={() => setFiltroHistorialProducto('')}
                className="mt-3 min-h-[40px] px-4 py-2 text-xs font-medium text-[#16202a] bg-white border border-[#d8e0e8] hover:border-[#52606d] cursor-pointer"
              >
                Ver todos los movimientos
              </button>
            </div>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[#d8e0e8] text-xs font-semibold text-[#52606d] bg-[#fafbfc]">
                      <th scope="col" className="py-3 pl-5 pr-3">
                        Fecha
                      </th>
                      <th scope="col" className="py-3 px-3">
                        Producto
                      </th>
                      <th scope="col" className="py-3 px-3">
                        Tipo
                      </th>
                      <th scope="col" className="py-3 px-3 text-right">
                        Cantidad
                      </th>
                      <th scope="col" className="py-3 px-3">
                        Nota
                      </th>
                      <th scope="col" className="py-3 pl-3 pr-5 text-right">
                        Acción
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d8e0e8] text-sm">
                    {movimientosFiltrados.map((mov) => {
                      const prod = mapaProductos.get(String(mov.producto_id));
                      const esEntrada = mov.tipo === 'entrada';
                      const confirmando =
                        movimientoAAnular &&
                        String(movimientoAAnular.id) === String(mov.id);

                      return (
                        <Fragment key={mov.id}>
                          <tr className="hover:bg-[#f9fafb] transition-colors">
                            <td className="py-3 pl-5 pr-3 font-mono tabular-nums text-xs text-[#52606d] whitespace-nowrap">
                              {formatearFecha(mov.creado_en)}
                            </td>
                            <td className="py-3 px-3 font-medium text-[#16202a]">
                              {prod ? prod.nombre : `Producto #${mov.producto_id}`}
                            </td>
                            <td
                              className={`py-3 px-3 font-medium whitespace-nowrap ${
                                esEntrada ? 'text-[#146c43]' : 'text-[#b91c1c]'
                              }`}
                            >
                              {esEntrada ? 'Entrada' : 'Salida'}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-[#16202a]">
                              {mov.cantidad}
                            </td>
                            <td className="py-3 px-3 text-[#52606d]">
                              {mov.nota && mov.nota.trim() !== '' ? mov.nota : '—'}
                            </td>
                            <td className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setErrorAnulacion(null);
                                  setMovimientoAAnular(confirmando ? null : mov);
                                }}
                                aria-expanded={Boolean(confirmando)}
                                className={`min-h-[32px] min-w-[44px] px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                                  confirmando
                                    ? 'bg-[#fef2f2] border-[#b91c1c] text-[#b91c1c]'
                                    : 'bg-white border-[#d8e0e8] text-[#16202a] hover:border-[#b91c1c] hover:text-[#b91c1c]'
                                }`}
                              >
                                Anular
                              </button>
                            </td>
                          </tr>
                          {confirmando && (
                            <tr>
                              <td colSpan={6} className="p-0">
                                {renderConfirmacionAnular(mov)}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <ul className="md:hidden divide-y divide-[#d8e0e8]">
                {movimientosFiltrados.map((mov) => {
                  const prod = mapaProductos.get(String(mov.producto_id));
                  const esEntrada = mov.tipo === 'entrada';
                  const confirmando =
                    movimientoAAnular && String(movimientoAAnular.id) === String(mov.id);

                  return (
                    <li key={mov.id}>
                      <div className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-[15px] font-medium text-[#16202a]">
                              {prod ? prod.nombre : `Producto #${mov.producto_id}`}
                            </p>
                            <p className="mt-0.5 text-xs font-mono tabular-nums text-[#52606d]">
                              {formatearFecha(mov.creado_en)}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <span
                              className={`block text-xs font-medium ${
                                esEntrada ? 'text-[#146c43]' : 'text-[#b91c1c]'
                              }`}
                            >
                              {esEntrada ? 'Entrada' : 'Salida'}
                            </span>
                            <span className="font-mono tabular-nums text-sm font-semibold text-[#16202a]">
                              {mov.cantidad}
                            </span>
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-3">
                          <p className="text-xs text-[#52606d]">
                            {mov.nota && mov.nota.trim() !== '' ? mov.nota : 'Sin nota'}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setErrorAnulacion(null);
                              setMovimientoAAnular(confirmando ? null : mov);
                            }}
                            aria-expanded={Boolean(confirmando)}
                            className={`min-h-[36px] min-w-[44px] px-3 py-1.5 text-xs font-medium border transition-colors shrink-0 cursor-pointer ${
                              confirmando
                                ? 'bg-[#fef2f2] border-[#b91c1c] text-[#b91c1c]'
                                : 'bg-white border-[#d8e0e8] text-[#16202a] hover:border-[#b91c1c] hover:text-[#b91c1c]'
                            }`}
                          >
                            Anular
                          </button>
                        </div>
                      </div>

                      {renderConfirmacionAnular(mov)}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
