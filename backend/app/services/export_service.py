"""Export service: generates valid PDF, XLSX, CSV, JSON, and DXF deliverables.

Uses reportlab/openpyxl/ezdxf when available; falls back seamlessly to:
- PyMuPDF (fitz) for styled PDF commercial proposals with embedded 3D screenshot
- Spec-compliant Office Open XML (.xlsx) via stdlib zipfile + XML
- Standard ASCII DXF R2000 writer for CAD plans
"""
import base64
import csv
import io
import json
import os
import zipfile
from datetime import UTC, datetime
from xml.sax.saxutils import escape as xml_escape

from app.schemas.building import BuildingCalculationResult, BuildingConfiguration


def export_json(config: BuildingConfiguration, result: BuildingCalculationResult) -> bytes:
    payload = {
        "generated_at": datetime.now(UTC).isoformat(),
        "platform": "STEELFORM 3D",
        "configuration": config.model_dump(),
        "calculation": result.model_dump(),
    }
    return json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")


def export_csv(result: BuildingCalculationResult) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf, delimiter=";")
    writer.writerow([
        "Раздел", "Наименование", "Тип", "Характеристики",
        "Кол-во", "Ед.", "Длина, м", "Площадь, м2", "Масса, кг", "Цена", "Сумма",
    ])
    sections = [
        ("Металлоконструкции", result.specification.steel),
        ("Стеновые панели", result.specification.wall_panels),
        ("Кровельные панели", result.specification.roof_panels),
        ("Доборные элементы", result.specification.flashing),
        ("Крепёж и уплотнители", result.specification.fasteners),
        ("Дополнительные элементы", result.specification.extras),
    ]
    for section_name, rows in sections:
        for r in rows:
            writer.writerow([
                section_name, r.name, r.item_type, r.specification,
                r.quantity, r.unit,
                r.length_m if r.length_m is not None else "",
                r.area_m2 if r.area_m2 is not None else "",
                r.mass_kg if r.mass_kg is not None else "",
                r.unit_price, r.total_price,
            ])
    return buf.getvalue().encode("utf-8-sig")


def _col_letter(idx: int) -> str:
    """1-indexed column number to Excel column letters (A, B, ..., Z, AA)."""
    out = ""
    while idx > 0:
        idx, rem = divmod(idx - 1, 26)
        out = chr(65 + rem) + out
    return out


def _sheet_xml(rows: list[list[object]]) -> bytes:
    parts = [
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>',
    ]
    for r_idx, row in enumerate(rows, start=1):
        parts.append(f'<row r="{r_idx}">')
        for c_idx, val in enumerate(row, start=1):
            ref = f"{_col_letter(c_idx)}{r_idx}"
            if isinstance(val, (int, float)) and not isinstance(val, bool):
                parts.append(f'<c r="{ref}"><v>{val}</v></c>')
            else:
                text = xml_escape("" if val is None else str(val))
                parts.append(f'<c r="{ref}" t="inlineStr"><is><t>{text}</t></is></c>')
        parts.append("</row>")
    parts.append("</sheetData></worksheet>")
    return "".join(parts).encode("utf-8")


