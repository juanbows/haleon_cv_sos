import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { CuentaPendiente } from "@/components/acceso/cuenta-pendiente"
import { EncabezadoAcceso } from "@/components/acceso/encabezado"
import { INICIO } from "@/lib/acceso/rutas"
import { exigirCuenta } from "@/lib/acceso/sesion"

export const metadata: Metadata = { title: "Cuenta sin acceso" }

export default async function PendientePage() {
  const sesion = await exigirCuenta()
  if (sesion.rol) redirect(INICIO)
  return (
    <>
      <EncabezadoAcceso titulo="Cuenta sin acceso" />
      <CuentaPendiente correo={sesion.correo} />
    </>
  )
}
