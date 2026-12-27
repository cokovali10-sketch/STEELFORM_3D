"""STEELFORM 3D FastAPI application entrypoint."""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import init_db
from app.routers import calculate, drawings, exports, platform_v3, procurement, projects


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="STEELFORM 3D Engineering API",
    version="3.0.0",
    description="Parametric engineering, BIM, manufacturing & commercial platform API.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(calculate.router)
app.include_router(projects.router)
app.include_router(exports.router)
app.include_router(drawings.router)
app.include_router(procurement.router)
app.include_router(platform_v3.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "STEELFORM 3D API", "version": "3.0.0"}
