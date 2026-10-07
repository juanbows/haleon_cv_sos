"use client"

import { AnimatePresence, motion } from "motion/react"

/** Texto del aviso de privacidad (docs/ACCESO_Y_SEGURIDAD.md §3.8). Versión 2026-10-06. */
export function AvisoPrivacidad({ abierto }: { abierto: boolean }) {
  return (
    <AnimatePresence initial={false}>
      {abierto && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden"
        >
          <div className="border-ink-100 text-ink-700 mt-2 flex flex-col gap-2 rounded-[4px] border bg-white p-3.5 text-[12.5px] leading-relaxed">
            <p className="micro text-ink-500">Aviso de privacidad · versión 2026-10-06</p>
            <p>
              <strong>Eficacia</strong> es responsable de los datos de tu cuenta en la plataforma del Plan Victoria. Guardamos tu correo, que es tu
              usuario, y el registro de lo que haces en la app (ingresos, descargas y cambios).
            </p>
            <p>
              Los usamos solo para darte acceso y dejar trazabilidad de la auditoría del Plan Victoria. No se usan para
              nada más ni se comparten fuera de Eficacia y Haleon. Las fotos son de góndolas; si aparece una persona por
              accidente, se difumina en las imágenes que muestra la app.
            </p>
            <p>
              Los datos se guardan en servidores de Supabase en Estados Unidos, país con nivel adecuado de protección
              según la Superintendencia de Industria y Comercio. Puedes consultar, corregir o pedir que se borre tu
              cuenta escribiendo a Eficacia.
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
