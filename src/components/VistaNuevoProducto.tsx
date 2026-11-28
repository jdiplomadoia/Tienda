import AddBoxRoundedIcon from '@mui/icons-material/AddBoxRounded';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import {
  Alert,
  AlertTitle,
  Box,
  Breadcrumbs,
  Button,
  Card,
  CardContent,
  FormControl,
  FormHelperText,
  FormLabel,
  Grid,
  InputAdornment,
  Link,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {type FormEvent, type KeyboardEvent, useCallback, useEffect, useState} from 'react';
import {supabase} from '../supabase';
import {PALETA} from '../theme';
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
    <Box component="section" aria-labelledby="titulo-nuevo-producto">
      <Breadcrumbs aria-label="Ruta de navegación" sx={{mb: 1, fontSize: '0.8125rem'}}>
        <Link
          component="button"
          type="button"
          underline="hover"
          color="text.secondary"
          onClick={onCancelar}
          sx={{fontWeight: 500, cursor: 'pointer'}}
        >
          Inventario
        </Link>
        <Typography color="text.primary" sx={{fontSize: '0.8125rem', fontWeight: 600}}>
          Nuevo producto
        </Typography>
      </Breadcrumbs>

      <Box sx={{display: 'flex', alignItems: 'center', gap: 1.5}}>
        <Box
          aria-hidden="true"
          sx={{
            width: 44,
            height: 44,
            borderRadius: 3,
            bgcolor: '#fff0d6',
            color: '#c25e00',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <AddBoxRoundedIcon sx={{fontSize: 24}} />
        </Box>
        <Typography
          id="titulo-nuevo-producto"
          variant="h4"
          component="h2"
          sx={{color: PALETA.charcoalBlue, fontSize: {xs: '1.5rem', sm: '1.75rem'}}}
        >
          Nuevo producto
        </Typography>
      </Box>

      {errorCategorias && (
        <Alert
          severity="error"
          sx={{mt: 2.5, maxWidth: 640}}
          action={
            <Button
              color="inherit"
              size="small"
              variant="outlined"
              onClick={() => void cargarCategorias()}
              sx={{minHeight: 38}}
            >
              Reintentar
            </Button>
          }
        >
          <AlertTitle sx={{fontWeight: 700}}>
            No se pudieron cargar las categorías
          </AlertTitle>
          {errorCategorias}
          <Typography variant="caption" sx={{mt: 0.5, display: 'block'}}>
            Verifica tu conexión a internet o Supabase y pulsa «Reintentar».
          </Typography>
        </Alert>
      )}

      <Card
        sx={{
          mt: 2.5,
          maxWidth: 640,
          borderTop: `4px solid ${PALETA.pacificCyan}`,
        }}
      >
        <CardContent sx={{p: {xs: 2.5, sm: 3.5}}}>
          <Box component="form" noValidate onSubmit={manejarEnvio}>
            <Stack spacing={2.75}>
              <FormControl fullWidth error={Boolean(errores.nombre)}>
                <FormLabel
                  htmlFor="producto-nombre"
                  sx={{
                    mb: 0.75,
                    fontSize: '0.875rem',
                    fontWeight: 600,
                    color: PALETA.charcoalBlue,
                  }}
                >
                  Nombre{' '}
                  <Box component="span" sx={{color: 'error.main'}} aria-hidden="true">
                    *
                  </Box>
                </FormLabel>
                <TextField
                  id="producto-nombre"
                  fullWidth
                  value={nombre}
                  onChange={(e) => {
                    setNombre(e.target.value);
                    if (errores.nombre) {
                      setErrores((prev) => ({...prev, nombre: undefined}));
                    }
                  }}
                  placeholder="Ej. Aceite 1 L"
                  error={Boolean(errores.nombre)}
                  helperText={errores.nombre}
                  slotProps={{
                    htmlInput: {
                      'aria-required': 'true',
                    },
                    input: {
                      sx: {minHeight: 44},
                    },
                  }}
                />
              </FormControl>

              <FormControl fullWidth error={Boolean(errores.categoriaId)}>
                <FormLabel
                  htmlFor="producto-categoria"
                  sx={{
                    mb: 0.75,
                    fontSize: '0.875rem',
                    fontWeight: 600,
                    color: PALETA.charcoalBlue,
                  }}
                >
                  Categoría{' '}
                  <Box component="span" sx={{color: 'error.main'}} aria-hidden="true">
                    *
                  </Box>
                </FormLabel>
                <Select
                  id="producto-categoria"
                  displayEmpty
                  value={categoriaId}
                  disabled={cargandoCategorias}
                  onChange={(e) => {
                    setCategoriaId(String(e.target.value));
                    if (errores.categoriaId) {
                      setErrores((prev) => ({...prev, categoriaId: undefined}));
                    }
                  }}
                  inputProps={{
                    'aria-required': 'true',
                  }}
                  sx={{minHeight: 44}}
                  renderValue={(valor) => {
                    if (!valor) {
                      return (
                        <Box component="span" sx={{color: 'text.secondary'}}>
                          {cargandoCategorias
                            ? 'Cargando categorías...'
                            : 'Selecciona una categoría'}
                        </Box>
                      );
                    }
                    const encontrada = categorias.find(
                      (c) => String(c.id) === String(valor),
                    );
                    return encontrada ? encontrada.nombre : 'Selecciona una categoría';
                  }}
                >
                  {categorias.map((categoria) => (
                    <MenuItem key={categoria.id} value={String(categoria.id)}>
                      {categoria.nombre}
                    </MenuItem>
                  ))}
                </Select>
                {errores.categoriaId && (
                  <FormHelperText>{errores.categoriaId}</FormHelperText>
                )}
              </FormControl>

              <Grid container spacing={2}>
                <Grid size={{xs: 12, sm: 6}}>
                  <FormControl fullWidth error={Boolean(errores.precio)}>
                    <FormLabel
                      htmlFor="producto-precio"
                      sx={{
                        mb: 0.75,
                        fontSize: '0.875rem',
                        fontWeight: 600,
                        color: PALETA.charcoalBlue,
                      }}
                    >
                      Precio de venta{' '}
                      <Box component="span" sx={{color: 'error.main'}} aria-hidden="true">
                        *
                      </Box>
                    </FormLabel>
                    <TextField
                      id="producto-precio"
                      fullWidth
                      value={precio}
                      onChange={(e) => manejarCambioPrecio(e.target.value)}
                      onKeyDown={manejarTeclaPrecio}
                      placeholder="12.500"
                      error={Boolean(errores.precio)}
                      helperText={errores.precio}
                      slotProps={{
                        htmlInput: {
                          inputMode: 'numeric',
                          'aria-required': 'true',
                          className: 'font-mono-num',
                        },
                        input: {
                          sx: {minHeight: 44},
                          startAdornment: (
                            <InputAdornment position="start">
                              <Typography
                                sx={{
                                  fontFamily: '"IBM Plex Mono", monospace',
                                  fontWeight: 600,
                                  color: PALETA.charcoalBlue,
                                }}
                              >
                                $
                              </Typography>
                            </InputAdornment>
                          ),
                        },
                      }}
                    />
                  </FormControl>
                </Grid>

                <Grid size={{xs: 12, sm: 6}}>
                  <FormControl fullWidth error={Boolean(errores.stockMinimo)}>
                    <FormLabel
                      htmlFor="producto-stock-minimo"
                      sx={{
                        mb: 0.75,
                        fontSize: '0.875rem',
                        fontWeight: 600,
                        color: PALETA.charcoalBlue,
                      }}
                    >
                      Stock mínimo{' '}
                      <Box component="span" sx={{color: 'error.main'}} aria-hidden="true">
                        *
                      </Box>
                    </FormLabel>
                    <TextField
                      id="producto-stock-minimo"
                      fullWidth
                      value={stockMinimo}
                      onChange={(e) => {
                        setStockMinimo(e.target.value);
                        if (errores.stockMinimo) {
                          setErrores((prev) => ({...prev, stockMinimo: undefined}));
                        }
                      }}
                      placeholder="4"
                      error={Boolean(errores.stockMinimo)}
                      helperText={
                        errores.stockMinimo ??
                        'Si el stock llega a este número o menos, sale la alerta.'
                      }
                      slotProps={{
                        htmlInput: {
                          inputMode: 'numeric',
                          'aria-required': 'true',
                          className: 'font-mono-num',
                        },
                        input: {
                          sx: {minHeight: 44},
                        },
                      }}
                    />
                  </FormControl>
                </Grid>
              </Grid>

              <Alert
                severity="info"
                icon={<InfoOutlinedIcon fontSize="small" />}
                sx={{
                  bgcolor: '#edf7fa',
                  color: PALETA.charcoalBlue,
                  border: `1px solid #b8e1ec`,
                  '& .MuiAlert-icon': {color: PALETA.pacificCyan},
                }}
              >
                El producto empieza con stock 0. El stock solo cambia cuando registras una
                entrada o una salida.
              </Alert>

              {errorSupabase && (
                <Alert severity="error">
                  <AlertTitle sx={{fontWeight: 600}}>{errorSupabase}</AlertTitle>
                  Revisa los datos o tu conexión e intenta guardar de nuevo.
                </Alert>
              )}

              <Box
                sx={{
                  pt: 0.5,
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'flex-end',
                  gap: 1.5,
                }}
              >
                <Button
                  type="button"
                  variant="outlined"
                  color="info"
                  onClick={onCancelar}
                  disabled={guardando}
                  sx={{minHeight: 44, px: 2.5}}
                >
                  Cancelar
                </Button>

                <Button
                  type="submit"
                  variant="contained"
                  color="secondary"
                  disabled={guardando}
                  sx={{
                    minHeight: 44,
                    px: 3,
                    fontWeight: 700,
                    color: PALETA.graphite,
                  }}
                >
                  {guardando ? 'Guardando...' : 'Guardar producto'}
                </Button>
              </Box>
            </Stack>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
