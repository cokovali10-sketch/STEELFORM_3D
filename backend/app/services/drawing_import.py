"""DrawingImportService v2: real CV extraction (contour polygon, grid axes, openings, roof hints).

Supported formats: PNG, JPG, JPEG, WEBP, DXF, SVG, PDF.
Uses NumPy + Pillow image processing for raster drawings:
- Auto-polarity thresholding to isolate ink/drawing lines from paper/background
- True outer bounding box & multi-band contour polygon detection (detects L-shape / U-shape / non-rectangular)
- Row/column projection peaks to estimate structural grid axes (bay count & transverse spans)
- Perimeter gap/color heuristic for candidate wall openings
- Honest confidence & mandatory user confirmation before modifying the 3D model
"""

import io
import os
import re
import xml.etree.ElementTree as ET
from typing import Any

import numpy as np
from PIL import Image, ImageOps


def _prepare_grayscale(img: Image.Image, max_side: int = 1200) -> np.ndarray:
    """Normalizes EXIF rotation, composites transparency onto white, and downscales large photos."""
    img = ImageOps.exif_transpose(img)
    if img.mode in ("RGBA", "LA", "PA") or (img.mode == "P" and "transparency" in img.info):
        rgba = img.convert("RGBA")
        bg = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
        img = Image.alpha_composite(bg, rgba).convert("RGB")
    else:
        img = img.convert("RGB")
    w, h = img.size
    if max(w, h) > max_side:
        scale = max_side / max(w, h)
        img = img.resize((max(1, int(w * scale)), max(1, int(h * scale))), Image.Resampling.LANCZOS)
    return np.array(img.convert("L"), dtype=np.uint8)


