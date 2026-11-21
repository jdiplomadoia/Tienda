import {AlertTriangle} from 'lucide-react';
import {type FormEvent, useCallback, useEffect, useMemo, useState} from 'react';
import {supabase} from '../supabase';
import type {Movimiento, ProductoVista, TipoMovimiento} from '../types';

interface VistaMovimientosProps {
  onMovimientoRegistrado: () => void;
}

interface ErroresMovimiento {
  productoId?: string;
  cantidad?: string;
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
  const [tipo, setTipo] = useState<TipoMovimiento>('entrada');
  const [cantidad, setCantidad] = useState<string>('');
  const [nota, setNota] = useState<string>('');

  const [errores, setErrores] = useState<ErroresMovimiento>({});
  const [registrando, setRegistrando] = useState<boolean>(false);
  const [errorRegistro, setErrorRegistro] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);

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

  const mapaProductos = useMemo(() => {
    const mapa = new Map<string, ProductoVista>();
    for (const prod of productos) {
      mapa.set(String(prod.id), prod);
    }
    return mapa;
  }, [productos]);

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

            <div>
              <label
                htmlFor="movimiento-producto"
                className="block text-sm font-medium text-[#16202a]"
              >
                Producto{' '}
                <span className="text-[#b91c1c]" aria-hidden="true">
                  *
                </span>
              </label>
              <select
                id="movimiento-producto"
                value={productoId}
                disabled={cargando}
                onChange={(e) => {
                  setProductoId(e.target.value);
                  setErrorRegistro(null);
                  setMensajeExito(null);
                  if (errores.productoId) {
                    setErrores((prev) => ({...prev, productoId: undefined}));
                  }
                }}
                aria-required="true"
                aria-invalid={Boolean(errores.productoId)}
                aria-describedby={errores.productoId ? 'error-mov-producto' : undefined}
                className={`mt-1.5 w-full min-h-[44px] px-3 py-2 text-sm text-[#16202a] bg-white border cursor-pointer disabled:bg-[#f4f6f8] ${
                  errores.productoId
                    ? 'border-[#b91c1c] focus:border-[#b91c1c]'
                    : 'border-[#d8e0e8] focus:border-[#146c43]'
                }`}
              >
                <option value="">
                  {cargando ? 'Cargando productos...' : 'Selecciona un producto'}
                </option>
                {productos.map((prod) => (
                  <option key={prod.id} value={String(prod.id)}>
                    {prod.nombre} (stock: {prod.stock_actual})
                  </option>
                ))}
              </select>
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
          <div className="px-4 sm:px-5 py-3 border-b border-[#d8e0e8] bg-[#fafbfc] flex items-center justify-between gap-4">
            <h3 className="text-sm font-semibold text-[#16202a]">
              Historial de movimientos
            </h3>
            <span className="text-xs font-mono tabular-nums text-[#52606d]">
              {cargando ? '—' : `${movimientos.length} registros`}
            </span>
          </div>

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
                      <th scope="col" className="py-3 pl-3 pr-5">
                        Nota
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#d8e0e8] text-sm">
                    {movimientos.map((mov) => {
                      const prod = mapaProductos.get(String(mov.producto_id));
                      const esEntrada = mov.tipo === 'entrada';
                      return (
                        <tr key={mov.id} className="hover:bg-[#f9fafb] transition-colors">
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
                          <td className="py-3 pl-3 pr-5 text-[#52606d]">
                            {mov.nota && mov.nota.trim() !== '' ? mov.nota : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <ul className="md:hidden divide-y divide-[#d8e0e8]">
                {movimientos.map((mov) => {
                  const prod = mapaProductos.get(String(mov.producto_id));
                  const esEntrada = mov.tipo === 'entrada';
                  return (
                    <li key={mov.id} className="p-4">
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
                      {mov.nota && mov.nota.trim() !== '' && (
                        <p className="mt-2 text-xs text-[#52606d]">{mov.nota}</p>
                      )}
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
