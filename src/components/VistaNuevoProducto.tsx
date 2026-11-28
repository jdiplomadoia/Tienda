import {Info} from 'lucide-react';
import {type FormEvent, type KeyboardEvent, useCallback, useEffect, useState} from 'react';
import {supabase} from '../supabase';
import type {Categoria} from '../types';

interface VistaNuevoProductoProps {
  onCancelar: () => void;
  onGuardado: () => void;
}

interface ErroresFormulario {
  nombre?: string;
  categoriaId?: string;
  precio?: string;
  stockMinimo?: string;
}

function formatearMiles(digitos: string): string {
  if (digitos === '') {
    return '';
  }
  const sinCerosIzquierda = digitos.replace(/^0+(?=\d)/, '');
  return sinCerosIzquierda.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function parsearPrecioEntero(valor: string): number | null {
  const limpio = valor.trim();
  if (limpio === '') {
    return null;
  }

  if (/^\d+$/.test(limpio)) {
    return Number.parseInt(limpio, 10);
  }
  if (/^\d{1,3}(\.\d{3})+$/.test(limpio)) {
    return Number.parseInt(limpio.replace(/\./g, ''), 10);
  }

  return null;
}

function parsearEnteroNoNegativo(valor: string): number | null {
  const limpio = valor.trim();
  if (!/^\d+$/.test(limpio)) {
    return null;
  }
  return Number.parseInt(limpio, 10);
}

export function VistaNuevoProducto({onCancelar, onGuardado}: VistaNuevoProductoProps) {
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [cargandoCategorias, setCargandoCategorias] = useState<boolean>(true);
  const [errorCategorias, setErrorCategorias] = useState<string | null>(null);

  const [nombre, setNombre] = useState<string>('');
  const [categoriaId, setCategoriaId] = useState<string>('');
  const [precio, setPrecio] = useState<string>('');
  const [stockMinimo, setStockMinimo] = useState<string>('');

  const [errores, setErrores] = useState<ErroresFormulario>({});
  const [guardando, setGuardando] = useState<boolean>(false);
  const [errorSupabase, setErrorSupabase] = useState<string | null>(null);

  const cargarCategorias = useCallback(async () => {
    setCargandoCategorias(true);
    setErrorCategorias(null);

    try {
      const {data, error} = await supabase
        .from('categorias')
        .select('id, nombre')
        .order('nombre', {ascending: true});

      if (error) {
        setErrorCategorias(error.message);
        setCategorias([]);
      } else {
        setCategorias((data as Categoria[]) ?? []);
      }
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : 'No fue posible cargar las categorías.';
      setErrorCategorias(mensaje);
      setCategorias([]);
    } finally {
      setCargandoCategorias(false);
    }
  }, []);

  useEffect(() => {
    void cargarCategorias();
  }, [cargarCategorias]);

  function manejarCambioPrecio(valorIngresado: string) {
    const soloDigitos = valorIngresado.replace(/\D/g, '');
    setPrecio(formatearMiles(soloDigitos));
    if (errores.precio) {
      setErrores((prev) => ({...prev, precio: undefined}));
    }
  }

  function manejarTeclaPrecio(evento: KeyboardEvent<HTMLInputElement>) {
    if (evento.key !== 'Backspace') {
      return;
    }

    const input = evento.currentTarget;
    const inicio = input.selectionStart ?? 0;
    const fin = input.selectionEnd ?? 0;

    // Si el cursor está justo después de un punto de miles, borra también el dígito previo
    if (inicio === fin && inicio > 1 && precio[inicio - 1] === '.') {
      evento.preventDefault();
      const nuevoCrudo = precio.slice(0, inicio - 2) + precio.slice(inicio);
      const soloDigitos = nuevoCrudo.replace(/\D/g, '');
      setPrecio(formatearMiles(soloDigitos));
    }
  }

  function validarFormulario(): {
    valido: boolean;
    precioNumero: number | null;
    stockMinimoNumero: number | null;
  } {
    const nuevosErrores: ErroresFormulario = {};

    if (nombre.trim() === '') {
      nuevosErrores.nombre = 'Escribe el nombre del producto.';
    }

    if (categoriaId === '') {
      nuevosErrores.categoriaId = 'Elige una categoría de la lista.';
    }

    const precioNumero = parsearPrecioEntero(precio);
    if (precio.trim() === '') {
      nuevosErrores.precio = 'Indica el precio de venta en pesos.';
    } else if (precioNumero === null || precioNumero < 0) {
      nuevosErrores.precio = 'Escribe un valor entero sin decimales (ej. 12.500).';
    }

    const stockMinimoNumero = parsearEnteroNoNegativo(stockMinimo);
    if (stockMinimo.trim() === '') {
      nuevosErrores.stockMinimo = 'Indica el stock mínimo.';
    } else if (stockMinimoNumero === null) {
      nuevosErrores.stockMinimo = 'Escribe un número entero igual o mayor que 0.';
    }

    setErrores(nuevosErrores);

    return {
      valido: Object.keys(nuevosErrores).length === 0,
      precioNumero,
      stockMinimoNumero,
    };
  }

  async function manejarEnvio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErrorSupabase(null);

    const {valido, precioNumero, stockMinimoNumero} = validarFormulario();
    if (!valido || precioNumero === null || stockMinimoNumero === null) {
      return;
    }

    setGuardando(true);

    try {
      const categoriaIdValor = /^\d+$/.test(categoriaId)
        ? Number.parseInt(categoriaId, 10)
        : categoriaId;

      const {error} = await supabase.from('productos').insert({
        nombre: nombre.trim(),
        categoria_id: categoriaIdValor,
        precio: precioNumero,
        stock_actual: 0,
        stock_minimo: stockMinimoNumero,
      });

      if (error) {
        setErrorSupabase(error.message);
        return;
      }

      onGuardado();
    } catch (err) {
      const mensaje =
        err instanceof Error ? err.message : 'No fue posible guardar el producto.';
      setErrorSupabase(mensaje);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section aria-labelledby="titulo-nuevo-producto">
      <nav
        aria-label="Ruta de navegación"
        className="mb-2 flex items-center gap-2 text-xs text-[#52606d]"
      >
        <button
          type="button"
          onClick={onCancelar}
          className="hover:text-[#16202a] hover:underline underline-offset-2 cursor-pointer"
        >
          Inventario
        </button>
        <span aria-hidden="true">/</span>
        <span className="text-[#16202a] font-medium">Nuevo producto</span>
      </nav>

      <h2
        id="titulo-nuevo-producto"
        className="text-2xl font-semibold tracking-tight text-[#16202a]"
      >
        Nuevo producto
      </h2>

      {errorCategorias && (
        <div
          role="alert"
          className="mt-5 max-w-[640px] p-4 bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] flex flex-wrap items-center justify-between gap-3"
        >
          <div>
            <p className="text-sm font-semibold">No se pudieron cargar las categorías</p>
            <p className="mt-1 text-sm">{errorCategorias}</p>
            <p className="mt-1 text-xs text-[#7f1d1d]">
              Verifica tu conexión a internet o Supabase y pulsa «Reintentar».
            </p>
          </div>
          <button
            type="button"
            onClick={() => void cargarCategorias()}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#b91c1c] bg-white border border-[#fecaca] hover:border-[#b91c1c] transition-colors cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      <form
        noValidate
        onSubmit={manejarEnvio}
        className="mt-5 max-w-[640px] bg-white border border-[#d8e0e8] p-5 sm:p-6 space-y-5"
      >
        <div>
          <label
            htmlFor="producto-nombre"
            className="block text-sm font-medium text-[#16202a]"
          >
            Nombre{' '}
            <span className="text-[#b91c1c]" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id="producto-nombre"
            type="text"
            value={nombre}
            onChange={(e) => {
              setNombre(e.target.value);
              if (errores.nombre) {
                setErrores((prev) => ({...prev, nombre: undefined}));
              }
            }}
            placeholder="Ej. Aceite 1 L"
            aria-required="true"
            aria-invalid={Boolean(errores.nombre)}
            aria-describedby={errores.nombre ? 'error-nombre' : undefined}
            className={`mt-1.5 w-full min-h-[44px] px-3 py-2 text-sm text-[#16202a] placeholder:text-[#52606d] bg-white border ${
              errores.nombre
                ? 'border-[#b91c1c] focus:border-[#b91c1c]'
                : 'border-[#d8e0e8] focus:border-[#146c43]'
            }`}
          />
          {errores.nombre && (
            <p id="error-nombre" className="mt-1.5 text-xs font-medium text-[#b91c1c]">
              {errores.nombre}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="producto-categoria"
            className="block text-sm font-medium text-[#16202a]"
          >
            Categoría{' '}
            <span className="text-[#b91c1c]" aria-hidden="true">
              *
            </span>
          </label>
          <select
            id="producto-categoria"
            value={categoriaId}
            disabled={cargandoCategorias}
            onChange={(e) => {
              setCategoriaId(e.target.value);
              if (errores.categoriaId) {
                setErrores((prev) => ({...prev, categoriaId: undefined}));
              }
            }}
            aria-required="true"
            aria-invalid={Boolean(errores.categoriaId)}
            aria-describedby={errores.categoriaId ? 'error-categoria' : undefined}
            className={`mt-1.5 w-full min-h-[44px] px-3 py-2 text-sm text-[#16202a] bg-white border cursor-pointer disabled:bg-[#f4f6f8] ${
              errores.categoriaId
                ? 'border-[#b91c1c] focus:border-[#b91c1c]'
                : 'border-[#d8e0e8] focus:border-[#146c43]'
            }`}
          >
            <option value="">
              {cargandoCategorias ? 'Cargando categorías...' : 'Selecciona una categoría'}
            </option>
            {categorias.map((categoria) => (
              <option key={categoria.id} value={String(categoria.id)}>
                {categoria.nombre}
              </option>
            ))}
          </select>
          {errores.categoriaId && (
            <p id="error-categoria" className="mt-1.5 text-xs font-medium text-[#b91c1c]">
              {errores.categoriaId}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="producto-precio"
              className="block text-sm font-medium text-[#16202a]"
            >
              Precio de venta{' '}
              <span className="text-[#b91c1c]" aria-hidden="true">
                *
              </span>
            </label>
            <div
              className={`mt-1.5 flex items-stretch bg-white border focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#146c43] ${
                errores.precio
                  ? 'border-[#b91c1c] focus-within:border-[#b91c1c]'
                  : 'border-[#d8e0e8] focus-within:border-[#146c43]'
              }`}
            >
              <span
                aria-hidden="true"
                className="px-3 flex items-center text-sm font-mono text-[#52606d] bg-[#fafbfc] border-r border-[#d8e0e8] select-none"
              >
                $
              </span>
              <input
                id="producto-precio"
                type="text"
                inputMode="numeric"
                value={precio}
                onChange={(e) => manejarCambioPrecio(e.target.value)}
                onKeyDown={manejarTeclaPrecio}
                placeholder="12.500"
                aria-required="true"
                aria-invalid={Boolean(errores.precio)}
                aria-describedby={errores.precio ? 'error-precio' : undefined}
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums text-[#16202a] placeholder:text-[#52606d] bg-white focus:outline-none"
              />
            </div>
            {errores.precio && (
              <p id="error-precio" className="mt-1.5 text-xs font-medium text-[#b91c1c]">
                {errores.precio}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="producto-stock-minimo"
              className="block text-sm font-medium text-[#16202a]"
            >
              Stock mínimo{' '}
              <span className="text-[#b91c1c]" aria-hidden="true">
                *
              </span>
            </label>
            <input
              id="producto-stock-minimo"
              type="text"
              inputMode="numeric"
              value={stockMinimo}
              onChange={(e) => {
                setStockMinimo(e.target.value);
                if (errores.stockMinimo) {
                  setErrores((prev) => ({...prev, stockMinimo: undefined}));
                }
              }}
              placeholder="4"
              aria-required="true"
              aria-invalid={Boolean(errores.stockMinimo)}
              aria-describedby={
                errores.stockMinimo ? 'error-stock-minimo' : 'ayuda-stock-minimo'
              }
              className={`mt-1.5 w-full min-h-[44px] px-3 py-2 text-sm font-mono tabular-nums text-[#16202a] placeholder:text-[#52606d] bg-white border ${
                errores.stockMinimo
                  ? 'border-[#b91c1c] focus:border-[#b91c1c]'
                  : 'border-[#d8e0e8] focus:border-[#146c43]'
              }`}
            />
            {errores.stockMinimo ? (
              <p
                id="error-stock-minimo"
                className="mt-1.5 text-xs font-medium text-[#b91c1c]"
              >
                {errores.stockMinimo}
              </p>
            ) : (
              <p id="ayuda-stock-minimo" className="mt-1.5 text-xs text-[#52606d]">
                Si el stock llega a este número o menos, sale la alerta.
              </p>
            )}
          </div>
        </div>

        <div className="p-3.5 bg-[#f4f8f6] border border-[#cde0d5] text-[#146c43] flex items-start gap-2.5 text-sm">
          <Info aria-hidden="true" className="w-4 h-4 mt-0.5 shrink-0" />
          <p>
            El producto empieza con stock 0. El stock solo cambia cuando registras una
            entrada o una salida.
          </p>
        </div>

        {errorSupabase && (
          <div
            role="alert"
            className="p-3.5 bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] text-sm"
          >
            <p className="font-medium">{errorSupabase}</p>
            <p className="mt-1 text-xs text-[#7f1d1d]">
              Revisa los datos o tu conexión e intenta guardar de nuevo.
            </p>
          </div>
        )}

        <div className="pt-1 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancelar}
            disabled={guardando}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#16202a] bg-white border border-[#d8e0e8] hover:border-[#52606d] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="submit"
            disabled={guardando}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#146c43] hover:bg-[#0f5232] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {guardando ? 'Guardando...' : 'Guardar producto'}
          </button>
        </div>
      </form>
    </section>
  );
}
