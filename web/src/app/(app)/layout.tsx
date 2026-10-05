import { BarraLateral } from "@/components/shell/barra-lateral"
import { RESULTADOS } from "@/domain/mediciones"

export default function AppLayout({ children }: LayoutProps<"/">) {
  const alertas = RESULTADOS.reduce((n, r) => n + r.intrusos, 0)
  return (
    <div className="flex min-h-dvh">
      <BarraLateral alertas={alertas} />
      <main className="guias-montante min-w-0 flex-1">{children}</main>
    </div>
  )
}
