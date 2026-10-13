"use client"

import { useActionState, useState } from "react"
import Link from "next/link"
import { motion } from "motion/react"
import { Check } from "lucide-react"

import { registrarse, type Estado } from "@/lib/acceso/acciones"
import { cn } from "@/lib/utils"

import { Aparecer, useIntento } from "./aparecer"
import { AvisoPrivacidad } from "./aviso-privacidad"
import { BotonAcceso } from "./boton-acceso"
import { Campo } from "./campo"
import { Medidor } from "./medidor"
import { Mensaje } from "./mensaje"

export function FormularioRegistro() {
  const [estado, accion] = useActionState<Estado, FormData>(registrarse, {})
  const intento = useIntento(estado)
  const [contrasena, setContrasena] = useState("")
  const [confirmacion, setConfirmacion] = useState("")
  const [acepto, setAcepto] = useState(false)
  const [verAviso, setVerAviso] = useState(false)
  const coinciden = confirmacion.length > 0 && confirmacion === contrasena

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
        <Campo
          etiqueta="Contraseña"
          name="contrasena"
          type="password"
          autoComplete="new-password"
          value={contrasena}
          onChange={(e) => setContrasena(e.target.value)}
          required
          ayuda={<Medidor contrasena={contrasena} />}
        />
        <Campo
          etiqueta="Repite la contraseña"
          name="confirmacion"
          type="password"
          autoComplete="new-password"
          value={confirmacion}
          onChange={(e) => setConfirmacion(e.target.value)}
          required
          ayuda={
            <motion.p
              className={cn("micro normal-case tracking-normal", coinciden ? "text-haleon-700" : "text-ink-500")}
              animate={{ opacity: confirmacion ? 1 : 0 }}
            >
              {coinciden ? "✓ Coinciden" : "Aún no coinciden"}
            </motion.p>
          }
        />
        <div>
          <label className="flex cursor-pointer items-start gap-2.5 text-[13px]">
            <input
              type="checkbox"
              name="aviso"
              checked={acepto}
              onChange={(e) => setAcepto(e.target.checked)}
              className="peer sr-only"
            />
            <span
              aria-hidden
              className={cn(
                "border-ink-300 mt-px flex size-[18px] shrink-0 items-center justify-center rounded-[3px] border bg-white transition-colors",
                "peer-focus-visible:outline-ring peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2",
                acepto && "bg-haleon border-haleon"
              )}
            >
              <motion.span initial={false} animate={{ scale: acepto ? 1 : 0 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}>
                <Check className="text-ink-950 size-3.5" strokeWidth={3} />
              </motion.span>
            </span>
            <span className="text-ink-700">
              <span>Acepto el </span>
              <button
                type="button"
                onClick={() => setVerAviso((v) => !v)}
                className="text-efi-blue font-semibold underline-offset-4 hover:underline"
                aria-expanded={verAviso}
              >
                aviso de privacidad
              </button>
            </span>
          </label>
          <AvisoPrivacidad abierto={verAviso} />
        </div>
        <div className="flex flex-col gap-3">
          {/* El mensaje y el botón van juntos para que un mensaje vacío no deje hueco */}
          <Mensaje error={estado.error} intento={intento} />
          <BotonAcceso ocupado="Creando cuenta">Crear cuenta</BotonAcceso>
        </div>
        <p className="text-ink-500 text-[13px]">
          ¿Ya tienes cuenta?{" "}
          <Link href="/ingresar" className="text-efi-blue font-semibold underline-offset-4 hover:underline">
            Ingresar
          </Link>
        </p>
      </Aparecer>
    </form>
  )
}
