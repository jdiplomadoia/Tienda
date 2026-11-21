# Tienda La Esquina

Aplicación web para llevar el inventario y los movimientos de mercancía de una tienda de barrio. Permite consultar existencias, recibir alertas cuando un producto está por acabarse y registrar entradas y salidas conectadas a Supabase.

## Ventanas

1. **Inventario:** muestra el resumen general (total de productos, productos con stock bajo y movimientos registrados), un buscador por nombre, filtro por categoría y la tabla de productos leída desde `vista_productos` con precios en pesos colombianos y la etiqueta **Stock bajo** cuando corresponde.
2. **Nuevo producto:** formulario para crear un producto con nombre, categoría, precio de venta y stock mínimo. Todo producto inicia con stock `0` y solo se modifica mediante movimientos.
3. **Movimientos:** formulario para registrar entradas o salidas de mercancía y consultar al lado el historial ordenado del más reciente al más antiguo. Si una salida supera el stock disponible, la base de datos la rechaza y se muestra el mensaje devuelto debajo del formulario.

## Variables de entorno

Copia `.env.example` a `.env` y define las credenciales públicas de tu proyecto de Supabase:

- `VITE_SUPABASE_URL`: URL del proyecto en Supabase.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: clave pública (`publishable key`) del proyecto.

Si estas variables no están definidas, `src/config.ts` usa los valores por defecto configurados para la aplicación.

## Cómo ejecutarla en local

```bash
npm install
npm run dev
```

Para generar la compilación de producción (por ejemplo, para publicar en Vercel):

```bash
npm run build
```
