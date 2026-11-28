import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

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

export function ResumenVentas({datos, cargando, mesEtiqueta}: ResumenVentasProps) {
  const alturaGrafico = Math.max(180, datos.length * 44 + 24);

  return (
    <section
      aria-labelledby="titulo-resumen-ventas"
      className="mb-6 bg-white border border-[#d8e0e8]"
    >
      <div className="px-5 py-3 border-b border-[#d8e0e8] bg-[#fafbfc] flex flex-wrap items-baseline justify-between gap-2">
        <h3
          id="titulo-resumen-ventas"
          className="text-sm font-semibold text-[#16202a]"
        >
          Resumen de ventas
        </h3>
        <span className="text-xs text-[#52606d]">
          5 productos más vendidos <span aria-hidden="true">·</span> {mesEtiqueta}
        </span>
      </div>

      <div className="p-4 sm:p-5">
        {cargando ? (
          <div className="space-y-3 py-2" aria-busy="true">
            {[0, 1, 2, 3, 4].map((item) => (
              <div key={item} className="flex items-center gap-4">
                <div className="h-4 w-28 bg-[#e9eef3] animate-pulse shrink-0" />
                <div className="h-5 flex-1 bg-[#eef2f6] animate-pulse" />
              </div>
            ))}
          </div>
        ) : datos.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm font-medium text-[#16202a]">
              Aún no hay salidas registradas en {mesEtiqueta}.
            </p>
            <p className="mt-1 text-sm text-[#52606d]">
              Cuando registres ventas, aquí verás los 5 productos con mayor rotación del mes.
            </p>
          </div>
        ) : (
          <div
            role="region"
            aria-label={`Gráfico de los ${datos.length} productos más vendidos en ${mesEtiqueta}`}
            style={{height: `${alturaGrafico}px`}}
            className="w-full"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={datos}
                layout="vertical"
                margin={{top: 4, right: 44, left: 4, bottom: 4}}
              >
                <CartesianGrid horizontal={false} stroke="#eef2f6" />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{fill: '#52606d', fontSize: 12, fontFamily: 'IBM Plex Mono'}}
                  axisLine={{stroke: '#d8e0e8'}}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="nombreCorto"
                  width={136}
                  tick={{fill: '#16202a', fontSize: 13}}
                  axisLine={{stroke: '#d8e0e8'}}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{fill: '#f4f6f8'}}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    border: '1px solid #d8e0e8',
                    borderRadius: 0,
                    fontSize: '13px',
                    color: '#16202a',
                  }}
                  labelFormatter={(_, payload) => {
                    const item = payload?.[0]?.payload as ProductoVendidoMes | undefined;
                    return item ? item.nombre : '';
                  }}
                  formatter={(value) => [`${value ?? 0} unidades`, 'Salidas del mes']}
                />
                <Bar
                  dataKey="unidades"
                  fill="#146c43"
                  barSize={22}
                  radius={[0, 2, 2, 0]}
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey="unidades"
                    position="right"
                    style={{
                      fill: '#16202a',
                      fontSize: 12,
                      fontWeight: 500,
                      fontFamily: 'IBM Plex Mono',
                    }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}
