import InventoryOutlinedIcon from '@mui/icons-material/InventoryOutlined';
import {Box, Card, CardContent, Skeleton, Stack, Typography, useTheme} from '@mui/material';
import {BarChart} from '@mui/x-charts/BarChart';
import {ChartsReferenceLine} from '@mui/x-charts/ChartsReferenceLine';
import {useMemo} from 'react';
import {PALETA} from '../theme';
import type {ProductoVista} from '../types';

interface GraficoReposicionProps {
  productos: ProductoVista[];
  cargando: boolean;
}

interface DatoReposicion {
  idKey: string;
  nombre: string;
  stockActual: number;
  stockMinimo: number;
  porcentajePlot: number;
  porcentajeMostrar: number;
  requierePedido: boolean;
}

function acortarNombre(nombre: string, max: number = 16): string {
  if (nombre.length <= max) {
    return nombre;
  }
  return `${nombre.slice(0, max - 1).trimEnd()}…`;
}

export function GraficoReposicion({productos, cargando}: GraficoReposicionProps) {
  const theme = useTheme();

  const {datosGrafico, mapaPorId, productosPorPedir, maxEjeX} = useMemo(() => {
    const items: DatoReposicion[] = productos.map((producto) => {
      const requierePedido = producto.stock_actual <= producto.stock_minimo;
      const porcentajeExacto =
        producto.stock_minimo > 0
          ? (producto.stock_actual / producto.stock_minimo) * 100
          : producto.stock_actual <= 0
            ? 0
            : 200;

      let porcentajeMostrar = Math.round(porcentajeExacto);
      if (!requierePedido && porcentajeMostrar <= 100) {
        porcentajeMostrar = 101;
      }

      return {
        idKey: String(producto.id),
        nombre: producto.nombre,
        stockActual: producto.stock_actual,
        stockMinimo: producto.stock_minimo,
        porcentajePlot: Number(porcentajeExacto.toFixed(2)),
        porcentajeMostrar,
        requierePedido,
      };
    });

    items.sort((a, b) => {
      if (a.porcentajePlot !== b.porcentajePlot) {
        return a.porcentajePlot - b.porcentajePlot;
      }
      return a.nombre.localeCompare(b.nombre, 'es');
    });

    const mapa = new Map<string, DatoReposicion>();
    for (const item of items) {
      mapa.set(item.idKey, item);
    }

    const totalPorPedir = items.filter((item) => item.requierePedido).length;
    const maximoDato = items.reduce(
      (max, item) => Math.max(max, item.porcentajePlot),
      100,
    );
    const limiteEje = Math.max(125, Math.ceil((maximoDato * 1.1) / 25) * 25);

    return {
      datosGrafico: items,
      mapaPorId: mapa,
      productosPorPedir: totalPorPedir,
      maxEjeX: limiteEje,
    };
  }, [productos]);

  const tituloConclusion = cargando
    ? 'Revisando qué toca pedir...'
    : datosGrafico.length === 0
      ? 'Qué productos hay que pedir'
      : productosPorPedir === 0
        ? 'No toca pedir ningún producto'
        : productosPorPedir === 1
          ? 'Toca pedir 1 producto'
          : `Toca pedir ${productosPorPedir} productos`;

  const alturaGrafico = Math.max(250, datosGrafico.length * 34 + 62);
  const colorError = theme.palette.error.main;
  const colorGris = theme.palette.grey[500];

  return (
    <Card component="section" aria-labelledby="titulo-grafico-reposicion">
      <Box
        sx={{
          px: 2.5,
          py: 2,
          borderBottom: `1px solid ${PALETA.border}`,
          bgcolor: '#f8fbfd',
        }}
      >
        <Box sx={{display: 'flex', alignItems: 'center', gap: 1.25}}>
          <Box
            aria-hidden="true"
            sx={{
              width: 34,
              height: 34,
              borderRadius: 2,
              bgcolor:
                !cargando && productosPorPedir > 0
                  ? theme.palette.error.light
                  : '#eef4f7',
              color:
                !cargando && productosPorPedir > 0
                  ? colorError
                  : PALETA.charcoalBlue,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <InventoryOutlinedIcon sx={{fontSize: 20}} />
          </Box>
          <Box sx={{minWidth: 0}}>
            <Typography
              id="titulo-grafico-reposicion"
              variant="subtitle1"
              sx={{
                fontWeight: 700,
                color:
                  !cargando && productosPorPedir > 0
                    ? colorError
                    : PALETA.charcoalBlue,
                lineHeight: 1.2,
              }}
            >
              {tituloConclusion}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{display: 'block', mt: 0.25}}>
              Stock como % del mínimo · de menor a mayor
            </Typography>
          </Box>
        </Box>

        {!cargando && datosGrafico.length > 0 && (
          <Box
            sx={{
              mt: 1.5,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 2,
              alignItems: 'center',
            }}
          >
            <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.75}}>
              <Box
                aria-hidden="true"
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: 0.75,
                  bgcolor: colorError,
                }}
              />
              <Typography variant="caption" color="text.secondary" sx={{fontWeight: 600}}>
                100 % o menos (pedir)
              </Typography>
            </Box>
            <Box sx={{display: 'inline-flex', alignItems: 'center', gap: 0.75}}>
              <Box
                aria-hidden="true"
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: 0.75,
                  bgcolor: colorGris,
                }}
              />
              <Typography variant="caption" color="text.secondary" sx={{fontWeight: 600}}>
                Sobre el mínimo
              </Typography>
            </Box>
          </Box>
        )}
      </Box>

      <CardContent sx={{p: {xs: 1.5, sm: 2}, '&:last-child': {pb: {xs: 1.5, sm: 2}}}}>
        {cargando ? (
          <Stack spacing={1.5} sx={{p: 1}} aria-busy="true">
            {[0, 1, 2, 3, 4, 5].map((fila) => (
              <Box key={fila} sx={{display: 'flex', alignItems: 'center', gap: 1.5}}>
                <Skeleton variant="rounded" width={100} height={18} />
                <Skeleton variant="rounded" height={22} sx={{flex: 1}} />
              </Box>
            ))}
          </Stack>
        ) : datosGrafico.length === 0 ? (
          <Box sx={{px: 2, py: 4, textAlign: 'center'}}>
            <Typography variant="body2" color="text.primary" sx={{fontWeight: 600}}>
              Sin productos para analizar.
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{mt: 0.5}}>
              Cuando agregues artículos al inventario verás aquí cuáles toca pedir.
            </Typography>
          </Box>
        ) : (
          <Box
            role="region"
            aria-label={`${tituloConclusion}. Gráfico horizontal de porcentaje de stock respecto al mínimo.`}
            sx={{width: '100%'}}
          >
            <BarChart
              height={alturaGrafico}
              layout="horizontal"
              hideLegend
              borderRadius={6}
              grid={{vertical: true}}
              margin={{top: 26, right: 20, bottom: 28, left: 4}}
              yAxis={[
                {
                  id: 'productos-reposicion-y',
                  scaleType: 'band',
                  data: datosGrafico.map((item) => item.idKey),
                  width: 124,
                  valueFormatter: (valor, context) => {
                    const item = mapaPorId.get(String(valor));
                    if (!item) {
                      return String(valor);
                    }
                    return context.location === 'tick'
                      ? acortarNombre(item.nombre, 16)
                      : item.nombre;
                  },
                  tickLabelStyle: {
                    fontSize: 12,
                    fill: theme.palette.text.primary,
                    fontWeight: 500,
                  },
                },
              ]}
              xAxis={[
                {
                  id: 'porcentaje-minimo-x',
                  min: 0,
                  max: maxEjeX,
                  valueFormatter: (valor: number) => `${Math.round(valor)} %`,
                  tickLabelStyle: {
                    fontSize: 11,
                    fontFamily: 'IBM Plex Mono',
                    fill: theme.palette.text.secondary,
                  },
                },
              ]}
              series={[
                {
                  id: 'stock-porcentaje',
                  label: 'Stock vs mínimo',
                  data: datosGrafico.map((item) => item.porcentajePlot),
                  colorGetter: ({dataIndex}) =>
                    datosGrafico[dataIndex]?.requierePedido ? colorError : colorGris,
                  valueFormatter: (_, {dataIndex}) => {
                    const item = datosGrafico[dataIndex];
                    if (!item) {
                      return '';
                    }
                    return `${item.porcentajeMostrar} % (${item.stockActual} / ${item.stockMinimo} uds.)`;
                  },
                },
              ]}
            >
              <ChartsReferenceLine
                x={100}
                axisId="porcentaje-minimo-x"
                label="mínimo"
                labelAlign="start"
                spacing={{x: 6, y: 4}}
                lineStyle={{
                  stroke: colorError,
                  strokeDasharray: '4 4',
                  strokeWidth: 1.75,
                }}
                labelStyle={{
                  fill: colorError,
                  fontWeight: 700,
                  fontSize: 12,
                }}
              />
            </BarChart>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