def _export_xlsx_stdlib(config: BuildingConfiguration, result: BuildingCalculationResult) -> bytes:
    """Produces a genuine multi-sheet .xlsx workbook using stdlib zipfile + OpenXML."""
    sheets: list[tuple[str, list[list[object]]]] = []
    g = config.geometry
    sheets.append(("Сводка", [
        ["STEELFORM 3D — Предварительное коммерческое предложение"],
        ["Проект", config.project_name],
        ["Дата", datetime.now().strftime("%Y-%m-%d %H:%M")],
        ["Валюта", result.cost.currency],
        [],
        ["Параметр", "Значение"],
        ["Длина (Z), м", g.length_m],
        ["Ширина (X), м", g.width_m],
        ["Высота карниза, м", g.eave_height_m],
        ["Эффективная высота конька, м", result.roof.effective_ridge_height_m],
        ["Тип крыши", config.roof.roof_type],
        ["Поперечные пролёты", g.transverse_spans],
        ["Фактический шаг рам, м", result.layout.actual_bay_spacing_m],
        ["Площадь пятна, м2", result.summary.footprint_area_m2],
        ["Площадь стен (брутто), м2", result.summary.gross_wall_area_m2],
        ["Площадь стен (нетто), м2", result.summary.net_wall_area_m2],
        ["Площадь кровли (со свесами), м2", result.summary.roof_area_with_overhang_m2],
        ["Объём здания, м3", result.summary.building_volume_m3],
        ["Масса металлокаркаса, т", result.steel.total_steel_mass_tons],
        ["Итого материалы (v2 Decimal)", result.cost_estimate_v2.get("materials_total", result.cost.materials_total)],
        ["Итого работы (v2 Decimal)", result.cost_estimate_v2.get("works_total", result.cost.works_total)],
        ["Резерв (5%)", result.cost_estimate_v2.get("contingency_amount", 0.0)],
        ["Маржа подрядчика", result.cost_estimate_v2.get("margin_amount", 0.0)],
        ["НДС", result.cost_estimate_v2.get("vat_amount", 0.0)],
        ["ИТОГО с НДС (v2 Decimal)", result.cost_estimate_v2.get("grand_total", result.cost.grand_total)],
        ["Источник цен", "Демонстрационные" if result.cost_estimate_v2.get("is_demo_prices", True) else "Пользовательский прайс-лист"],
        ["ИТОГО базовое (v1 без НДС/маржи)", result.cost.grand_total],
        [],
        ["Примечание", result.disclaimer.note],
    ]))

    header = ["Наименование", "Тип", "Характеристики", "Кол-во", "Ед.", "Длина, м", "Площадь, м2", "Масса, кг", "Цена", "Сумма"]
    spec_tabs = [
        ("Металлокаркас", result.specification.steel),
        ("Стеновые панели", result.specification.wall_panels),
        ("Кровля", result.specification.roof_panels),
        ("Доборные эл.", result.specification.flashing),
        ("Крепёж", result.specification.fasteners),
        ("Доп. элементы", result.specification.extras),
    ]
    for title, items in spec_tabs:
        rows: list[list[object]] = [header]
        for r in items:
            rows.append([
                r.name, r.item_type, r.specification, r.quantity, r.unit,
                r.length_m if r.length_m is not None else "",
                r.area_m2 if r.area_m2 is not None else "",
                r.mass_kg if r.mass_kg is not None else "",
                r.unit_price, r.total_price,
            ])
        sheets.append((title, rows))

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        overrides = "".join(
            f'<Override PartName="/xl/worksheets/sheet{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            for i in range(1, len(sheets) + 1)
        )
        zf.writestr("[Content_Types].xml", (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            f'{overrides}</Types>'
        ))
        zf.writestr("_rels/.rels", (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
            '</Relationships>'
        ))
        sheet_tags = "".join(
            f'<sheet name="{xml_escape(name)}" sheetId="{i}" r:id="rId{i}"/>'
            for i, (name, _) in enumerate(sheets, start=1)
        )
        zf.writestr("xl/workbook.xml", (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            f'<sheets>{sheet_tags}</sheets></workbook>'
        ))
        rels = "".join(
            f'<Relationship Id="rId{i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet{i}.xml"/>'
            for i in range(1, len(sheets) + 1)
        )
        zf.writestr("xl/_rels/workbook.xml.rels", (
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            f'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">{rels}</Relationships>'
        ))
        for i, (_, rows) in enumerate(sheets, start=1):
            zf.writestr(f"xl/worksheets/sheet{i}.xml", _sheet_xml(rows))
    return buf.getvalue()


