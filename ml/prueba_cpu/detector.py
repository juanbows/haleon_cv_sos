"""Detector genérico de productos: YOLO11s entrenado con SKU-110K y exportado a ONNX.

Tiene una sola clase ("objeto"): dice dónde hay un producto, no cuál es.
Los pesos van en datos/modelos/sku110k-yolo11/ y no se versionan (ver ml/README.md).
"""
import cv2
import numpy as np
import onnxruntime as ort

from comun import MODELOS

LADO = 640
PESOS = MODELOS / "sku110k-yolo11" / "sku110k-yolo11-s640.onnx"


class Detector:
    def __init__(self, umbral: float = 0.30, iou: float = 0.5) -> None:
        self.sesion = ort.InferenceSession(str(PESOS), providers=["CPUExecutionProvider"])
        self.entrada = self.sesion.get_inputs()[0].name
        self.umbral = umbral
        self.iou = iou

    def _pasada(self, rgb: np.ndarray) -> np.ndarray:
        """Una inferencia sobre una imagen o un mosaico. Devuelve filas x1, y1, x2, y2, puntaje."""
        alto, ancho = rgb.shape[:2]
        escala = LADO / max(alto, ancho)
        nuevo_alto, nuevo_ancho = round(alto * escala), round(ancho * escala)
        lienzo = np.full((LADO, LADO, 3), 114, np.uint8)
        dy, dx = (LADO - nuevo_alto) // 2, (LADO - nuevo_ancho) // 2
        lienzo[dy:dy + nuevo_alto, dx:dx + nuevo_ancho] = cv2.resize(
            rgb, (nuevo_ancho, nuevo_alto), interpolation=cv2.INTER_AREA)
        tensor = lienzo.astype(np.float32).transpose(2, 0, 1)[None] / 255.0
        cx, cy, w, h, puntaje = self.sesion.run(None, {self.entrada: tensor})[0][0]
        m = puntaje >= self.umbral
        cx, cy, w, h, puntaje = cx[m], cy[m], w[m], h[m], puntaje[m]
        return np.stack([(cx - w / 2 - dx) / escala, (cy - h / 2 - dy) / escala,
                         (cx + w / 2 - dx) / escala, (cy + h / 2 - dy) / escala, puntaje], axis=1)

    def detectar(self, rgb: np.ndarray, mosaico: int | None = None, traslape: float = 0.25) -> np.ndarray:
        """Sobre la imagen completa (mosaico=None) o por mosaicos de `mosaico` px con traslape.

        En mosaicos, cada caja se queda solo si su centro cae en la parte propia del mosaico
        (sin la mitad del traslape); la supresión de no máximos limpia lo que quede repetido.
        """
        if not mosaico:
            return self._suprimir(self._pasada(rgb))
        alto, ancho = rgb.shape[:2]
        partes = []
        for y0 in _origenes(alto, mosaico, traslape):
            for x0 in _origenes(ancho, mosaico, traslape):
                y1, x1 = min(y0 + mosaico, alto), min(x0 + mosaico, ancho)
                cajas = self._pasada(rgb[y0:y1, x0:x1])
                cajas[:, [0, 2]] += x0
                cajas[:, [1, 3]] += y0
                margen = int(mosaico * traslape / 2)
                zx0, zx1 = x0 + (margen if x0 > 0 else 0), x1 - (margen if x1 < ancho else 0)
                zy0, zy1 = y0 + (margen if y0 > 0 else 0), y1 - (margen if y1 < alto else 0)
                centro_x, centro_y = (cajas[:, 0] + cajas[:, 2]) / 2, (cajas[:, 1] + cajas[:, 3]) / 2
                propias = (centro_x >= zx0) & (centro_x < zx1) & (centro_y >= zy0) & (centro_y < zy1)
                partes.append(cajas[propias])
        return self._suprimir(np.concatenate(partes) if partes else np.zeros((0, 5)))

    def _suprimir(self, cajas: np.ndarray) -> np.ndarray:
        if len(cajas) == 0:
            return cajas
        xywh = np.column_stack([cajas[:, 0], cajas[:, 1], cajas[:, 2] - cajas[:, 0], cajas[:, 3] - cajas[:, 1]])
        indices = cv2.dnn.NMSBoxes(xywh.tolist(), cajas[:, 4].tolist(), self.umbral, self.iou)
        return cajas[np.asarray(indices, dtype=int).reshape(-1)]


def _origenes(largo: int, mosaico: int, traslape: float) -> list[int]:
    if largo <= mosaico:
        return [0]
    paso = int(mosaico * (1 - traslape))
    origenes = list(range(0, largo - mosaico + 1, paso))
    if origenes[-1] + mosaico < largo:
        origenes.append(largo - mosaico)
    return origenes
