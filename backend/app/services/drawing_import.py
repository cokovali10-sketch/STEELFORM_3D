"""DrawingImportService: inspects uploaded drawings (PNG/JPG/PDF/SVG/DXF) and extracts candidate dimensions."""
import io
import os
import re
import xml.etree.ElementTree as ET
from typing import Any

from PIL import Image


def _parse_dxf_basic(text: str) -> tuple[int, list[float], list[float], list[dict[str, Any]]]:
    """Lightweight ASCII DXF parser for LINE endpoints and basic bounding box."""
    lines = [ln.strip() for ln in text.splitlines()]
    xs: list[float] = []
    ys: list[float] = []
    dims: list[dict[str, Any]] = []
    entities = 0
    i = 0
    while i < len(lines) - 1:
        code, val = lines[i], lines[i + 1]
        if code == "0" and val in ("LINE", "LWPOLYLINE", "POLYLINE", "CIRCLE", "ARC", "DIMENSION"):
            entities += 1
        elif code in ("10", "11"):
            try:
                xs.append(float(val))
            except ValueError:
                pass
        elif code in ("20", "21"):
            try:
                ys.append(float(val))
            except ValueError:
                pass
        elif code == "42":
            try:
                v = float(val)
                if v > 0.1:
                    dims.append({"value": round(v, 2), "source": "DXF GROUP 42"})
            except ValueError:
                pass
        i += 2
    return entities, xs, ys, dims


def analyze_drawing(filename: str, content: bytes, known_length_m: float | None = None) -> dict[str, Any]:
    ext = os.path.splitext(filename.lower())[1]
    result: dict[str, Any] = {
        "filename": filename,
        "format": ext.lstrip("."),
        "size_bytes": len(content),
        "requires_user_confirmation": True,
        "confidence": "low",
        "warnings": [
            "Распознанные размеры являются предварительными и НЕ могут считаться достоверными без подтверждения пользователем."
        ],
        "metadata": {},
        "suggested_geometry": None,
        "detected_dimensions": [],
    }

    if ext in (".png", ".jpg", ".jpeg", ".webp"):
        try:
            img = Image.open(io.BytesIO(content))
            w, h = img.size
            aspect = round(w / max(1, h), 3)
            result["metadata"] = {"pixel_width": w, "pixel_height": h, "aspect_ratio": aspect, "mode": img.mode}
            if known_length_m and known_length_m > 0:
                est_w = round(max(6.0, min(100.0, known_length_m / max(0.3, aspect))), 1)
                result["suggested_geometry"] = {"length_m": round(known_length_m, 1), "width_m": est_w}
                result["confidence"] = "medium"
                result["warnings"].append("Ширина оценена по пропорции изображения и заданной калибровке длины.")
            else:
                result["warnings"].append("Для растрового изображения задайте известный размер (калибровку), чтобы получить масштаб.")
        except Exception as exc:
            result["warnings"].append(f"Не удалось прочитать изображение: {exc}")

    elif ext == ".dxf":
        try:
            entity_count, xs, ys, dims = _parse_dxf_basic(content.decode("utf-8", errors="ignore"))
            result["metadata"] = {"entity_count": entity_count}
            result["detected_dimensions"] = dims[:20]
            if xs and ys:
                raw_w = max(xs) - min(xs)
                raw_h = max(ys) - min(ys)
                scale = 0.001 if max(raw_w, raw_h) > 250 else 1.0
                est_len = round(max(6.0, min(200.0, max(raw_w, raw_h) * scale)), 1)
                est_wid = round(max(6.0, min(100.0, min(raw_w, raw_h) * scale)), 1)
                result["suggested_geometry"] = {"length_m": est_len, "width_m": est_wid}
                result["metadata"]["raw_bbox"] = [round(raw_w, 2), round(raw_h, 2)]
                result["metadata"]["assumed_scale"] = "mm -> m" if scale == 0.001 else "m"
                result["confidence"] = "medium"
        except Exception as exc:
            result["warnings"].append(f"Ошибка разбора DXF: {exc}")

    elif ext == ".svg":
        try:
            root = ET.fromstring(content.decode("utf-8", errors="ignore"))
            vb = root.attrib.get("viewBox", "")
            w_attr = root.attrib.get("width", "")
            h_attr = root.attrib.get("height", "")
            nums = [float(x) for x in re.findall(r"[-+]?\d*\.?\d+", vb)]
            result["metadata"] = {"viewBox": vb, "width": w_attr, "height": h_attr}
            if len(nums) == 4 and nums[2] > 0 and nums[3] > 0:
                aspect = nums[2] / nums[3]
                if known_length_m and known_length_m > 0:
                    result["suggested_geometry"] = {
                        "length_m": round(known_length_m, 1),
                        "width_m": round(max(6.0, min(100.0, known_length_m / max(0.3, aspect))), 1),
                    }
                    result["confidence"] = "medium"
        except Exception as exc:
            result["warnings"].append(f"Ошибка разбора SVG: {exc}")

    elif ext == ".pdf":
        try:
            import pymupdf as fitz
            doc = fitz.open(stream=content, filetype="pdf")
            result["metadata"] = {"page_count": len(doc)}
            if len(doc) > 0:
                r = doc[0].rect
                result["metadata"]["page_size_pt"] = [round(r.width, 1), round(r.height, 1)]
                aspect = r.width / max(1.0, r.height)
                if known_length_m and known_length_m > 0:
                    result["suggested_geometry"] = {
                        "length_m": round(known_length_m, 1),
                        "width_m": round(max(6.0, min(100.0, known_length_m / max(0.3, aspect))), 1),
                    }
                    result["confidence"] = "medium"
            doc.close()
        except Exception as exc:
            result["warnings"].append(f"Ошибка чтения PDF: {exc}")
    else:
        result["warnings"].append(f"Неподдерживаемый формат файла: {ext}")

    return result
