import { BarraLateral } from "@/components/shell/barra-lateral"
import { RESULTADOS } from "@/domain/mediciones"
import { exigirAcceso, ROLES } from "@/lib/acceso/sesion"

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const sesion = await exigirAcceso()
  const alertas = RESULTADOS.reduce((n, r) => n + r.intrusos, 0)
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <BarraLateral
        alertas={alertas}
        usuario={{ nombre: sesion.nombre ?? sesion.correo, rol: ROLES[sesion.rol], demostracion: sesion.demostracion }}
      />
      <main className="guias-montante min-w-0 flex-1">{children}</main>
    </div>
  )
}
