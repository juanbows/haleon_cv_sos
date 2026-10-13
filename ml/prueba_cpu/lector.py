"""Lectura de texto con RapidOCR (modelos PP-OCR en ONNX, incluidos en el paquete)."""
import numpy as np
from rapidocr_onnxruntime import RapidOCR


class Lector:
    def __init__(self) -> None:
        self.motor = RapidOCR()

    def leer(self, rgb: np.ndarray) -> list[dict]:
        """Devuelve cada línea leída con su texto, confianza y caja (x1, y1, x2, y2)."""
        resultado, _ = self.motor(np.ascontiguousarray(rgb[:, :, ::-1]))
        lineas = []
        for caja, texto, confianza in resultado or []:
            puntos = np.asarray(caja, dtype=float)
            lineas.append({
                "texto": texto,
                "confianza": round(float(confianza), 3),
                "caja": [round(float(v), 1) for v in (puntos[:, 0].min(), puntos[:, 1].min(),
                                                      puntos[:, 0].max(), puntos[:, 1].max())],
            })
        return lineas
