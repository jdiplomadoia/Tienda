import AddRoundedIcon from '@mui/icons-material/AddRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import SwapHorizRoundedIcon from '@mui/icons-material/SwapHorizRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Chip,
  Collapse,
  Divider,
  FormControl,
  FormLabel,
  Grid,
  InputAdornment,
  LinearProgress,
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
  Typography,
} from '@mui/material';
import {Fragment, type FormEvent, useCallback, useEffect, useMemo, useState} from 'react';
import {supabase} from '../supabase';
import {PALETA} from '../theme';
import type {Categoria, ProductoVista, TipoMovimiento} from '../types';
import {GraficoReposicion} from './GraficoReposicion';
import {type ProductoVendidoMes, ResumenVentas} from './ResumenVentas';

const HERO_IMAGE_PATH = '/src/assets/images/tienda_esquina_hero_1795879007217.jpg';

function obtenerSaludo(): string {
  const hora = new Date().getHours();
  if (hora < 12) {
    return 'Buenos días';
  }
  if (hora < 19) {
    return 'Buenas tardes';
  }
  return 'Buenas noches';
}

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

function calcularSaludStock(stockActual: number, stockMinimo: number): {
  porcentaje: number;
  color: string;
} {
  if (stockActual <= stockMinimo) {
    const ratio = stockMinimo > 0 ? (stockActual / stockMinimo) * 45 : 15;
    return {
      porcentaje: Math.max(12, Math.min(48, Math.round(ratio))),
      color: PALETA.carrotOrange,
    };
  }
  const techo = Math.max(stockMinimo * 2, stockActual, 10);
  const ratio = (stockActual / techo) * 100;
  return {
    porcentaje: Math.max(55, Math.min(100, Math.round(ratio))),
    color: stockActual <= stockMinimo * 1.5 ? PALETA.pacificCyan : PALETA.yellowGreen,
  };
}

interface MovimientoRapido {
  producto: ProductoVista;
  tipo: TipoMovimiento;
}

