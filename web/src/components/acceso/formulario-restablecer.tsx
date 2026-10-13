"use client"

import { useActionState, useState } from "react"

import { restablecer, type Estado } from "@/lib/acceso/acciones"

import { Aparecer, useIntento } from "./aparecer"
import { BotonAcceso } from "./boton-acceso"
import { Campo } from "./campo"
import { Medidor } from "./medidor"
import { Mensaje } from "./mensaje"

export function FormularioRestablecer() {
  const [estado, accion] = useActionState<Estado, FormData>(restablecer, {})
  const intento = useIntento(estado)
  const [contrasena, setContrasena] = useState("")

  return (
    <form action={accion} className="flex flex-col gap-5" noValidate>
      <Aparecer retraso={0.25} className="flex flex-col gap-5">
        <Campo
          etiqueta="Contraseña nueva"
          name="contrasena"
          type="password"
          autoComplete="new-password"
          value={contrasena}
          onChange={(e) => setContrasena(e.target.value)}
          required
          enfocarAlCargar
          ayuda={<Medidor contrasena={contrasena} />}
        />
        <Campo etiqueta="Repite la contraseña" name="confirmacion" type="password" autoComplete="new-password" required />
        <div className="flex flex-col gap-3">
          {/* El mensaje y el botón van juntos para que un mensaje vacío no deje hueco */}
          <Mensaje error={estado.error} intento={intento} />
          <BotonAcceso ocupado="Guardando">Guardar y entrar</BotonAcceso>
        </div>
        <p className="text-ink-500 text-[12.5px]">Al guardarla se cierran las demás sesiones abiertas con tu cuenta.</p>
      </Aparecer>
    </form>
  )
}
