import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import {Box, Card, CardContent, Skeleton, Stack, Typography} from '@mui/material';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {PALETA} from '../theme';

export interface ProductoVendidoMes {
  productoId: string;
  nombre: string;
  nombreCorto: string;
  unidades: number;
}

interface ResumenVentasProps {
  datos: ProductoVendidoMes[];
  cargando: boolean;
  mesEtiqueta: string;
}

const COLORES_BARRAS = [
  PALETA.carrotOrange,
  PALETA.pacificCyan,
  PALETA.yellowGreen,
  PALETA.charcoalBlue,
  '#4f6b8a',
];

export function ResumenVentas({datos, cargando, mesEtiqueta}: ResumenVentasProps) {
  const alturaGrafico = Math.max(195, datos.length * 46 + 24);
  const liderMes = datos[0];

  return (
    <Box component="section" aria-labelledby="titulo-resumen-ventas" sx={{mb: 3}}>
      <Card>
        <Box
          sx={{
            px: {xs: 2.5, sm: 3},
            py: 2,
            borderBottom: `1px solid ${PALETA.border}`,
            bgcolor: '#f8fbfd',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
          }}
        >
          <Box sx={{display: 'flex', alignItems: 'center', gap: 1.25}}>
            <Box
              aria-hidden="true"
              sx={{
                width: 34,
                height: 34,
                borderRadius: 2,
                bgcolor: '#e3f5fa',
                color: PALETA.pacificCyan,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <TrendingUpRoundedIcon sx={{fontSize: 20}} />
            </Box>
            <Box>
              <Typography
                id="titulo-resumen-ventas"
                variant="subtitle1"
                sx={{fontWeight: 700, color: PALETA.charcoalBlue, lineHeight: 1.2}}
              >
                Resumen de ventas
              </Typography>
              <Typography variant="caption" color="text.secondary">
                5 productos más vendidos · {mesEtiqueta}
              </Typography>
            </Box>
          </Box>

          {!cargando && liderMes && (
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.75,
                color: PALETA.charcoalBlue,
              }}
            >
              <EmojiEventsRoundedIcon
                aria-hidden="true"
                sx={{color: PALETA.carrotOrange, fontSize: 18}}
              />
              <Typography variant="caption" sx={{fontWeight: 600}}>
                Líder del mes: {liderMes.nombre} ({liderMes.unidades} uds.)
              </Typography>
            </Box>
          )}
        </Box>

        <CardContent sx={{p: {xs: 2, sm: 3}, '&:last-child': {pb: {xs: 2, sm: 3}}}}>
          {cargando ? (
            <Stack spacing={1.5} aria-busy="true">
              {[0, 1, 2, 3, 4].map((item) => (
                <Box key={item} sx={{display: 'flex', alignItems: 'center', gap: 2}}>
                  <Skeleton variant="rounded" width={120} height={20} />
                  <Skeleton variant="rounded" height={24} sx={{flex: 1}} />
                </Box>
              ))}
            </Stack>
          ) : datos.length === 0 ? (
            <Box sx={{py: 3.5, textAlign: 'center'}}>
              <Typography variant="body2" color="text.primary" sx={{fontWeight: 600}}>
                Aún no hay salidas registradas en {mesEtiqueta}.
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{mt: 0.5}}>
                Cuando registres ventas, aquí verás los 5 productos con mayor rotación del mes.
              </Typography>
            </Box>
          ) : (
            <Box
              role="region"
              aria-label={`Gráfico de los ${datos.length} productos más vendidos en ${mesEtiqueta}`}
              sx={{width: '100%', height: `${alturaGrafico}px`}}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={datos}
                  layout="vertical"
                  margin={{top: 4, right: 44, left: 4, bottom: 4}}
                >
                  <CartesianGrid horizontal={false} stroke="#e4ecf2" />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{
                      fill: PALETA.charcoalBlue,
                      fontSize: 12,
                      fontFamily: 'IBM Plex Mono',
                    }}
                    axisLine={{stroke: PALETA.border}}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="nombreCorto"
                    width={136}
                    tick={{fill: PALETA.graphite, fontSize: 13, fontWeight: 500}}
                    axisLine={{stroke: PALETA.border}}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{fill: '#f1f6f9'}}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: `1px solid ${PALETA.border}`,
                      borderRadius: 12,
                      fontSize: '13px',
                      color: PALETA.graphite,
                      boxShadow: '0 8px 24px rgba(46, 64, 87, 0.12)',
                    }}
                    labelFormatter={(_, payload) => {
                      const item = payload?.[0]?.payload as
                        | ProductoVendidoMes
                        | undefined;
                      return item ? item.nombre : '';
                    }}
                    formatter={(value) => [`${value ?? 0} unidades`, 'Salidas del mes']}
                  />
                  <Bar
                    dataKey="unidades"
                    barSize={24}
                    radius={[0, 8, 8, 0]}
                    isAnimationActive={false}
                  >
                    {datos.map((entry, idx) => (
                      <Cell
                        key={entry.productoId}
                        fill={COLORES_BARRAS[idx % COLORES_BARRAS.length]}
                      />
                    ))}
                    <LabelList
                      dataKey="unidades"
                      position="right"
                      style={{
                        fill: PALETA.graphite,
                        fontSize: 12,
                        fontWeight: 600,
                        fontFamily: 'IBM Plex Mono',
                      }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
