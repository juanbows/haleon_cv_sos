import { LogosAcceso } from "@/components/acceso/encabezado"
import { Vitrina } from "@/components/acceso/vitrina"

export default function AccesoLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="bg-paper grid min-h-dvh lg:grid-cols-2">
      <div className="hidden lg:sticky lg:top-0 lg:block lg:h-dvh">
        <Vitrina />
      </div>
      <div className="h-24 lg:hidden">
        <Vitrina compacta />
      </div>
      <main className="relative flex justify-start px-6 pt-20 pb-12 lg:pt-[11vh] lg:pr-10 lg:pb-16 lg:pl-10 xl:pl-14">
        <LogosAcceso />
        <div className="w-full max-w-[420px]">
          {children}
          <p className="text-ink-500 border-ink-100 mt-10 border-t pt-6 text-[12.5px]">
            ¿Problemas para entrar? Escribe al administrador del programa en Eficacia.
          </p>
        </div>
      </main>
    </div>
  )
}