interface VistaInventarioProps {
  onNuevoProducto: () => void;
  onIrAMovimientos: () => void;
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

export function VistaInventario({
  onNuevoProducto,
  onIrAMovimientos,
}: VistaInventarioProps) {
  const [productos, setProductos] = useState<ProductoVista[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [totalMovimientos, setTotalMovimientos] = useState<number>(0);
  const [salidasMes, setSalidasMes] = useState<SalidaMes[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [imagenHeroError, setImagenHeroError] = useState<boolean>(false);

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
      setAvisoExito(
        `¡Listo! ${etiquetaTipo} de ${cantidadNumero} registrada en ${nombreProducto}.`,
      );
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
    const estaAbierto = Boolean(
      movimientoRapido &&
        String(movimientoRapido.producto.id) === String(producto.id),
    );
    const esEntrada = movimientoRapido?.tipo === 'entrada';
    const sufijoId = String(producto.id);

    return (
      <Collapse in={estaAbierto} unmountOnExit>
        <Paper
          elevation={0}
          component="form"
          noValidate
          onSubmit={guardarMovimientoRapido}
          sx={{
            p: 2.5,
            borderRadius: 0,
            bgcolor: '#f5f9fc',
            borderTop: `1px solid ${PALETA.border}`,
          }}
        >
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 1,
              mb: 2,
            }}
          >
            <Typography
              variant="subtitle2"
              sx={{fontWeight: 700, color: PALETA.charcoalBlue}}
            >
              {esEntrada ? 'Entrada rápida' : 'Salida rápida'}: {producto.nombre}
            </Typography>
            <Typography variant="caption" className="font-mono-num" color="text.secondary">
              Stock actual: {producto.stock_actual}
            </Typography>
          </Box>

          <Grid container spacing={2} sx={{alignItems: 'flex-end'}}>
            <Grid size={{xs: 12, sm: 3}}>
              <FormControl fullWidth error={Boolean(errorCantidadRapida)}>
                <FormLabel
                  htmlFor={`rapido-cantidad-${sufijoId}`}
                  sx={{
                    mb: 0.5,
                    fontSize: '0.75rem',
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
                  id={`rapido-cantidad-${sufijoId}`}
                  size="small"
                  fullWidth
                  value={cantidadRapida}
                  onChange={(e) => {
                    setCantidadRapida(e.target.value);
                    setErrorCantidadRapida(null);
                    setErrorRegistroRapido(null);
                  }}
                  placeholder="Ej. 2"
                  error={Boolean(errorCantidadRapida)}
                  slotProps={{
                    htmlInput: {
                      inputMode: 'numeric',
                      'aria-required': 'true',
                      className: 'font-mono-num',
                    },
                    input: {
                      sx: {minHeight: 42},
                    },
                  }}
                />
              </FormControl>
            </Grid>

            <Grid size={{xs: 12, sm: 5}}>
              <FormControl fullWidth>
                <FormLabel
                  htmlFor={`rapido-nota-${sufijoId}`}
                  sx={{
                    mb: 0.5,
                    fontSize: '0.75rem',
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
                  id={`rapido-nota-${sufijoId}`}
                  size="small"
                  fullWidth
                  value={notaRapida}
                  onChange={(e) => setNotaRapida(e.target.value)}
                  placeholder={esEntrada ? 'Ej. Pedido proveedor' : 'Ej. Venta mostrador'}
                  slotProps={{
                    input: {
                      sx: {minHeight: 42},
                    },
                  }}
                />
              </FormControl>
            </Grid>

            <Grid
              size={{xs: 12, sm: 4}}
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'flex-end',
                gap: 1,
              }}
            >
              <Button
                type="button"
                variant="outlined"
                color="info"
                onClick={cerrarMovimientoRapido}
                disabled={guardandoRapido}
                sx={{minHeight: 42}}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="contained"
                disabled={guardandoRapido}
                sx={{
                  minHeight: 42,
                  bgcolor: esEntrada ? PALETA.yellowGreen : PALETA.charcoalBlue,
                  color: esEntrada ? PALETA.graphite : '#ffffff',
                  '&:hover': {
                    bgcolor: esEntrada ? '#88b13d' : '#223143',
                  },
                }}
              >
                {guardandoRapido
                  ? 'Guardando...'
                  : esEntrada
                    ? 'Registrar entrada'
                    : 'Registrar salida'}
              </Button>
            </Grid>
          </Grid>

          {errorCantidadRapida && (
            <Typography
              variant="caption"
              color="error"
              sx={{mt: 1, display: 'block', fontWeight: 600}}
            >
              {errorCantidadRapida}
            </Typography>
          )}

          {errorRegistroRapido && (
            <Alert severity="error" sx={{mt: 1.5}}>
              {errorRegistroRapido}
            </Alert>
          )}
        </Paper>
      </Collapse>
    );
  }

  const mensajeResumenHero = cargando
    ? 'Consultando existencias y movimientos del día...'
    : totalProductos === 0
      ? 'Registra tu primer producto para empezar a controlar la vitrina.'
      : totalStockBajo > 0
        ? `Tienes ${totalProductos} productos en vitrina; ${totalStockBajo} necesitan reposición pronto.`
        : `Tus ${totalProductos} productos están surtidos y en nivel óptimo para atender hoy.`;

  return (
    <Box component="section" aria-labelledby="titulo-inventario">
      {/* Tarjeta de bienvenida moderna y cálida */}
      <Card
        sx={{
          mb: 3,
          border: 'none',
          background: `linear-gradient(135deg, ${PALETA.charcoalBlue} 0%, #1d5d77 56%, ${PALETA.pacificCyan} 100%)`,
          color: '#ffffff',
          overflow: 'hidden',
          boxShadow: '0 14px 36px rgba(46, 64, 87, 0.18)',
        }}
      >
        <Grid container sx={{alignItems: 'stretch'}}>
          <Grid
            size={{xs: 12, md: 7}}
            sx={{
              p: {xs: 3, sm: 4},
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
            }}
          >
            <Typography
              variant="caption"
              sx={{
                color: PALETA.yellowGreen,
                fontWeight: 700,
                fontSize: '0.85rem',
                letterSpacing: '0.01em',
              }}
            >
              {obtenerSaludo()} · Tu tienda al día
            </Typography>

            <Typography
              id="titulo-inventario"
              variant="h4"
              component="h2"
              sx={{
                mt: 0.75,
                color: '#ffffff',
                fontSize: {xs: '1.6rem', sm: '2rem'},
                lineHeight: 1.15,
                textWrap: 'balance',
              }}
            >
              Inventario listo para cada venta
            </Typography>

            <Typography
              variant="body2"
              sx={{
                mt: 1.25,
                color: 'rgba(255, 255, 255, 0.88)',
                maxWidth: 500,
                lineHeight: 1.55,
              }}
            >
              {mensajeResumenHero}
            </Typography>

            <Box
              sx={{
                mt: 2.75,
                display: 'flex',
                flexWrap: 'wrap',
                gap: 1.5,
              }}
            >
              <Button
                type="button"
                variant="contained"
                color="secondary"
                startIcon={<AddRoundedIcon />}
                onClick={onNuevoProducto}
                sx={{
                  minHeight: 46,
                  px: 2.75,
                  fontWeight: 700,
                  color: PALETA.graphite,
                  '&:hover': {
                    transform: 'translateY(-1px)',
                    bgcolor: '#f7ab3b',
                  },
                }}
              >
                Nuevo producto
              </Button>

              <Button
                type="button"
                variant="outlined"
                startIcon={<SwapHorizRoundedIcon />}
                onClick={onIrAMovimientos}
                sx={{
                  minHeight: 46,
                  px: 2.5,
                  color: '#ffffff',
                  borderColor: 'rgba(255, 255, 255, 0.45)',
                  bgcolor: 'rgba(255, 255, 255, 0.08)',
                  '&:hover': {
                    borderColor: '#ffffff',
                    bgcolor: 'rgba(255, 255, 255, 0.16)',
                  },
                }}
              >
                Registrar movimiento
              </Button>
            </Box>
          </Grid>

          <Grid
            size={{xs: 12, md: 5}}
            sx={{
              display: {xs: 'none', sm: 'flex'},
              p: {sm: 2.5, md: 2.5},
              pl: {md: 0},
              alignItems: 'center',
            }}
          >
            {!imagenHeroError ? (
              <Box
                component="img"
                src={HERO_IMAGE_PATH}
                referrerPolicy="no-referrer"
                alt="Ilustración del mostrador y estanterías surtidas de Tienda La Esquina"
                onError={() => setImagenHeroError(true)}
                sx={{
                  width: '100%',
                  height: {sm: 200, md: '100%'},
                  maxHeight: 250,
                  objectFit: 'cover',
                  borderRadius: 3,
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  boxShadow: '0 10px 26px rgba(15, 23, 42, 0.25)',
                }}
              />
            ) : (
              <Box
                aria-hidden="true"
                sx={{
                  width: '100%',
                  height: 210,
                  borderRadius: 3,
                  bgcolor: 'rgba(255, 255, 255, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <StorefrontRoundedIcon sx={{fontSize: 64, color: PALETA.carrotOrange}} />
              </Box>
            )}
          </Grid>
        </Grid>
      </Card>

      {errorCarga && (
        <Alert
          severity="error"
          sx={{mb: 3}}
          action={
            <Button
              color="inherit"
              size="small"
              variant="outlined"
              onClick={() => void cargarInventario()}
              sx={{minHeight: 40}}
            >
              Reintentar
            </Button>
          }
        >
          <AlertTitle sx={{fontWeight: 700}}>
            No se pudo cargar el inventario
          </AlertTitle>
          {errorCarga}
          <Typography variant="caption" sx={{mt: 0.5, display: 'block'}}>
            Verifica tu conexión a internet o la configuración de Supabase y pulsa «Reintentar».
          </Typography>
        </Alert>
      )}

      {/* Tres tarjetas KPI con medallones de color y elevación interactiva */}
      <Grid container spacing={2.5} aria-label="Resumen del inventario" sx={{mb: 3}}>
        <Grid size={{xs: 12, sm: 4}}>
          <Card
            sx={{
              height: '100%',
              transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 180ms ease',
              '&:hover': {
                transform: 'translateY(-2px)',
                boxShadow: '0 10px 28px rgba(46, 64, 87, 0.1)',
              },
            }}
          >
            <CardContent sx={{p: 2.5, '&:last-child': {pb: 2.5}}}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1.5,
                }}
              >
                <Typography variant="body2" color="text.secondary" sx={{fontWeight: 600}}>
                  Total de productos
                </Typography>
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 38,
                    height: 38,
                    borderRadius: 2.5,
                    bgcolor: '#e3f5fa',
                    color: PALETA.pacificCyan,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Inventory2OutlinedIcon sx={{fontSize: 20}} />
                </Box>
              </Box>
              <Typography
                variant="h4"
                className="font-mono-num"
                sx={{mt: 1, fontWeight: 700, color: PALETA.graphite}}
              >
                {cargando ? '—' : totalProductos}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{mt: 0.5, display: 'block'}}>
                Artículos activos en tienda
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{xs: 12, sm: 4}}>
          <Card
            sx={{
              height: '100%',
              bgcolor: soloStockBajo ? '#fff7e8' : 'background.paper',
              borderColor: soloStockBajo ? PALETA.carrotOrange : PALETA.border,
              transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 180ms ease',
              '&:hover': {
                transform: 'translateY(-2px)',
                boxShadow: '0 10px 28px rgba(241, 143, 1, 0.14)',
              },
            }}
          >
            <CardActionArea
              onClick={() => setSoloStockBajo((prev) => !prev)}
              aria-pressed={soloStockBajo}
              sx={{height: '100%', p: 2.5}}
            >
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1.5,
                }}
              >
                <Typography variant="body2" color="text.secondary" sx={{fontWeight: 600}}>
                  Productos con stock bajo
                </Typography>
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 38,
                    height: 38,
                    borderRadius: 2.5,
                    bgcolor: soloStockBajo ? PALETA.carrotOrange : '#fff0d6',
                    color: soloStockBajo ? PALETA.graphite : '#c25e00',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <WarningAmberRoundedIcon sx={{fontSize: 20}} />
                </Box>
              </Box>
              <Box sx={{mt: 1, display: 'flex', alignItems: 'baseline', gap: 1.25}}>
                <Typography
                  variant="h4"
                  className="font-mono-num"
                  sx={{
                    fontWeight: 700,
                    color:
                      !cargando && totalStockBajo > 0 ? '#c25e00' : PALETA.graphite,
                  }}
                >
                  {cargando ? '—' : totalStockBajo}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    fontWeight: 700,
                    color:
                      !cargando && totalStockBajo > 0 ? '#b45309' : '#5a7d1e',
                  }}
                >
                  {cargando
                    ? ''
                    : totalStockBajo > 0
                      ? soloStockBajo
                        ? 'Mostrando por reponer'
                        : 'Clic para filtrar'
                      : 'Todo al día'}
                </Typography>
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{mt: 0.5, display: 'block'}}>
                {soloStockBajo ? 'Pulsa de nuevo para ver todos' : 'Prioridad de pedido'}
              </Typography>
            </CardActionArea>
          </Card>
        </Grid>

        <Grid size={{xs: 12, sm: 4}}>
          <Card
            sx={{
              height: '100%',
              transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 180ms ease',
              '&:hover': {
                transform: 'translateY(-2px)',
                boxShadow: '0 10px 28px rgba(46, 64, 87, 0.1)',
              },
            }}
          >
            <CardContent sx={{p: 2.5, '&:last-child': {pb: 2.5}}}>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1.5,
                }}
              >
                <Typography variant="body2" color="text.secondary" sx={{fontWeight: 600}}>
                  Movimientos registrados
                </Typography>
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 38,
                    height: 38,
                    borderRadius: 2.5,
                    bgcolor: '#eef7dc',
                    color: '#5a7d1e',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <SwapHorizRoundedIcon sx={{fontSize: 20}} />
                </Box>
              </Box>
              <Typography
                variant="h4"
                className="font-mono-num"
                sx={{mt: 1, fontWeight: 700, color: PALETA.graphite}}
              >
                {cargando ? '—' : totalMovimientos}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{mt: 0.5, display: 'block'}}>
                Entradas y salidas totales
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <ResumenVentas
        datos={topVendidosMes}
        cargando={cargando}
        mesEtiqueta={mesEtiqueta}
      />

      <Grid container spacing={2.5} sx={{alignItems: 'flex-start'}}>
        <Grid size={{xs: 12, lg: 4}}>
          <GraficoReposicion productos={productos} cargando={cargando} />
        </Grid>

        <Grid size={{xs: 12, lg: 8}}>
          {/* Barra de filtros y tabla */}
          <Card>
            <Box
              sx={{
                p: {xs: 2, sm: 2.5},
                bgcolor: '#f8fbfd',
                borderBottom: `1px solid ${PALETA.border}`,
                display: 'flex',
                flexDirection: {xs: 'column', md: 'row'},
                flexWrap: 'wrap',
                alignItems: {md: 'flex-end'},
                justifyContent: 'space-between',
                gap: 2,
              }}
            >
              <Box sx={{flex: 1, minWidth: {md: 210}, maxWidth: {md: 360}}}>
                <FormControl fullWidth>
                  <FormLabel
                    htmlFor="buscar-producto"
                    sx={{
                      mb: 0.75,
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: PALETA.charcoalBlue,
                    }}
                  >
                    Buscar producto
                  </FormLabel>
                  <TextField
                    id="buscar-producto"
                    type="search"
                    size="small"
                    fullWidth
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Nombre del producto..."
                    slotProps={{
                      input: {
                        sx: {minHeight: 44},
                        startAdornment: (
                          <InputAdornment position="start">
                            <SearchRoundedIcon
                              aria-hidden="true"
                              sx={{color: PALETA.pacificCyan, fontSize: 20}}
                            />
                          </InputAdornment>
                        ),
                      },
                    }}
                  />
                </FormControl>
              </Box>

              <Box
                sx={{
                  display: 'flex',
                  flexDirection: {xs: 'column', sm: 'row'},
                  flexWrap: 'wrap',
                  alignItems: {sm: 'flex-end'},
                  gap: 1.5,
                }}
              >
                <FormControl sx={{minWidth: {sm: 185}}}>
              <FormLabel
                htmlFor="filtro-categoria"
                sx={{
                  mb: 0.75,
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  color: PALETA.charcoalBlue,
                }}
              >
                Categoría
              </FormLabel>
              <Select
                id="filtro-categoria"
                size="small"
                displayEmpty
                value={categoriaSeleccionada}
                onChange={(e) => setCategoriaSeleccionada(String(e.target.value))}
                sx={{minHeight: 44}}
                renderValue={(valor) => {
                  if (!valor) {
                    return 'Todas las categorías';
                  }
                  const cat = categorias.find((c) => String(c.id) === String(valor));
                  return cat ? cat.nombre : 'Todas las categorías';
                }}
              >
                <MenuItem value="">Todas las categorías</MenuItem>
                {categorias.map((categoria) => (
                  <MenuItem key={categoria.id} value={String(categoria.id)}>
                    {categoria.nombre}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Button
              type="button"
              variant={soloStockBajo ? 'contained' : 'outlined'}
              color={soloStockBajo ? 'secondary' : 'info'}
              startIcon={<WarningAmberRoundedIcon />}
              onClick={() => setSoloStockBajo((prev) => !prev)}
              aria-pressed={soloStockBajo}
              sx={{
                minHeight: 44,
                px: 2,
                color: soloStockBajo ? PALETA.graphite : PALETA.charcoalBlue,
                bgcolor: soloStockBajo ? PALETA.carrotOrange : '#ffffff',
              }}
            >
              Solo stock bajo
            </Button>

            <Button
              type="button"
              variant="outlined"
              color="primary"
              startIcon={<DownloadRoundedIcon />}
              onClick={descargarCsv}
              disabled={cargando || productosFiltrados.length === 0}
              sx={{minHeight: 44, px: 2, bgcolor: '#ffffff'}}
            >
              Descargar CSV
            </Button>
          </Box>
        </Box>

        {cargando ? (
          <Stack divider={<Divider />} sx={{p: 2}} aria-busy="true">
            {[0, 1, 2, 3, 4].map((fila) => (
              <Box
                key={fila}
                sx={{py: 1.5, display: 'flex', justifyContent: 'space-between', gap: 2}}
              >
                <Skeleton variant="rounded" width={180} height={22} />
                <Skeleton variant="rounded" width={110} height={22} />
                <Skeleton variant="rounded" width={90} height={22} />
              </Box>
            ))}
          </Stack>
        ) : productos.length === 0 && !errorCarga ? (
          <Box sx={{px: 3, py: 6, textAlign: 'center'}}>
            <Typography variant="body2" color="text.primary" sx={{fontWeight: 600}}>
              Aún no hay productos en el inventario.
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{mt: 0.5}}>
              Usa el botón «Nuevo producto» para registrar el primer artículo de la tienda.
            </Typography>
          </Box>
        ) : productosFiltrados.length === 0 ? (
          <Box sx={{px: 3, py: 6, textAlign: 'center'}}>
            <Typography variant="body2" color="text.primary" sx={{fontWeight: 600}}>
              Ningún producto coincide con los filtros activos.
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{mt: 0.5}}>
              {soloStockBajo && totalStockBajo === 0
                ? 'En este momento ningún producto tiene stock bajo.'
                : 'Prueba con otro nombre o cambia los filtros seleccionados.'}
            </Typography>
            {hayFiltrosActivos && (
              <Button
                type="button"
                variant="outlined"
                color="primary"
                onClick={limpiarFiltros}
                sx={{mt: 2, minHeight: 44}}
              >
                Limpiar filtros
              </Button>
            )}
          </Box>
        ) : (
          <>
            {/* Tabla para escritorio */}
            <TableContainer sx={{display: {xs: 'none', md: 'block'}}}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{pl: 3}}>Producto</TableCell>
                    <TableCell>Categoría</TableCell>
                    <TableCell align="right">Precio</TableCell>
                    <TableCell align="right">Stock</TableCell>
                    <TableCell align="right">Mínimo</TableCell>
                    <TableCell align="right">Estado</TableCell>
                    <TableCell align="right" sx={{pr: 3}}>
                      Movimientos
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {productosFiltrados.map((producto) => {
                    const esStockCritico =
                      producto.stock_bajo ||
                      producto.stock_actual <= producto.stock_minimo;
                    const salud = calcularSaludStock(
                      producto.stock_actual,
                      producto.stock_minimo,
                    );
                    const estaAbierto =
                      movimientoRapido &&
                      String(movimientoRapido.producto.id) === String(producto.id);
                    const entradaActiva =
                      estaAbierto && movimientoRapido.tipo === 'entrada';
                    const salidaActiva =
                      estaAbierto && movimientoRapido.tipo === 'salida';

                    return (
                      <Fragment key={producto.id}>
                        <TableRow
                          hover
                          sx={{
                            bgcolor: esStockCritico ? '#fff8eb' : 'transparent',
                            '&:hover': {
                              bgcolor: esStockCritico ? '#ffefcf' : '#f7fafc',
                            },
                          }}
                        >
                          <TableCell
                            sx={{
                              pl: 3,
                              fontWeight: 600,
                              color: PALETA.graphite,
                              boxShadow: esStockCritico
                                ? `inset 4px 0 0 ${PALETA.carrotOrange}`
                                : 'none',
                            }}
                          >
                            {producto.nombre}
                          </TableCell>
                          <TableCell sx={{color: PALETA.charcoalBlue}}>
                            {producto.categoria}
                          </TableCell>
                          <TableCell align="right" className="font-mono-num">
                            {formatearPrecio(producto.precio)}
                          </TableCell>
                          <TableCell align="right">
                            <Box
                              sx={{
                                display: 'inline-flex',
                                flexDirection: 'column',
                                alignItems: 'flex-end',
                                minWidth: 62,
                              }}
                            >
                              <Typography
                                variant="body2"
                                className="font-mono-num"
                                sx={{
                                  fontWeight: 700,
                                  color: producto.stock_bajo
                                    ? '#b45309'
                                    : PALETA.graphite,
                                }}
                              >
                                {producto.stock_actual}
                              </Typography>
                              <LinearProgress
                                variant="determinate"
                                value={salud.porcentaje}
                                aria-hidden="true"
                                sx={{
                                  mt: 0.5,
                                  width: 56,
                                  height: 5,
                                  '& .MuiLinearProgress-bar': {
                                    bgcolor: salud.color,
                                  },
                                }}
                              />
                            </Box>
                          </TableCell>
                          <TableCell
                            align="right"
                            className="font-mono-num"
                            sx={{color: PALETA.charcoalBlue}}
                          >
                            {producto.stock_minimo}
                          </TableCell>
                          <TableCell align="right" sx={{whiteSpace: 'nowrap'}}>
                            {producto.stock_bajo ? (
                              <Chip
                                size="small"
                                icon={<WarningAmberRoundedIcon sx={{fontSize: 15}} />}
                                label="Stock bajo"
                                sx={{
                                  bgcolor: '#fff0d6',
                                  color: '#9a4f00',
                                  border: `1px solid ${PALETA.carrotOrange}`,
                                  '& .MuiChip-icon': {color: '#c25e00'},
                                }}
                              />
                            ) : (
                              <Typography
                                variant="caption"
                                sx={{color: '#5a7d1e', fontWeight: 600}}
                              >
                                Normal
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell align="right" sx={{pr: 3, whiteSpace: 'nowrap'}}>
                            <Box sx={{display: 'inline-flex', gap: 1}}>
                              <Button
                                type="button"
                                size="small"
                                variant={entradaActiva ? 'contained' : 'outlined'}
                                onClick={() => abrirMovimientoRapido(producto, 'entrada')}
                                aria-expanded={Boolean(entradaActiva)}
                                sx={{
                                  minHeight: 36,
                                  minWidth: 44,
                                  px: 1.5,
                                  fontSize: '0.78rem',
                                  borderColor: PALETA.pacificCyan,
                                  bgcolor: entradaActiva ? PALETA.yellowGreen : '#ffffff',
                                  color: entradaActiva
                                    ? PALETA.graphite
                                    : PALETA.pacificCyan,
                                  '&:hover': {
                                    bgcolor: entradaActiva ? '#88b13d' : '#eef8fa',
                                    borderColor: PALETA.pacificCyan,
                                  },
                                }}
                              >
                                + Entrada
                              </Button>
                              <Button
                                type="button"
                                size="small"
                                variant={salidaActiva ? 'contained' : 'outlined'}
                                onClick={() => abrirMovimientoRapido(producto, 'salida')}
                                aria-expanded={Boolean(salidaActiva)}
                                sx={{
                                  minHeight: 36,
                                  minWidth: 44,
                                  px: 1.5,
                                  fontSize: '0.78rem',
                                  borderColor: PALETA.charcoalBlue,
                                  bgcolor: salidaActiva
                                    ? PALETA.charcoalBlue
                                    : '#ffffff',
                                  color: salidaActiva ? '#ffffff' : PALETA.charcoalBlue,
                                  '&:hover': {
                                    bgcolor: salidaActiva ? '#223143' : '#f0f4f8',
                                    borderColor: PALETA.charcoalBlue,
                                  },
                                }}
                              >
                                - Salida
                              </Button>
                            </Box>
                          </TableCell>
                        </TableRow>
                        {estaAbierto && (
                          <TableRow>
                            <TableCell colSpan={7} sx={{p: 0}}>
                              {renderPanelRapido(producto)}
                            </TableCell>
                          </TableRow>
                        )}
                      </Fragment>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>

            {/* Lista para celular */}
            <Stack divider={<Divider />} sx={{display: {xs: 'flex', md: 'none'}}}>
              {productosFiltrados.map((producto) => {
                const esStockCritico =
                  producto.stock_bajo ||
                  producto.stock_actual <= producto.stock_minimo;
                const salud = calcularSaludStock(
                  producto.stock_actual,
                  producto.stock_minimo,
                );
                const estaAbierto =
                  movimientoRapido &&
                  String(movimientoRapido.producto.id) === String(producto.id);
                const entradaActiva =
                  estaAbierto && movimientoRapido.tipo === 'entrada';
                const salidaActiva = estaAbierto && movimientoRapido.tipo === 'salida';

                return (
                  <Box
                    key={producto.id}
                    sx={{
                      bgcolor: esStockCritico ? '#fff8eb' : 'transparent',
                      boxShadow: esStockCritico
                        ? `inset 4px 0 0 ${PALETA.carrotOrange}`
                        : 'none',
                    }}
                  >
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
                            {producto.nombre}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {producto.categoria}
                          </Typography>
                        </Box>

                        {producto.stock_bajo ? (
                          <Chip
                            size="small"
                            icon={<WarningAmberRoundedIcon sx={{fontSize: 15}} />}
                            label="Stock bajo"
                            sx={{
                              bgcolor: '#fff0d6',
                              color: '#9a4f00',
                              border: `1px solid ${PALETA.carrotOrange}`,
                              '& .MuiChip-icon': {color: '#c25e00'},
                            }}
                          />
                        ) : (
                          <Typography
                            variant="caption"
                            sx={{color: '#5a7d1e', fontWeight: 600}}
                          >
                            Normal
                          </Typography>
                        )}
                      </Box>

                      <Grid
                        container
                        spacing={1}
                        sx={{
                          mt: 1.5,
                          pt: 1.25,
                          borderTop: '1px solid #e7edf2',
                        }}
                      >
                        <Grid size={{xs: 4}}>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{display: 'block'}}
                          >
                            Precio
                          </Typography>
                          <Typography
                            variant="body2"
                            className="font-mono-num"
                            sx={{fontWeight: 600}}
                          >
                            {formatearPrecio(producto.precio)}
                          </Typography>
                        </Grid>
                        <Grid size={{xs: 4}}>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{display: 'block'}}
                          >
                            Stock
                          </Typography>
                          <Typography
                            variant="body2"
                            className="font-mono-num"
                            sx={{
                              fontWeight: 700,
                              color: producto.stock_bajo ? '#b45309' : PALETA.graphite,
                            }}
                          >
                            {producto.stock_actual}
                          </Typography>
                        </Grid>
                        <Grid size={{xs: 4}}>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{display: 'block'}}
                          >
                            Mínimo
                          </Typography>
                          <Typography
                            variant="body2"
                            color="text.secondary"
                            className="font-mono-num"
                          >
                            {producto.stock_minimo}
                          </Typography>
                        </Grid>
                      </Grid>

                      <LinearProgress
                        variant="determinate"
                        value={salud.porcentaje}
                        aria-hidden="true"
                        sx={{
                          mt: 1.25,
                          height: 5,
                          '& .MuiLinearProgress-bar': {
                            bgcolor: salud.color,
                          },
                        }}
                      />

                      <Grid container spacing={1.25} sx={{mt: 1.5}}>
                        <Grid size={{xs: 6}}>
                          <Button
                            fullWidth
                            type="button"
                            variant={entradaActiva ? 'contained' : 'outlined'}
                            onClick={() => abrirMovimientoRapido(producto, 'entrada')}
                            aria-expanded={Boolean(entradaActiva)}
                            sx={{
                              minHeight: 44,
                              borderColor: PALETA.pacificCyan,
                              bgcolor: entradaActiva ? PALETA.yellowGreen : '#ffffff',
                              color: entradaActiva
                                ? PALETA.graphite
                                : PALETA.pacificCyan,
                            }}
                          >
                            + Entrada
                          </Button>
                        </Grid>
                        <Grid size={{xs: 6}}>
                          <Button
                            fullWidth
                            type="button"
                            variant={salidaActiva ? 'contained' : 'outlined'}
                            onClick={() => abrirMovimientoRapido(producto, 'salida')}
                            aria-expanded={Boolean(salidaActiva)}
                            sx={{
                              minHeight: 44,
                              borderColor: PALETA.charcoalBlue,
                              bgcolor: salidaActiva ? PALETA.charcoalBlue : '#ffffff',
                              color: salidaActiva ? '#ffffff' : PALETA.charcoalBlue,
                            }}
                          >
                            - Salida
                          </Button>
                        </Grid>
                      </Grid>
                    </Box>

                    {renderPanelRapido(producto)}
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
        open={Boolean(avisoExito)}
        autoHideDuration={4500}
        onClose={() => setAvisoExito(null)}
        anchorOrigin={{vertical: 'bottom', horizontal: 'right'}}
      >
        <Alert
          onClose={() => setAvisoExito(null)}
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
          {avisoExito}
        </Alert>
      </Snackbar>
    </Box>
  );
}
