import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import SwapHorizRoundedIcon from '@mui/icons-material/SwapHorizRounded';
import {
  Alert,
  AlertTitle,
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Collapse,
  Divider,
  FormControl,
  FormHelperText,
  FormLabel,
  Grid,
  MenuItem,
  Paper,
  Select,
  Skeleton,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import {Fragment, type FormEvent, useCallback, useEffect, useMemo, useState} from 'react';
import {supabase} from '../supabase';
import {PALETA} from '../theme';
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

  const movimientosFiltrados = useMemo(() => {
    if (filtroHistorialProducto === '') {
      return movimientos;
    }
    return movimientos.filter(
      (mov) => String(mov.producto_id) === filtroHistorialProducto,
    );
  }, [movimientos, filtroHistorialProducto]);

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

      const nombreProd = productoSeleccionado?.nombre ?? 'producto';
      const etiquetaTipo = tipo === 'entrada' ? 'Entrada' : 'Salida';

      setProductoId('');
      setTipo('entrada');
      setCantidad('');
      setNota('');
      setErrores({});
      setMensajeExito(`¡Listo! ${etiquetaTipo} de ${cantidadNumero} registrada en ${nombreProd}.`);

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
    const confirmando = Boolean(
      movimientoAAnular && String(movimientoAAnular.id) === String(mov.id),
    );
    const prod = mapaProductos.get(String(mov.producto_id));
    const nombreProd = prod ? prod.nombre : `Producto #${mov.producto_id}`;
    const tipoTexto = mov.tipo === 'entrada' ? 'entrada' : 'salida';
    const tipoInverso = mov.tipo === 'entrada' ? 'salida' : 'entrada';

    return (
      <Collapse in={confirmando} unmountOnExit>
        <Paper
          elevation={0}
          sx={{
            p: 2,
            borderRadius: 0,
            bgcolor: '#f8fbfd',
            borderTop: `1px solid ${PALETA.border}`,
          }}
        >
          <Typography
            variant="caption"
            color="text.primary"
            sx={{display: 'block', fontWeight: 700}}
          >
            ¿Anular esta {tipoTexto} de {mov.cantidad} unidades de {nombreProd}?
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{mt: 0.5, display: 'block'}}
          >
            Se registrará una {tipoInverso} compensatoria por {mov.cantidad} unidades para
            ajustar el stock sin borrar el historial.
          </Typography>

          {errorAnulacion && (
            <Alert severity="error" sx={{mt: 1.5}}>
              {errorAnulacion}
            </Alert>
          )}

          <Box sx={{mt: 1.5, display: 'flex', justifyContent: 'flex-end', gap: 1}}>
            <Button
              type="button"
              size="small"
              variant="outlined"
              color="info"
              disabled={anulando}
              onClick={() => {
                setMovimientoAAnular(null);
                setErrorAnulacion(null);
              }}
              sx={{minHeight: 38}}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              size="small"
              variant="contained"
              color="error"
              disabled={anulando}
              onClick={() => void confirmarAnulacion(mov)}
              sx={{minHeight: 38}}
            >
              {anulando ? 'Anulando...' : 'Confirmar anulación'}
            </Button>
          </Box>
        </Paper>
      </Collapse>
    );
  }

  return (
    <Box component="section" aria-labelledby="titulo-movimientos">
      <Box
        sx={{
          mb: 3,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
        }}
      >
        <Box
          aria-hidden="true"
          sx={{
            width: 44,
            height: 44,
            borderRadius: 3,
            bgcolor: '#e3f5fa',
            color: PALETA.pacificCyan,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <SwapHorizRoundedIcon sx={{fontSize: 24}} />
        </Box>
        <Box>
          <Typography
            id="titulo-movimientos"
            variant="h4"
            component="h2"
            sx={{color: PALETA.charcoalBlue, fontSize: {xs: '1.5rem', sm: '1.75rem'}}}
          >
            Registrar movimiento
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{mt: 0.25}}>
            Una entrada suma al stock; una salida resta.
          </Typography>
        </Box>
      </Box>

      {errorCarga && (
        <Alert
          severity="error"
          sx={{mb: 3}}
          action={
            <Button
              color="inherit"
              size="small"
              variant="outlined"
              onClick={() => void cargarDatos()}
              sx={{minHeight: 40}}
            >
              Reintentar
            </Button>
          }
        >
          <AlertTitle sx={{fontWeight: 700}}>
            No se pudieron cargar los movimientos
          </AlertTitle>
          {errorCarga}
          <Typography variant="caption" sx={{mt: 0.5, display: 'block'}}>
            Verifica tu conexión a internet o la configuración de Supabase y pulsa «Reintentar».
          </Typography>
        </Alert>
      )}

      <Grid container spacing={3} sx={{alignItems: 'flex-start'}}>
        {/* Formulario */}
        <Grid size={{xs: 12, lg: 5}}>
          <Card sx={{borderTop: `4px solid ${PALETA.pacificCyan}`}}>
            <CardContent sx={{p: {xs: 2.5, sm: 3}}}>
              <Box component="form" noValidate onSubmit={manejarRegistro}>
                <Stack spacing={2.5}>
                  <FormControl fullWidth error={Boolean(errores.productoId)}>
                    <FormLabel
                      htmlFor="movimiento-producto"
                      sx={{
                        mb: 0.75,
                        fontSize: '0.875rem',
                        fontWeight: 600,
                        color: PALETA.charcoalBlue,
                      }}
                    >
                      Producto{' '}
                      <Box component="span" sx={{color: 'error.main'}} aria-hidden="true">
                        *
                      </Box>
                    </FormLabel>

                    <Autocomplete
                      id="movimiento-producto"
                      disabled={cargando}
                      options={productos}
                      value={productoSeleccionado}
                      onChange={(_, nuevoValor) => {
                        setProductoId(nuevoValor ? String(nuevoValor.id) : '');
                        setErrorRegistro(null);
                        setMensajeExito(null);
                        if (errores.productoId) {
                          setErrores((prev) => ({...prev, productoId: undefined}));
                        }
                      }}
                      getOptionLabel={(opcion) =>
                        `${opcion.nombre} (stock: ${opcion.stock_actual})`
                      }
                      isOptionEqualToValue={(a, b) => String(a.id) === String(b.id)}
                      filterOptions={(opciones, estado) => {
                        const termino = normalizarTexto(estado.inputValue.trim());
                        if (termino === '') {
                          return opciones;
                        }
                        return opciones.filter((op) =>
                          normalizarTexto(op.nombre).includes(termino),
                        );
                      }}
                      noOptionsText="No hay productos que coincidan con la búsqueda."
                      renderOption={(props, opcion) => {
                        const {key, ...restProps} = props;
                        return (
                          <Box
                            component="li"
                            key={key}
                            {...restProps}
                            sx={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 1.5,
                              py: 1,
                              px: 1.5,
                            }}
                          >
                            <Typography variant="body2" noWrap sx={{fontWeight: 500}}>
                              {opcion.nombre}
                            </Typography>
                            <Typography
                              variant="caption"
                              className="font-mono-num"
                              sx={{
                                flexShrink: 0,
                                fontWeight: 600,
                                color: opcion.stock_bajo
                                  ? '#b45309'
                                  : PALETA.charcoalBlue,
                              }}
                            >
                              stock: {opcion.stock_actual}
                            </Typography>
                          </Box>
                        );
                      }}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          error={Boolean(errores.productoId)}
                          placeholder={
                            cargando
                              ? 'Cargando productos...'
                              : 'Escribe para buscar un producto...'
                          }
                          slotProps={{
                            ...params.slotProps,
                            htmlInput: {
                              ...params.slotProps.htmlInput,
                              'aria-required': 'true',
                            },
                            input: {
                              ...params.slotProps.input,
                              sx: {minHeight: 44},
                            },
                          }}
                        />
                      )}
                    />
                    {errores.productoId && (
                      <FormHelperText>{errores.productoId}</FormHelperText>
                    )}
                  </FormControl>

                  <Box>
                    <Typography
                      component="span"
                      sx={{
                        display: 'block',
                        mb: 0.75,
                        fontSize: '0.875rem',
                        fontWeight: 600,
                        color: PALETA.charcoalBlue,
                      }}
                    >
                      Tipo{' '}
                      <Box component="span" sx={{color: 'error.main'}} aria-hidden="true">
                        *
                      </Box>
                    </Typography>

                    <ToggleButtonGroup
                      exclusive
                      fullWidth
                      value={tipo}
                      aria-label="Tipo de movimiento"
                      onChange={(_, nuevoTipo: TipoMovimiento | null) => {
                        if (nuevoTipo) {
                          setTipo(nuevoTipo);
                          setErrorRegistro(null);
                          setMensajeExito(null);
                        }
                      }}
                    >
                      <ToggleButton
                        value="entrada"
                        sx={{
                          minHeight: 44,
                          fontWeight: 700,
                          textTransform: 'none',
                          '&.Mui-selected': {
                            bgcolor: PALETA.yellowGreen,
                            color: PALETA.graphite,
                            '&:hover': {bgcolor: '#88b13d'},
                          },
                        }}
                      >
                        Entrada
                      </ToggleButton>
                      <ToggleButton
                        value="salida"
                        sx={{
                          minHeight: 44,
                          fontWeight: 700,
                          textTransform: 'none',
                          '&.Mui-selected': {
                            bgcolor: PALETA.carrotOrange,
                            color: PALETA.graphite,
                            '&:hover': {bgcolor: '#d87e00'},
                          },
                        }}
                      >
                        Salida
                      </ToggleButton>
                    </ToggleButtonGroup>
                  </Box>

                  <FormControl fullWidth error={Boolean(errores.cantidad)}>
                    <FormLabel
                      htmlFor="movimiento-cantidad"
                      sx={{
                        mb: 0.75,
                        fontSize: '0.875rem',
                        fontWeight: 600,
                        color: PALETA.charcoalBlue,
                      }}
                    >
                      Cantidad{' '}
                      <Box component="span" sx={{color: 'error.main'}} aria-hidden="true">
                        *
                      </Box>
                    </FormLabel>
                    <TextField
                      id="movimiento-cantidad"
                      fullWidth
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
                      error={Boolean(errores.cantidad)}
                      helperText={errores.cantidad}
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

                  <FormControl fullWidth>
                    <FormLabel
                      htmlFor="movimiento-nota"
                      sx={{
                        mb: 0.75,
                        fontSize: '0.875rem',
                        fontWeight: 600,
                        color: PALETA.charcoalBlue,
                      }}
                    >
                      Nota{' '}
                      <Box component="span" sx={{fontWeight: 400, color: 'text.secondary'}}>
                        (opcional)
                      </Box>
                    </FormLabel>
                    <TextField
                      id="movimiento-nota"
                      fullWidth
                      value={nota}
                      onChange={(e) => {
                        setNota(e.target.value);
                        setMensajeExito(null);
                      }}
                      placeholder="Ej. Compra al proveedor o venta"
                      slotProps={{
                        input: {
                          sx: {minHeight: 44},
                        },
                      }}
                    />
                  </FormControl>

                  <Box sx={{pt: 0.5, display: 'flex', justifyContent: 'flex-end'}}>
                    <Button
                      type="submit"
                      variant="contained"
                      color="primary"
                      disabled={registrando}
                      sx={{minHeight: 44, px: 3.5}}
                    >
                      {registrando ? 'Registrando...' : 'Registrar'}
                    </Button>
                  </Box>
                </Stack>
              </Box>
            </CardContent>
          </Card>

          {errorRegistro && (
            <Alert severity="error" sx={{mt: 2}}>
              {errorRegistro}
            </Alert>
          )}
        </Grid>

        {/* Historial */}
        <Grid size={{xs: 12, lg: 7}}>
          <Card sx={{borderTop: `4px solid ${PALETA.charcoalBlue}`}}>
            <Box
              sx={{
                px: {xs: 2, sm: 3},
                py: 2,
                bgcolor: '#f8fbfd',
                borderBottom: `1px solid ${PALETA.border}`,
                display: 'flex',
                flexDirection: {xs: 'column', sm: 'row'},
                alignItems: {sm: 'flex-end'},
                justifyContent: 'space-between',
                gap: 2,
              }}
            >
              <Box>
                <Typography
                  variant="subtitle2"
                  sx={{fontWeight: 700, color: PALETA.charcoalBlue}}
                >
                  Historial de movimientos
                </Typography>
                <Typography variant="caption" className="font-mono-num" color="text.secondary">
                  {cargando
                    ? '—'
                    : filtroHistorialProducto
                      ? `${movimientosFiltrados.length} de ${movimientos.length} registros`
                      : `${movimientos.length} registros`}
                </Typography>
              </Box>

              <FormControl sx={{minWidth: {sm: 240}}}>
                <FormLabel
                  htmlFor="filtro-historial-producto"
                  sx={{
                    mb: 0.5,
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    color: PALETA.charcoalBlue,
                  }}
                >
                  Filtrar por producto
                </FormLabel>
                <Select
                  id="filtro-historial-producto"
                  size="small"
                  displayEmpty
                  value={filtroHistorialProducto}
                  onChange={(e) => {
                    setFiltroHistorialProducto(String(e.target.value));
                    setMovimientoAAnular(null);
                    setErrorAnulacion(null);
                  }}
                  sx={{minHeight: 40}}
                  renderValue={(valor) => {
                    if (!valor) {
                      return 'Todos los productos';
                    }
                    const prod = mapaProductos.get(String(valor));
                    return prod ? prod.nombre : 'Todos los productos';
                  }}
                >
                  <MenuItem value="">Todos los productos</MenuItem>
                  {productos.map((prod) => (
                    <MenuItem key={prod.id} value={String(prod.id)}>
                      {prod.nombre}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Box>

            {cargando ? (
              <Stack divider={<Divider />} sx={{p: 2}} aria-busy="true">
                {[0, 1, 2, 3].map((fila) => (
                  <Box
                    key={fila}
                    sx={{py: 1.5, display: 'flex', justifyContent: 'space-between', gap: 2}}
                  >
                    <Skeleton variant="rounded" width={160} height={22} />
                    <Skeleton variant="rounded" width={90} height={22} />
                  </Box>
                ))}
              </Stack>
            ) : movimientos.length === 0 ? (
              <Box sx={{px: 3, py: 6, textAlign: 'center'}}>
                <Typography variant="body2" color="text.primary" sx={{fontWeight: 600}}>
                  Todavía no hay movimientos registrados.
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{mt: 0.5}}>
                  Registra una entrada o una salida en el formulario para ver el historial.
                </Typography>
              </Box>
            ) : movimientosFiltrados.length === 0 ? (
              <Box sx={{px: 3, py: 6, textAlign: 'center'}}>
                <Typography variant="body2" color="text.primary" sx={{fontWeight: 600}}>
                  Este producto no tiene movimientos registrados todavía.
                </Typography>
                <Button
                  type="button"
                  variant="outlined"
                  color="primary"
                  onClick={() => setFiltroHistorialProducto('')}
                  sx={{mt: 2, minHeight: 40}}
                >
                  Ver todos los movimientos
                </Button>
              </Box>
            ) : (
              <>
                <TableContainer sx={{display: {xs: 'none', md: 'block'}}}>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{pl: 3}}>Fecha</TableCell>
                        <TableCell>Producto</TableCell>
                        <TableCell>Tipo</TableCell>
                        <TableCell align="right">Cantidad</TableCell>
                        <TableCell>Nota</TableCell>
                        <TableCell align="right" sx={{pr: 3}}>
                          Acción
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {movimientosFiltrados.map((mov) => {
                        const prod = mapaProductos.get(String(mov.producto_id));
                        const esEntrada = mov.tipo === 'entrada';
                        const confirmando =
                          movimientoAAnular &&
                          String(movimientoAAnular.id) === String(mov.id);

                        return (
                          <Fragment key={mov.id}>
                            <TableRow hover>
                              <TableCell
                                className="font-mono-num"
                                sx={{
                                  pl: 3,
                                  fontSize: '0.75rem',
                                  color: PALETA.charcoalBlue,
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {formatearFecha(mov.creado_en)}
                              </TableCell>
                              <TableCell sx={{fontWeight: 600}}>
                                {prod ? prod.nombre : `Producto #${mov.producto_id}`}
                              </TableCell>
                              <TableCell sx={{whiteSpace: 'nowrap'}}>
                                <Chip
                                  size="small"
                                  label={esEntrada ? 'Entrada' : 'Salida'}
                                  sx={{
                                    bgcolor: esEntrada ? '#eef7dc' : '#fff0d6',
                                    color: esEntrada ? '#3b5709' : '#9a4f00',
                                    border: `1px solid ${
                                      esEntrada ? PALETA.yellowGreen : PALETA.carrotOrange
                                    }`,
                                  }}
                                />
                              </TableCell>
                              <TableCell
                                align="right"
                                className="font-mono-num"
                                sx={{fontWeight: 700}}
                              >
                                {mov.cantidad}
                              </TableCell>
                              <TableCell sx={{color: PALETA.charcoalBlue}}>
                                {mov.nota && mov.nota.trim() !== '' ? mov.nota : '—'}
                              </TableCell>
                              <TableCell align="right" sx={{pr: 3, whiteSpace: 'nowrap'}}>
                                <Button
                                  type="button"
                                  size="small"
                                  variant="outlined"
                                  color={confirmando ? 'error' : 'info'}
                                  onClick={() => {
                                    setErrorAnulacion(null);
                                    setMovimientoAAnular(confirmando ? null : mov);
                                  }}
                                  aria-expanded={Boolean(confirmando)}
                                  sx={{minHeight: 34, minWidth: 44, fontSize: '0.78rem'}}
                                >
                                  Anular
                                </Button>
                              </TableCell>
                            </TableRow>
                            {confirmando && (
                              <TableRow>
                                <TableCell colSpan={6} sx={{p: 0}}>
                                  {renderConfirmacionAnular(mov)}
                                </TableCell>
                              </TableRow>
                            )}
                          </Fragment>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>

                <Stack divider={<Divider />} sx={{display: {xs: 'flex', md: 'none'}}}>
                  {movimientosFiltrados.map((mov) => {
                    const prod = mapaProductos.get(String(mov.producto_id));
                    const esEntrada = mov.tipo === 'entrada';
                    const confirmando =
                      movimientoAAnular &&
                      String(movimientoAAnular.id) === String(mov.id);

                    return (
                      <Box key={mov.id}>
                        <Box sx={{p: 2}}>
                          <Box
                            sx={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              justifyContent: 'space-between',
                              gap: 1.5,
                            }}
                          >
                            <Box>
                              <Typography variant="subtitle2" sx={{fontWeight: 700}}>
                                {prod ? prod.nombre : `Producto #${mov.producto_id}`}
                              </Typography>
                              <Typography
                                variant="caption"
                                className="font-mono-num"
                                color="text.secondary"
                              >
                                {formatearFecha(mov.creado_en)}
                              </Typography>
                            </Box>
                            <Box sx={{textAlign: 'right', flexShrink: 0}}>
                              <Chip
                                size="small"
                                label={esEntrada ? 'Entrada' : 'Salida'}
                                sx={{
                                  mb: 0.5,
                                  bgcolor: esEntrada ? '#eef7dc' : '#fff0d6',
                                  color: esEntrada ? '#3b5709' : '#9a4f00',
                                  border: `1px solid ${
                                    esEntrada ? PALETA.yellowGreen : PALETA.carrotOrange
                                  }`,
                                }}
                              />
                              <Typography
                                variant="body2"
                                className="font-mono-num"
                                sx={{fontWeight: 700}}
                              >
                                {mov.cantidad}
                              </Typography>
                            </Box>
                          </Box>

                          <Box
                            sx={{
                              mt: 1.5,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 1.5,
                            }}
                          >
                            <Typography variant="caption" color="text.secondary">
                              {mov.nota && mov.nota.trim() !== '' ? mov.nota : 'Sin nota'}
                            </Typography>
                            <Button
                              type="button"
                              size="small"
                              variant="outlined"
                              color={confirmando ? 'error' : 'info'}
                              onClick={() => {
                                setErrorAnulacion(null);
                                setMovimientoAAnular(confirmando ? null : mov);
                              }}
                              aria-expanded={Boolean(confirmando)}
                              sx={{minHeight: 38, minWidth: 44, flexShrink: 0}}
                            >
                              Anular
                            </Button>
                          </Box>
                        </Box>

                        {renderConfirmacionAnular(mov)}
                      </Box>
                    );
                  })}
                </Stack>
              </>
            )}
          </Card>
        </Grid>
      </Grid>

      <Snackbar
        open={Boolean((mensajeExito && !errorRegistro) || avisoHistorial)}
        autoHideDuration={4500}
        onClose={() => {
          setMensajeExito(null);
          setAvisoHistorial(null);
        }}
        anchorOrigin={{vertical: 'bottom', horizontal: 'right'}}
      >
        <Alert
          onClose={() => {
            setMensajeExito(null);
            setAvisoHistorial(null);
          }}
          severity="success"
          icon={<CheckCircleRoundedIcon />}
          sx={{
            bgcolor: PALETA.charcoalBlue,
            color: '#ffffff',
            border: `2px solid ${PALETA.yellowGreen}`,
            boxShadow: '0 10px 28px rgba(46, 64, 87, 0.25)',
            '& .MuiAlert-icon': {color: PALETA.yellowGreen},
            '& .MuiAlert-action': {color: '#ffffff'},
          }}
        >
          {avisoHistorial ?? mensajeExito}
        </Alert>
      </Snackbar>
    </Box>
  );
}
