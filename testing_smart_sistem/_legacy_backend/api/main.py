from fastapi import FastAPI
from backend.api.routes import analyze, upload

app = FastAPI(
    title="Smart System Capstone",
    version="0.1"
)

app.include_router(analyze.router, prefix="/analyze", tags=["Analyze"])
app.include_router(upload.router, prefix="/upload", tags=["Upload"])

@app.get("/")
def root():
    return {"status": "ok", "message": "Backend running"}
