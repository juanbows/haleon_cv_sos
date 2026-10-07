"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Bell, LayoutGrid, LogOut, Rows3, Smartphone, Store, Upload } from "lucide-react"

import { salir } from "@/lib/acceso/acciones"

import { cn } from "@/lib/utils"

import { CoBrand, Marca } from "./logo-slot"

const NAV = [
  { href: "/panorama", label: "Panorama", icono: LayoutGrid },
  { href: "/droguerias", label: "Droguerías", icono: Store },
  { href: "/mediciones/nueva", label: "Nueva medición", icono: Upload },
  { href: "/alertas", label: "Alertas", icono: Bell, insignia: true },
  { href: "/planogramas", label: "Planogramas", icono: Rows3 },
  { href: "/captura", label: "Captura guiada", icono: Smartphone },
]

export interface UsuarioBarra {
  nombre: string
  rol: string
  demostracion?: boolean
}

function iniciales(nombre: string) {
  const partes = nombre.split(/[\s@._-]+/).filter(Boolean)
  return ((partes[0]?.[0] ?? "") + (partes[1]?.[0] ?? "")).toUpperCase() || "·"
}

export function BarraLateral({ alertas, usuario }: { alertas: number; usuario: UsuarioBarra }) {
  const ruta = usePathname()

  return (
    <aside className="bg-paper border-ink-100 sticky top-0 flex h-dvh w-[232px] shrink-0 flex-col border-r">
      <div className="flex h-[72px] items-center px-5">
        <Link href="/panorama" aria-label="Plan Victoria, inicio">
          <Marca />
        </Link>
      </div>

      <nav className="flex flex-col gap-0.5 pt-2" aria-label="Principal">
        {NAV.map(({ href, label, icono: Icono, insignia }) => {
          const activo = ruta === href || (href !== "/panorama" && ruta.startsWith(href))
          return (
            <Link
              key={href}
              href={href}
              aria-current={activo ? "page" : undefined}
              className={cn(
                "relative flex h-10 items-center gap-2.5 pr-4 pl-5 text-sm transition-colors",
                activo ? "text-ink-950 font-semibold" : "text-ink-500 hover:text-ink-950"
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "absolute top-2 bottom-2 left-0 w-[3px] rounded-r-sm transition-colors",
                  activo ? "bg-haleon" : "bg-transparent"
                )}
              />
              <Icono className="size-[18px]" strokeWidth={1.5} />
              <span>{label}</span>
              {insignia && alertas > 0 && (
                <span className="bg-alerta text-ink-950 cifra ml-auto rounded-full px-1.5 text-[11px] leading-[18px]">
                  {alertas}
                </span>
              )}
            </Link>
          )
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-4 p-5">
        <div className="border-ink-100 text-ink-500 micro rounded-sm border border-dashed px-2 py-1.5 normal-case tracking-normal">
          Prototipo · datos de demostración
        </div>
        <CoBrand />
        <div className="bg-ink-100 h-px" />
        <div className="flex items-center gap-2.5">
          <div className="bg-ink-100 flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold">
            {iniciales(usuario.nombre)}
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[13px] font-semibold" title={usuario.nombre}>
              {usuario.nombre}
            </span>
            <span className="text-ink-500 text-[11px]">{usuario.rol}</span>
          </div>
          {!usuario.demostracion && (
            <form action={salir}>
              <button
                type="submit"
                className="text-ink-500 hover:text-ink-950 hover:bg-ink-100 flex size-8 items-center justify-center rounded-md transition-colors"
                aria-label="Salir"
                title="Salir"
              >
                <LogOut className="size-4" strokeWidth={1.5} />
              </button>
            </form>
          )}
        </div>
      </div>
    </aside>
  )
}
