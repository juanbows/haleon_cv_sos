"use client"

import { useActionState } from "react"
import Link from "next/link"

import { recuperar, type Estado } from "@/lib/acceso/acciones"

import { Aparecer, useIntento } from "./aparecer"
import { BotonAcceso } from "./boton-acceso"
import { Campo } from "./campo"
import { Mensaje } from "./mensaje"

export function FormularioRecuperar() {
  const [estado, accion] = useActionState<Estado, FormData>(recuperar, {})
  const intento = useIntento(estado)

  return (
    <form action={accion} className="flex flex-col gap-5" noValidate>
      <Aparecer retraso={0.25} className="flex flex-col gap-5">
        <Campo
          etiqueta="Correo corporativo"
          name="correo"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="nombre@eficacia.com.co"
          defaultValue={estado.correo}
          required
          enfocarAlCargar
        />
        <div className="flex flex-col gap-3">
          {/* El mensaje y el botón van juntos para que un mensaje vacío no deje hueco */}
          <Mensaje error={estado.error} ok={estado.ok} intento={intento} />
          <BotonAcceso ocupado="Enviando">Enviar enlace</BotonAcceso>
        </div>
        <Link href="/ingresar" className="text-ink-500 hover:text-ink-950 text-[13px] underline-offset-4 hover:underline">
          ← Volver a ingresar
        </Link>
      </Aparecer>
    </form>
  )
}
