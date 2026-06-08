from fastapi import APIRouter

router = APIRouter()

@router.post("/")
def upload_test():
    return {"message": "Upload route ready"}
