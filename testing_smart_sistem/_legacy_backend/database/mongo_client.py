from pymongo import MongoClient

def get_mongo():
    client = MongoClient("mongodb://localhost:27017")
    return client["smart_system"]
