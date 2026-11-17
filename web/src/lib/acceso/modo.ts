// Interruptor del flujo de cuentas.
//
// Por ahora la app se usa sin cuentas (pedido del 2026-11-17, rama frontend): el ingreso, el registro
// y las demás pantallas de acceso quedan ocultas y la web abre directo en el panel, con la sesión de
// demostración. El flujo de acceso (pantallas, acciones, proxy, Supabase Auth) sigue intacto: para
// volver a exigir cuenta basta con poner CON_CUENTAS en true.
export const CON_CUENTAS = false
