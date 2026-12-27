"""ProjectStorage service: CRUD, duplication, versioning, and history."""
import json
import uuid

from sqlalchemy.orm import Session

from app.core.engine import calculate_building
from app.models.project import ProjectModel, ProjectVersionModel
from app.schemas.building import BuildingConfiguration


def _to_response(model: ProjectModel) -> dict:
    return {
        "id": model.id,
        "name": model.name,
        "description": model.description,
        "version": model.version,
        "config": json.loads(model.config_json),
        "summary": json.loads(model.summary_json or "{}"),
        "created_at": model.created_at.isoformat(),
        "updated_at": model.updated_at.isoformat(),
    }


def list_projects(db: Session) -> list[dict]:
    rows = db.query(ProjectModel).order_by(ProjectModel.updated_at.desc()).all()
    return [_to_response(r) for r in rows]


def get_project(db: Session, project_id: str) -> dict | None:
    row = db.query(ProjectModel).filter(ProjectModel.id == project_id).first()
    return _to_response(row) if row else None


def create_project(db: Session, name: str, description: str, config: BuildingConfiguration) -> dict:
    calc = calculate_building(config)
    pid = f"prj-{uuid.uuid4().hex[:10]}"
    cfg_json = config.model_dump_json()
    sum_json = calc.summary.model_dump_json()

    model = ProjectModel(
        id=pid,
        name=name,
        description=description,
        config_json=cfg_json,
        summary_json=sum_json,
        version=1,
    )
    version = ProjectVersionModel(
        project_id=pid,
        version_number=1,
        note="Первоначальное сохранение",
        config_json=cfg_json,
        summary_json=sum_json,
    )
    db.add(model)
    db.add(version)
    db.commit()
    db.refresh(model)
    return _to_response(model)


def update_project(
    db: Session,
    project_id: str,
    name: str | None = None,
    description: str | None = None,
    note: str = "Обновление конфигурации",
    config: BuildingConfiguration | None = None,
) -> dict | None:
    model = db.query(ProjectModel).filter(ProjectModel.id == project_id).first()
    if not model:
        return None
    if name is not None:
        model.name = name
    if description is not None:
        model.description = description
    if config is not None:
        calc = calculate_building(config)
        model.config_json = config.model_dump_json()
        model.summary_json = calc.summary.model_dump_json()
        model.version += 1
        db.add(ProjectVersionModel(
            project_id=model.id,
            version_number=model.version,
            note=note,
            config_json=model.config_json,
            summary_json=model.summary_json,
        ))
    db.commit()
    db.refresh(model)
    return _to_response(model)


def duplicate_project(db: Session, project_id: str) -> dict | None:
    model = db.query(ProjectModel).filter(ProjectModel.id == project_id).first()
    if not model:
        return None
    cfg = BuildingConfiguration.model_validate_json(model.config_json)
    cfg.project_name = f"{model.name} (копия)"
    return create_project(db, cfg.project_name, model.description, cfg)


def delete_project(db: Session, project_id: str) -> bool:
    model = db.query(ProjectModel).filter(ProjectModel.id == project_id).first()
    if not model:
        return False
    db.delete(model)
    db.commit()
    return True


def list_versions(db: Session, project_id: str) -> list[dict]:
    rows = (
        db.query(ProjectVersionModel)
        .filter(ProjectVersionModel.project_id == project_id)
        .order_by(ProjectVersionModel.version_number.desc())
        .all()
    )
    return [
        {
            "version_number": r.version_number,
            "note": r.note,
            "created_at": r.created_at.isoformat(),
            "summary": json.loads(r.summary_json or "{}"),
            "config": json.loads(r.config_json),
        }
        for r in rows
    ]
