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