def export_xlsx(config: BuildingConfiguration, result: BuildingCalculationResult) -> bytes:
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Alignment, Font, PatternFill
        wb = Workbook()
        header_fill = PatternFill(start_color="1E2430", end_color="1E2430", fill_type="solid")
        header_font = Font(color="FFFFFF", bold=True, size=10)
        ws = wb.active
        ws.title = "Сводка"
        ws.append(["STEELFORM 3D — Предварительное коммерческое предложение"])
        ws.append(["Проект", config.project_name])
        ws.append(["Дата", datetime.now().strftime("%Y-%m-%d %H:%M")])
        ws.append(["Валюта", result.cost.currency])
        ws.append([])
        ws.append(["Параметр", "Значение"])
        for c in (ws["A6"], ws["B6"]):
            c.fill = header_fill
            c.font = header_font
        for k, v in [
            ("Длина (Z), м", config.geometry.length_m),
            ("Ширина (X), м", config.geometry.width_m),
            ("Высота карниза, м", config.geometry.eave_height_m),
            ("Высота конька, м", result.roof.effective_ridge_height_m),
            ("Площадь пятна, м²", result.summary.footprint_area_m2),
            ("Площадь стен (нетто), м²", result.summary.net_wall_area_m2),
            ("Площадь кровли (со свесами), м²", result.summary.roof_area_with_overhang_m2),
            ("Масса металлокаркаса, т", result.steel.total_steel_mass_tons),
            ("ИТОГО ориентировочно", result.cost.grand_total),
        ]:
            ws.append([k, v])
        cols = ["Наименование", "Тип", "Характеристики", "Кол-во", "Ед.", "Длина, м", "Площадь, м²", "Масса, кг", "Цена", "Сумма"]
        for title, items in [
            ("Металлокаркас", result.specification.steel),
            ("Стеновые панели", result.specification.wall_panels),
            ("Кровельные панели", result.specification.roof_panels),
            ("Доборные эл.", result.specification.flashing),
            ("Крепёж", result.specification.fasteners),
            ("Доп. элементы", result.specification.extras),
        ]:
            sheet = wb.create_sheet(title=title)
            sheet.append(cols)
            for idx in range(1, len(cols) + 1):
                cell = sheet.cell(row=1, column=idx)
                cell.fill = header_fill
                cell.font = header_font
                cell.alignment = Alignment(horizontal="center")
            for r in items:
                sheet.append([
                    r.name, r.item_type, r.specification, r.quantity, r.unit,
                    r.length_m or "", r.area_m2 or "", r.mass_kg or "", r.unit_price, r.total_price,
                ])
        out = io.BytesIO()
        wb.save(out)
        return out.getvalue()
    except ImportError:
        return _export_xlsx_stdlib(config, result)