def _detect_raster_features(img: Image.Image, known_length_m: float | None = None) -> dict[str, Any]:
    """Extracts contour polygon, grid axes, spans, bays, shape type & candidate openings from a raster drawing or photo."""
    gray = _prepare_grayscale(img)
    h, w = gray.shape

    # Determine whether background is light (paper/daylight photo) or dark (CAD export)
    border = np.concatenate([gray[0, :], gray[-1, :], gray[:, 0], gray[:, -1]])
    border_med = float(np.median(border))
    is_light_bg = border_med > 127.0

    # Combine global adaptive threshold with edge-gradient magnitude (robust for uneven photo lighting/shadows!)
    gray_f = gray.astype(np.float32)
    gx = np.abs(np.diff(gray_f, axis=1, prepend=gray_f[:, :1]))
    gy = np.abs(np.diff(gray_f, axis=0, prepend=gray_f[:1, :]))
    grad = gx + gy
    grad_thr = max(24.0, float(np.percentile(grad, 94)))
    edge_mask = grad > grad_thr

    if is_light_bg:
        thresh = max(35.0, min(215.0, border_med - 35.0))
        ink = (gray < thresh) | edge_mask
    else:
        thresh = min(220.0, max(40.0, border_med + 35.0))
        ink = (gray > thresh) | edge_mask

    # Fallback if photo is very low contrast: use top 8% strongest edges
    ink_ratio = float(np.mean(ink))
    if ink_ratio < 0.002:
        ink = grad > max(10.0, float(np.percentile(grad, 92)))
        ink_ratio = float(np.mean(ink))
    if ink_ratio < 0.002:
        return {
            "shape_type": "unknown",
            "contour_points_norm": [],
            "grid_x_norm": [],
            "grid_y_norm": [],
            "estimated_bays": 6,
            "estimated_spans": 1,
            "suggested_roof": "gable",
            "candidate_openings": [],
            "ink_ratio": round(ink_ratio, 4),
            "warnings": ["Изображение почти пустое или имеет очень низкий контраст линий."],
        }

    # Find overall ink bounding box
    ys, xs = np.where(ink)
    y0, y1 = int(ys.min()), int(ys.max())
    x0, x1 = int(xs.min()), int(xs.max())
    bw = max(1, x1 - x0)
    bh = max(1, y1 - y0)

    roi = ink[y0 : y1 + 1, x0 : x1 + 1]

    # Build simplified contour polygon by sampling top/bottom envelope across horizontal bands
    n_bands = 10
    top_pts: list[list[float]] = []
    bot_pts: list[list[float]] = []
    for i in range(n_bands):
        bx0 = int(i * bw / n_bands)
        bx1 = max(bx0 + 1, int((i + 1) * bw / n_bands))
        col_slice = roi[:, bx0:bx1]
        col_ys = np.where(col_slice)[0]
        if len(col_ys) == 0:
            continue
        cx_norm = round((x0 + (bx0 + bx1) / 2.0) / w, 4)
        top_pts.append([cx_norm, round((y0 + int(col_ys.min())) / h, 4)])
        bot_pts.append([cx_norm, round((y0 + int(col_ys.max())) / h, 4)])

    contour_norm = top_pts + list(reversed(bot_pts))

    # Measure fill ratio of top/bottom envelope vs full bbox to detect L-shape / non-rectangular / sloped roof
    fill_ratios = []
    for i in range(len(top_pts)):
        fill_ratios.append(bot_pts[i][1] - top_pts[i][1])
    avg_fill = float(np.mean(fill_ratios)) if fill_ratios else 1.0
    max_fill = float(np.max(fill_ratios)) if fill_ratios else 1.0
    min_fill = float(np.min(fill_ratios)) if fill_ratios else 1.0

    # Simple shape classification
    is_non_rect = (max_fill - min_fill) > 0.16 and len(fill_ratios) >= 4
    shape_type = "non_rectangular" if is_non_rect else "rectangular"

    # Estimate roof silhouette from top envelope variance (if drawing looks like elevation)
    top_ys = [p[1] for p in top_pts]
    suggested_roof = "gable"
    if len(top_ys) >= 5:
        mid = len(top_ys) // 2
        if top_ys[mid] < top_ys[0] - 0.04 and top_ys[mid] < top_ys[-1] - 0.04:
            suggested_roof = "gable"
        elif abs(top_ys[0] - top_ys[-1]) > 0.06:
            suggested_roof = "mono"
        elif max(top_ys) - min(top_ys) < 0.03:
            suggested_roof = "flat"

    # Detect internal structural grid lines via 1D projections (peaks > 0.42 of max)
    col_proj = roi.mean(axis=0)
    row_proj = roi.mean(axis=1)

    def _find_peaks(arr: np.ndarray, min_gap_px: int, rel_thresh: float = 0.55) -> list[int]:
        if len(arr) < 5:
            return []
        mx = float(arr.max())
        if mx < 0.08:
            return []
        thr = mx * rel_thresh
        peaks: list[int] = []
        last = -min_gap_px
        for idx, val in enumerate(arr):
            if val >= thr and (idx - last) >= min_gap_px:
                peaks.append(idx)
                last = idx
        return peaks

    vx_peaks = _find_peaks(col_proj, max(6, bw // 14))
    hy_peaks = _find_peaks(row_proj, max(6, bh // 10))

    grid_x_norm = [round((x0 + px) / w, 4) for px in vx_peaks[:16]]
    grid_y_norm = [round((y0 + py) / h, 4) for py in hy_peaks[:10]]

    est_bays = max(1, min(20, len(vx_peaks) - 1)) if len(vx_peaks) >= 2 else 6
    est_spans = max(1, min(6, len(hy_peaks) - 1)) if len(hy_peaks) >= 2 else 1

    # Detect candidate openings along bottom edge (gaps in ink line along wall)
    candidate_openings: list[dict[str, Any]] = []
    scale_len = known_length_m if (known_length_m and known_length_m > 0) else 36.0
    scale_wid = round(max(6.0, min(100.0, scale_len * (bh / max(1, bw)))), 1)

    if len(col_proj) > 10:
        band_h = max(3, bh // 18)
        front_edge = roi[-band_h:, :].mean(axis=0)
        gap_thr = float(front_edge.mean()) * 0.45
        in_gap = False
        g_start = 0
        for idx, val in enumerate(front_edge):
            if val < gap_thr and not in_gap:
                in_gap = True
                g_start = idx
            elif (val >= gap_thr or idx == len(front_edge) - 1) and in_gap:
                in_gap = False
                g_w_frac = (idx - g_start) / bw
                if 0.04 <= g_w_frac <= 0.28 and len(candidate_openings) < 6:
                    center_frac = ((g_start + idx) / 2.0) / bw
                    op_w = round(max(1.0, min(6.0, g_w_frac * scale_len)), 1)
                    kind = "gate" if op_w >= 3.0 else "window" if op_w >= 1.6 else "door"
                    candidate_openings.append({
                        "kind": kind,
                        "wall": "front",
                        "offset_m": round(max(1.0, min(scale_wid - 1.0, center_frac * scale_wid)), 1),
                        "width_m": op_w,
                        "height_m": 4.2 if kind == "gate" else 1.5 if kind == "window" else 2.2,
                        "bottom_m": 1.8 if kind == "window" else 0.0,
                        "label": f"Распозн. {'ворота' if kind == 'gate' else 'окно' if kind == 'window' else 'дверь'} #{len(candidate_openings) + 1}",
                    })

    # Compute metric geometry
    length_m = round(max(6.0, min(160.0, scale_len)), 1)
    width_m = round(max(6.0, min(80.0, scale_wid)), 1)

    return {
        "shape_type": shape_type,
        "bbox_norm": [round(x0 / w, 4), round(y0 / h, 4), round(x1 / w, 4), round(y1 / h, 4)],
        "envelope_fill_ratio": round(avg_fill, 3),
        "contour_points_norm": contour_norm,
        "grid_x_norm": grid_x_norm,
        "grid_y_norm": grid_y_norm,
        "estimated_bays": est_bays,
        "estimated_spans": est_spans,
        "suggested_roof": suggested_roof,
        "candidate_openings": candidate_openings,
        "suggested_geometry": {
            "length_m": length_m,
            "width_m": width_m,
            "longitudinal_bay_spacing_m": round(max(3.0, min(12.0, length_m / max(1, est_bays))), 1),
            "transverse_spans": est_spans,
            "roof_type": suggested_roof,
        },
        "ink_ratio": round(ink_ratio, 4),
        "warnings": [
            "Контур, оси, пролёты и проёмы извлечены алгоритмом компьютерного зрения (Pillow + NumPy). Обязательно проверьте и подтвердите их перед применением."
        ] + (
            ["Обнаружен непрямоугольный контур (например, Г/П-образный или с выступами). В 3D будет применена ближайшая габаритная параметрическая оболочка."]
            if is_non_rect
            else []
        ),
    }


def _parse_dxf_basic(text: str) -> tuple[int, list[float], list[float], list[dict[str, Any]]]:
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
            "Распознанные данные являются предварительными и НЕ могут считаться достоверными без подтверждения пользователем."
        ],
        "metadata": {},
        "suggested_geometry": None,
        "detected_dimensions": [],
        "contour_points_norm": [],
        "grid_x_norm": [],
        "grid_y_norm": [],
        "candidate_openings": [],
        "shape_type": "unknown",
    }

    if ext in (".png", ".jpg", ".jpeg", ".webp"):
        try:
            img = Image.open(io.BytesIO(content))
            w, h = img.size
            cv = _detect_raster_features(img, known_length_m)
            result["metadata"] = {
                "pixel_width": w,
                "pixel_height": h,
                "aspect_ratio": round(w / max(1, h), 3),
                "mode": img.mode,
                "ink_ratio": cv.get("ink_ratio", 0.0),
                "estimated_bays": cv.get("estimated_bays"),
                "estimated_spans": cv.get("estimated_spans"),
            }
            result["shape_type"] = cv["shape_type"]
            result["contour_points_norm"] = cv["contour_points_norm"]
            result["grid_x_norm"] = cv["grid_x_norm"]
            result["grid_y_norm"] = cv["grid_y_norm"]
            result["candidate_openings"] = cv["candidate_openings"]
            result["suggested_geometry"] = cv.get("suggested_geometry")
            result["warnings"] = cv["warnings"]
            result["confidence"] = "medium" if cv["contour_points_norm"] else "low"
        except Exception as exc:
            result["warnings"].append(f"Не удалось обработать изображение: {exc}")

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
                result["shape_type"] = "rectangular"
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
                page = doc[0]
                pix = page.get_pixmap(dpi=100)
                img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
                cv = _detect_raster_features(img, known_length_m)
                result["shape_type"] = cv["shape_type"]
                result["contour_points_norm"] = cv["contour_points_norm"]
                result["grid_x_norm"] = cv["grid_x_norm"]
                result["grid_y_norm"] = cv["grid_y_norm"]
                result["candidate_openings"] = cv["candidate_openings"]
                result["suggested_geometry"] = cv.get("suggested_geometry")
                result["warnings"] = cv["warnings"]
                result["confidence"] = "medium" if cv["contour_points_norm"] else "low"
            doc.close()
        except Exception as exc:
            result["warnings"].append(f"Ошибка чтения PDF: {exc}")
    else:
        result["warnings"].append(f"Неподдерживаемый формат файла: {ext}")

    return result
