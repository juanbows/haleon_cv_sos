import type { Metadata } from "next"

import { EncabezadoAcceso } from "@/components/acceso/encabezado"
import { FormularioIngreso } from "@/components/acceso/formulario-ingreso"

export const metadata: Metadata = { title: "Ingresar" }

export default async function IngresarPage({ searchParams }: PageProps<"/ingresar">) {
  const { siguiente, enlace } = await searchParams
  return (
    <>
      <EncabezadoAcceso titulo="Ingresar" tituloOculto />
      <FormularioIngreso
        siguiente={typeof siguiente === "string" ? siguiente : undefined}
        aviso={enlace === "vencido" ? "El enlace venció o ya se usó. Pide uno nuevo." : undefined}
      />
    </>
  )
}
