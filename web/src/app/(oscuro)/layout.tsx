import { exigirAcceso } from "@/lib/acceso/sesion"

export default async function OscuroLayout({ children }: LayoutProps<"/">) {
  await exigirAcceso()
  return <div className="dark bg-ink-950 min-h-dvh text-white">{children}</div>
}
