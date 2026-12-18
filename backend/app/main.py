"""
FinWise AI — FastAPI Application Entry Point
Team Synapse | KIET University
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database.database import init_db
from app.routers import auth, baseline, decisions

from contextlib import asynccontextmanager


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="FinWise AI API",
    description="AI-Powered Financial Decision & Health Companion — KIET University, Team Synapse",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS — allow React dev server and production build
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/", tags=["health"])
def health():
    return {"status": "ok", "app": "FinWise AI", "version": "1.0.0"}


@app.get("/health", tags=["health"])
def health_check():
    return {"status": "ok"}


# Register routers
app.include_router(auth.router)
app.include_router(baseline.router)
app.include_router(decisions.router)
