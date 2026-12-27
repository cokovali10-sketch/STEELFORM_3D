# Contributing to STEELFORM 3D

Спасибо за интерес к проекту!

## Рабочий процесс
1. Создайте fork или отдельную ветку от `main`.
2. Соблюдайте единое разделение: авторитетные вычисления находятся в `backend/app/core/`, а 3D-визуализация и UI — в `frontend/src/`.
3. Для любых изменений расчётных формул обязательно добавляйте независимые контрольные тесты в `backend/tests/`.
4. Никогда не выдавайте предварительные расчёты за нормативную проверку несущей способности.

## Локальная проверка перед Pull Request
```powershell
# Backend
cd backend
python -m ruff check app tests
python -m pytest -v

# Frontend
cd ../frontend
npm.cmd run typecheck
npm.cmd run build
```

## Соглашение по коммитам
Используйте Conventional Commits: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `ci:`.
