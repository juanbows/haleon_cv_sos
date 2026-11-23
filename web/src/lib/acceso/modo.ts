// Interruptor del flujo de cuentas.
//
// Con cuentas (reactivadas el 2026-11-20 para el despliegue en Vercel): el panel exige sesión y la web
// abre en el ingreso. Entre el 2026-11-17 y el 2026-11-20 estuvo en false (rama frontend): las pantallas
// de acceso quedaban ocultas y la web abría directo en el panel con la sesión de demostración. El flujo
// de acceso (pantallas, acciones, proxy, Supabase Auth) no cambia entre un modo y otro.
export const CON_CUENTAS = true
