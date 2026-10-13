import type { Metadata } from "next"
import { Archivo, JetBrains_Mono } from "next/font/google"
import { PantallaCarga, ScriptCarga } from "@/components/carga/pantalla-carga"
import { ID_CONTENIDO } from "@/lib/carga"
import "./globals.css"

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
})

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
})

export const metadata: Metadata = {
  title: {
    default: "Plan Victoria · Cada cara cuenta",
    template: "%s · Plan Victoria",
  },
  description: "Apoyo para la auditoría de exhibición del Plan Victoria — Haleon × Eficacia",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: ScriptCarga marca <html> antes de que React hidrate.
    <html lang="es-CO" className={`${archivo.variable} ${jetbrains.variable}`} suppressHydrationWarning>
      <body>
        <ScriptCarga />
        <PantallaCarga />
        {/* Se vuelve inerte mientras la pantalla de carga está encima (lib/carga.ts) */}
        <div id={ID_CONTENIDO} className="contents">
          {children}
        </div>
      </body>
    </html>
  )
}
