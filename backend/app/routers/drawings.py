"""Drawing upload and preliminary geometry analysis endpoint."""

import os

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.services.drawing_import import analyze_drawing

router = APIRouter(prefix="/api/drawings", tags=["drawings"])

MAX_UPLOAD_BYTES = 15 * 1024 * 1024  # 15 MB
ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".pdf", ".svg", ".dxf"}


@router.post("/analyze")
async def analyze_drawing_endpoint(
    file: UploadFile = File(...),
    known_length_m: float | None = Form(default=None),
):
    safe_name = os.path.basename(file.filename or "drawing")
    ext = os.path.splitext(safe_name.lower())[1]
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Неподдерживаемый формат файла '{ext}'. Разрешены: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
        )
    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Размер файла превышает допустимый лимит 15 МБ.")
    if known_length_m is not None and (known_length_m < 1.0 or known_length_m > 300.0):
        raise HTTPException(status_code=400, detail="Калибровочная длина должна быть в диапазоне 1–300 м.")
    return analyze_drawing(safe_name, content, known_length_m)