def _export_pdf_pymupdf(
    config: BuildingConfiguration,
    result: BuildingCalculationResult,
    snapshot_base64: str | None = None,
    company_name: str = "",
    client_name: str = "",
    contact_info: str = "",
    valid_days: int = 14,
) -> bytes:
    """Generates a styled A4 PDF commercial proposal with PyMuPDF (supports Cyrillic via system font)."""
    import pymupdf as fitz

    doc = fitz.open()
    page = doc.new_page(width=595, height=842)  # A4 portrait in points

    font_path = None
    for cand in (r"C:\Windows\Fonts\arial.ttf", r"C:\Windows\Fonts\segoeui.ttf", r"C:\Windows\Fonts\calibri.ttf"):
        if os.path.exists(cand):
            font_path = cand
            break
    font_name = "sf_sans" if font_path else "helv"
    if font_path:
        page.insert_font(fontname=font_name, fontfile=font_path)

    def text(x: float, y: float, s: str, size: float = 9, color=(0.12, 0.14, 0.18)):
        page.insert_text((x, y), s, fontsize=size, fontname=font_name, color=color)

    # Header bar
    page.draw_rect(fitz.Rect(0, 0, 595, 72), color=None, fill=(0.067, 0.078, 0.102))
    page.draw_rect(fitz.Rect(0, 69, 595, 72), color=None, fill=(0.976, 0.451, 0.086))
    text(36, 34, company_name.strip() or "STEELFORM 3D", size=18, color=(1, 1, 1))
    subtitle = contact_info.strip() or "Коммерческое предложение — предварительный расчёт"
    text(36, 54, subtitle[:68], size=9.2, color=(0.78, 0.80, 0.84))
    text(430, 34, datetime.now().strftime("%d.%m.%Y %H:%M"), size=9, color=(0.78, 0.80, 0.84))
    text(430, 54, f"Валюта: {result.cost.currency} | Срок: {valid_days} дн.", size=8.5, color=(0.976, 0.451, 0.086))

    y = 96
    client_suffix = f"  |  Заказчик: {client_name.strip()}" if client_name.strip() else ""
    text(36, y, f"Проект: {config.project_name}{client_suffix}"[:78], size=12, color=(0.08, 0.10, 0.14))
    y += 18

    # Optional 3D snapshot image
    if snapshot_base64:
        try:
            raw = snapshot_base64.split(",", 1)[-1]
            img_bytes = base64.b64decode(raw)
            img_rect = fitz.Rect(36, y, 559, y + 210)
            page.draw_rect(img_rect, color=(0.82, 0.84, 0.88), width=0.8)
            page.insert_image(img_rect, stream=img_bytes, keep_proportion=True)
            y += 226
        except Exception:
            pass

    # Key parameters grid
    text(36, y, "ОСНОВНЫЕ ПАРАМЕТРЫ ЗДАНИЯ", size=9.5, color=(0.918, 0.345, 0.047))
    y += 10
    g = config.geometry
    param_pairs = [
        ("Габариты (Д×Ш)", f"{g.length_m:.1f} × {g.width_m:.1f} м", "Площадь застройки", f"{result.summary.footprint_area_m2:.1f} м²"),
        ("Карниз / Конёк", f"{g.eave_height_m:.1f} / {result.roof.effective_ridge_height_m:.2f} м", "Объём здания", f"{result.summary.building_volume_m3:,.0f} м³"),
        ("Пролёты / Шаг рам", f"{g.transverse_spans} / {result.layout.actual_bay_spacing_m:.2f} м", "Стены (нетто)", f"{result.summary.net_wall_area_m2:.1f} м²"),
        ("Тип крыши / Уклон", f"{config.roof.roof_type} ({result.roof.slope_angle_deg:.1f}°)", "Кровля (со свесами)", f"{result.summary.roof_area_with_overhang_m2:.1f} м²"),
        ("Поперечных рам / колонн", f"{result.layout.frame_count} / {result.layout.total_column_count} шт", "Масса металла", f"{result.steel.total_steel_mass_tons:.2f} т"),
    ]
    for i, (k1, v1, k2, v2) in enumerate(param_pairs):
        row_rect = fitz.Rect(36, y, 559, y + 19)
        fill = (0.96, 0.97, 0.98) if i % 2 == 0 else (1, 1, 1)
        page.draw_rect(row_rect, color=(0.86, 0.88, 0.91), fill=fill, width=0.4)
        text(44, y + 13, k1, size=8.5, color=(0.35, 0.39, 0.45))
        text(170, y + 13, v1, size=8.5, color=(0.08, 0.10, 0.14))
        text(305, y + 13, k2, size=8.5, color=(0.35, 0.39, 0.45))
        text(440, y + 13, v2, size=8.5, color=(0.08, 0.10, 0.14))
        y += 19

    y += 18
    text(36, y, "ПРЕДВАРИТЕЛЬНАЯ СТОИМОСТЬ", size=9.5, color=(0.918, 0.345, 0.047))
    y += 10
    hdr_rect = fitz.Rect(36, y, 559, y + 20)
    page.draw_rect(hdr_rect, color=None, fill=(0.118, 0.141, 0.188))
    text(44, y + 13, "Статья", size=8.5, color=(1, 1, 1))
    text(305, y + 13, "Кол-во", size=8.5, color=(1, 1, 1))
    text(370, y + 13, "Ед.", size=8.5, color=(1, 1, 1))
    text(412, y + 13, "Цена", size=8.5, color=(1, 1, 1))
    text(485, y + 13, "Сумма", size=8.5, color=(1, 1, 1))
    y += 20

    for i, item in enumerate(result.cost.items[:14]):
        row_rect = fitz.Rect(36, y, 559, y + 17)
        fill = (0.97, 0.98, 0.99) if i % 2 == 0 else (1, 1, 1)
        page.draw_rect(row_rect, color=(0.88, 0.90, 0.92), fill=fill, width=0.35)
        text(44, y + 12, item.label[:46], size=7.8, color=(0.12, 0.14, 0.18))
        text(305, y + 12, f"{item.quantity:,.2f}", size=7.8)
        text(370, y + 12, item.unit, size=7.8)
        text(412, y + 12, f"{item.unit_price:,.0f}", size=7.8)
        text(485, y + 12, f"{item.total:,.0f}", size=7.8)
        y += 17

    tot_rect = fitz.Rect(36, y, 559, y + 22)
    page.draw_rect(tot_rect, color=(0.976, 0.451, 0.086), fill=(1, 0.969, 0.929), width=0.8)
    est_grand = result.cost_estimate_v2.get("grand_total", result.cost.grand_total)
    text(44, y + 14, "ИТОГО С НДС (v2 Decimal)", size=9.2, color=(0.60, 0.20, 0.07))
    text(465, y + 14, f"{est_grand:,.0f} {result.cost.currency}", size=9.2, color=(0.60, 0.20, 0.07))
    y += 28
    text(44, y + 4, f"База (без резерва/маржи/НДС): {result.cost.grand_total:,.0f} {result.cost.currency}", size=7.5, color=(0.35, 0.39, 0.45))
    y += 14

    # Disclaimer block
    disc_rect = fitz.Rect(36, y, 559, min(806, y + 66))
    page.draw_rect(disc_rect, color=(0.86, 0.88, 0.91), fill=(0.97, 0.97, 0.98), width=0.5)
    text(44, y + 15, "ВАЖНОЕ ПРИМЕЧАНИЕ О ТОЧНОСТИ РАСЧЁТА", size=8, color=(0.918, 0.345, 0.047))
    demo_txt = "Цены являются условными (демонстрационными). " if result.cost.is_demo_prices else ""
    page.insert_textbox(
        fitz.Rect(44, y + 20, 550, min(802, y + 62)),
        demo_txt + result.disclaimer.note,
        fontsize=7.3,
        fontname=font_name,
        color=(0.30, 0.34, 0.40),
    )

    data = doc.tobytes()
    doc.close()
    return data


