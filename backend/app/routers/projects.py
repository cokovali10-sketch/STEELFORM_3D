"""Project CRUD, duplication and version history endpoints."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.building import ProjectCreateRequest, ProjectUpdateRequest
from app.services import storage

router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.get("")
def list_projects_endpoint(db: Session = Depends(get_db)):
    return {"projects": storage.list_projects(db)}


@router.post("")
def create_project_endpoint(req: ProjectCreateRequest, db: Session = Depends(get_db)):
    return storage.create_project(db, req.name, req.description, req.config)


@router.get("/{project_id}")
def get_project_endpoint(project_id: str, db: Session = Depends(get_db)):
    proj = storage.get_project(db, project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="Проект не найден")
    return proj


@router.put("/{project_id}")
def update_project_endpoint(project_id: str, req: ProjectUpdateRequest, db: Session = Depends(get_db)):
    proj = storage.update_project(db, project_id, req.name, req.description, req.note, req.config)
    if not proj:
        raise HTTPException(status_code=404, detail="Проект не найден")
    return proj


@router.post("/{project_id}/duplicate")
def duplicate_project_endpoint(project_id: str, db: Session = Depends(get_db)):
    proj = storage.duplicate_project(db, project_id)
    if not proj:
        raise HTTPException(status_code=404, detail="Проект не найден")
    return proj


@router.delete("/{project_id}")
def delete_project_endpoint(project_id: str, db: Session = Depends(get_db)):
    ok = storage.delete_project(db, project_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Проект не найден")
    return {"deleted": True, "id": project_id}


@router.get("/{project_id}/versions")
def list_versions_endpoint(project_id: str, db: Session = Depends(get_db)):
    return {"versions": storage.list_versions(db, project_id)}
