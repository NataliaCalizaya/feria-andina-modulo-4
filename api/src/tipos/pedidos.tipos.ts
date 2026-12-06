/** Estados permitidos para un pedido según el modelo de datos del MVP. */
export type EstadoPedido =
  | "pendiente"
  | "confirmado"
  | "cancelado"
  | "entregado";

/** Detalle puntual de validación o error de negocio asociado a un campo. */
export interface DetalleError {
  campo: string;
  mensaje: string;
}

/** Ítem recibido en el cuerpo de POST /pedidos. */
export interface ItemPedidoInput {
  producto_id: number;
  cantidad: number;
  descuento: number;
}

/** Cuerpo validado para crear un pedido en POST /pedidos. */
export interface CrearPedidoInput {
  cooperativaId: number;
  cliente_id: number;
  items: ItemPedidoInput[];
}

/** Registro persistido de cabecera de pedido. */
export interface PedidoRegistro {
  id: number;
  cooperativaId: number;
  cliente_id: number;
  estado: EstadoPedido;
  creado_en: string;
}

/** Registro persistido de ítem de pedido. */
export interface ItemPedidoRegistro {
  id: number;
  pedido_id: number;
  producto_id: number;
  cantidad: number;
  precio_unitario: number;
  descuento: number;
}

/** Ítem persistido y devuelto en la respuesta de POST /pedidos. */
export interface ItemPedidoCreado {
  id: number;
  producto_id: number;
  nombre: string;
  unidad_medida: string;
  cantidad: number;
  precio_unitario: number;
  descuento: number;
  subtotal: number;
}

/** Respuesta exitosa de POST /pedidos (HTTP 201). */
export interface PedidoCreado {
  id: number;
  cooperativaId: number;
  cliente_id: number;
  estado: EstadoPedido;
  creado_en: string;
  items: ItemPedidoCreado[];
  total: number;
}

/** Abstracción mínima de cliente SQL compatible con transacciones y mocks de test. */
export interface ClienteDb {
  query<T extends Record<string, unknown>>(
    sql: string,
    params?: readonly unknown[],
  ): Promise<{ rows: T[] }>;
}

/** Función que ejecuta un bloque de operaciones dentro de una transacción SQL. */
export type EjecutorTransaccion = <T>(
  operacion: (cliente: ClienteDb) => Promise<T>,
) => Promise<T>;
