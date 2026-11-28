# Tienda La Esquina: reglas de experiencia de usuario (UX)

## Usabilidad
- Incluir botones `+ Entrada` y `- Salida` en cada fila de Inventario para registrar la acción más frecuente sin cambiar de pantalla (10 heurísticas de Jakob Nielsen, nngroup.com).
- Reemplazar el desplegable de producto en Movimientos por un buscador con autocompletado que muestre el stock actual junto al nombre (10 heurísticas de Jakob Nielsen, nngroup.com).
- Dejar vacíos los campos de precio y stock mínimo en Nuevo producto con textos de guía, evitando guardar valores prellenados por error (10 heurísticas de Jakob Nielsen, nngroup.com).
- Añadir un botón «Anular» en cada fila del historial de movimientos y un filtro por producto para deshacer errores de digitación (GOV.UK Design System).
- Convertir la tarjeta «Productos con stock bajo» en un filtro clicable junto al buscador para aislar de inmediato lo que urge pedir al proveedor (10 heurísticas de Jakob Nielsen, nngroup.com).

## Accesibilidad mínima
- Asociar cada campo de entrada y selector a una etiqueta visible ubicada encima del cuadro, nunca solo como texto de guía interno (GOV.UK Design System).
- Garantizar un área táctil mínima de 24×24 px con separación entre botones de tabla, filtros y pestañas superiores para operar desde celular (WCAG 2.2 del W3C).
- Acompañar el color rojo de la etiqueta «Stock bajo» y del aviso de salida rechazada con texto explícito e ícono de alerta, sin depender solo del color (WCAG 2.2 del W3C).
- Mostrar contorno de foco visible de alto contraste al navegar con teclado por los formularios de Nuevo producto y Movimientos (WCAG 2.2 del W3C).

## Visualización de datos
Preguntas del tendero a los datos y su representación:
- ¿Cuántas unidades quedan de cada producto y cuáles están por acabarse? → Una tabla basta, con columna de estado «Stock bajo» cuando `stock_actual <= stock_minimo` (From Data to Viz, data-to-viz.com).
- ¿Cuál es el estado general de la tienda hoy (total de productos, alertas de reposición y movimientos)? → Tres tarjetas numéricas de un solo valor en la parte superior de Inventario (GOV.UK Design System).
- ¿Qué mercancía entró y qué se vendió recientemente? → Una tabla basta, ordenada del movimiento más reciente al más antiguo con etiqueta de tipo (From Data to Viz, data-to-viz.com).
- ¿Qué productos tienen mayor salida en la semana? → Gráfico de barras horizontales ordenado de mayor a menor cantidad vendida, en caso de ampliar reportes (From Data to Viz, data-to-viz.com).

## Textos de la interfaz
- Formatear todos los precios con signo peso y punto de miles sin decimales (`$12.500`) tanto en la tabla de Inventario como al digitar en Nuevo producto (10 heurísticas de Jakob Nielsen, nngroup.com).
- Mostrar debajo del formulario de Movimientos el mensaje rojo exacto «No hay suficiente stock: quedan N unidades» cuando una salida supere el inventario disponible (GOV.UK Design System).
- Mantener visible en Nuevo producto el aviso «El producto empieza con stock 0» sin incluir campo editable de stock inicial (GOV.UK Design System).
- Usar verbos de acción directos en los botones (`Guardar producto`, `Registrar`, `Anular`) y marcar los campos obligatorios con asterisco visible (GOV.UK Design System).
