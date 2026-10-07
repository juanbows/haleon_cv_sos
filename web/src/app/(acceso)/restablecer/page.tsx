import type { Metadata } from "next"

import { EncabezadoAcceso } from "@/components/acceso/encabezado"
import { FormularioRestablecer } from "@/components/acceso/formulario-restablecer"
import { exigirCuenta } from "@/lib/acceso/sesion"

export const metadata: Metadata = { title: "Contraseña nueva" }

export default async function RestablecerPage() {
  await exigirCuenta()
  return (
    <>
      <EncabezadoAcceso titulo="Contraseña nueva" detalle="Elige una que no uses en otros sitios." />
      <FormularioRestablecer />
    </>
  )
}
