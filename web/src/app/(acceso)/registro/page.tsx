import type { Metadata } from "next"

import { EncabezadoAcceso } from "@/components/acceso/encabezado"
import { FormularioRegistro } from "@/components/acceso/formulario-registro"

export const metadata: Metadata = { title: "Crear cuenta" }

export default function RegistroPage() {
  return (
    <>
      <EncabezadoAcceso titulo="Crear cuenta" detalle="Con tu correo corporativo y una contraseña. Entras de inmediato." />
      <FormularioRegistro />
    </>
  )
}
