import type { Metadata } from "next"

import { EncabezadoAcceso } from "@/components/acceso/encabezado"
import { FormularioRecuperar } from "@/components/acceso/formulario-recuperar"

export const metadata: Metadata = { title: "Recuperar contraseña" }

export default function RecuperarPage() {
  return (
    <>
      <EncabezadoAcceso titulo="Recuperar contraseña" detalle="Te enviamos un enlace para crear una nueva." />
      <FormularioRecuperar />
    </>
  )
}
