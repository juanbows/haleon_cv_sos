import type { Metadata } from "next"
import { Archivo, JetBrains_Mono } from "next/font/google"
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
    default: "Riel · Inteligencia de góndola",
    template: "%s · Riel",
  },
  description: "Apoyo para la auditoría de exhibición del Plan Victoria — Haleon × Eficacia",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className={`${archivo.variable} ${jetbrains.variable}`}>
      <body>{children}</body>
    </html>
  )
}
