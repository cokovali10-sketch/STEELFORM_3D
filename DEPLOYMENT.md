# Deployment Guide — STEELFORM 3D v1.0.0

## Системные требования
- **Node.js** 20+ (проверено на `v24.20.0`)
- **Python** 3.11+ (проверено на `3.12.4`)
- Современный браузер с поддержкой **WebGL 2.0**

## Локальное развёртывание (Windows PowerShell)

### 1. Backend (FastAPI)
```powershell
cd backend
copy .env.example .env
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
Проверка: `http://127.0.0.1:8000/api/health`

### 2. Frontend (Next.js Production)
```powershell
cd frontend
copy .env.example .env.local
npm.cmd ci
npm.cmd run build
npm.cmd run start -- -H 127.0.0.1 -p 3000
```
Открыть: `http://127.0.0.1:3000`

## Переход на PostgreSQL
В `backend/.env` задайте:
```env
STEELFORM_DATABASE_URL=postgresql+psycopg2://user:password@localhost:5432/steelform
```

## Переменные окружения
- `STEELFORM_DATABASE_URL` — строка подключения SQLAlchemy (по умолчанию `sqlite:///./steelform.db`).
- `NEXT_PUBLIC_API_URL` — URL backend API для frontend (по умолчанию `http://127.0.0.1:8000`).