def export_pdf(
    config: BuildingConfiguration,
    result: BuildingCalculationResult,
    snapshot_base64: str | None = None,
    company_name: str = "",
    client_name: str = "",
    contact_info: str = "",
    valid_days: int = 14,
) -> bytes:
    return _export_pdf_pymupdf(
        config,
        result,
        snapshot_base64,
        company_name=company_name,
        client_name=client_name,
        contact_info=contact_info,
        valid_days=valid_days,
    )


def export_dxf(config: BuildingConfiguration, result: BuildingCalculationResult) -> bytes:
    """Exports a clean standard ASCII DXF R2000 schematic plan (perimeter, frame axes, columns)."""
    g = config.geometry
    half_w = g.width_m / 2.0
    half_l = g.length_m / 2.0

    entities: list[str] = []

    def add_line(layer: str, x1: float, y1: float, x2: float, y2: float) -> None:
        entities.extend([
            "0", "LINE", "8", layer,
            "10", f"{x1:.3f}", "20", f"{y1:.3f}", "30", "0.0",
            "11", f"{x2:.3f}", "21", f"{y2:.3f}", "31", "0.0",
        ])

    # Perimeter
    add_line("PERIMETER", -half_w, -half_l, half_w, -half_l)
    add_line("PERIMETER", half_w, -half_l, half_w, half_l)
    add_line("PERIMETER", half_w, half_l, -half_w, half_l)
    add_line("PERIMETER", -half_w, half_l, -half_w, -half_l)

    # Transverse frame axes & column squares
    for z in result.layout.frame_z_positions:
        add_line("FRAMES", -half_w, z, half_w, z)
        for x in result.layout.column_x_positions:
            s = 0.18
            add_line("COLUMNS", x - s, z - s, x + s, z - s)
            add_line("COLUMNS", x + s, z - s, x + s, z + s)
            add_line("COLUMNS", x + s, z + s, x - s, z + s)
            add_line("COLUMNS", x - s, z + s, x - s, z - s)

    dxf_lines = [
        "0", "SECTION", "2", "HEADER", "9", "$ACADVER", "1", "AC1015", "0", "ENDSEC",
        "0", "SECTION", "2", "ENTITIES",
        *entities,
        "0", "ENDSEC", "0", "EOF",
    ]
    return ("\n".join(dxf_lines) + "\n").encode("utf-8")
