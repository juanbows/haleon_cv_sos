"use client"

import { useActionState } from "react"
import Link from "next/link"

import { ingresar, type Estado } from "@/lib/acceso/acciones"

import { Aparecer, useIntento } from "./aparecer"
import { BotonAcceso } from "./boton-acceso"
import { Campo } from "./campo"
import { Mensaje } from "./mensaje"

export function FormularioIngreso({ siguiente, aviso }: { siguiente?: string; aviso?: string }) {
  const [estado, accion] = useActionState<Estado, FormData>(ingresar, {})
  const intento = useIntento(estado)

  return (
    <form action={accion} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="siguiente" value={siguiente ?? ""} />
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
        <Campo
          etiqueta="Contraseña"
          name="contrasena"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••••••"
          required
        />
        <div className="flex flex-col gap-3">
          {/* El mensaje y el botón van juntos para que un mensaje vacío no deje hueco */}
          <Mensaje error={estado.error ?? aviso} intento={intento} />
          <BotonAcceso ocupado="Verificando">Entrar</BotonAcceso>
        </div>
        <div className="flex items-center justify-between text-[13px]">
          <Link href="/recuperar" className="text-ink-500 hover:text-ink-950 underline-offset-4 transition-colors hover:underline">
            ¿Olvidaste tu contraseña?
          </Link>
          <Link href="/registro" className="text-efi-blue font-semibold underline-offset-4 hover:underline">
            Crear cuenta
          </Link>
        </div>
      </Aparecer>
    </form>
  )
}
