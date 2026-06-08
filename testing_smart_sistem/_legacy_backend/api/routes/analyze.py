from fastapi import APIRouter

router = APIRouter()

@router.get("/")
def analyze_test():
    return {"message": "Analyze route ready"}
