export interface Categoria {
  id: number | string;
  nombre: string;
}

export interface ProductoVista {
  id: number | string;
  nombre: string;
  categoria: string;
  categoria_id: number | string;
  precio: number;
  stock_actual: number;
  stock_minimo: number;
  stock_bajo: boolean;
}

export type TipoMovimiento = 'entrada' | 'salida';

export interface Movimiento {
  id: number | string;
  producto_id: number | string;
  tipo: TipoMovimiento;
  cantidad: number;
  nota: string | null;
  creado_en: string;
}
