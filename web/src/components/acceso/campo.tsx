"use client"

import { useId, useState, type InputHTMLAttributes } from "react"
import { Eye, EyeOff } from "lucide-react"

import { cn } from "@/lib/utils"

/** Campo del acceso: etiqueta de máquina, y un riel verde que se dibuja al enfocar. */
export function Campo({
  etiqueta,
  ayuda,
  className,
  type = "text",
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { etiqueta: string; ayuda?: React.ReactNode }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const esClave = type === "password"

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="micro text-ink-500">
        {etiqueta}
      </label>
      <div className="group relative">
        <input
          id={id}
          type={esClave && visible ? "text" : type}
          className={cn(
            "border-ink-100 text-ink-950 placeholder:text-ink-300 h-12 w-full rounded-[4px] border bg-white px-3.5 text-[15px] transition-colors outline-none",
            "focus:border-ink-300 focus-visible:outline-none",
            esClave && "pr-11"
          )}
          {...props}
        />
        <span
          aria-hidden
          className="bg-haleon pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] origin-left scale-x-0 rounded-b-[4px] transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] group-focus-within:scale-x-100"
        />
        {esClave && (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="text-ink-500 hover:text-ink-950 absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded transition-colors"
            aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          >
            {visible ? <EyeOff className="size-4" strokeWidth={1.5} /> : <Eye className="size-4" strokeWidth={1.5} />}
          </button>
        )}
      </div>
      {ayuda}
    </div>
  )
}
