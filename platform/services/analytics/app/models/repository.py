import os
from pathlib import Path
from bson import ObjectId
from pymongo import MongoClient

def read_mongo_uri():
    secret_file=os.environ.get('MONGODB_URI_FILE')
    uri=Path(secret_file).read_text(encoding='utf-8').strip() if secret_file else os.environ.get('MONGODB_URI')
    if not uri:
        raise RuntimeError('MongoDB URI is missing; mount the mongodb_uri Swarm secret')
    return uri

client = MongoClient(read_mongo_uri(), serverSelectionTimeoutMS=3000)
users_db = client[os.environ.get('MONGO_USERS_DB', 'Users')]
sensors_db = client[os.environ.get('MONGO_SENSORS_DB', 'Sensors')]
communities_db = client[os.environ.get('MONGO_COMMUNITIES_DB', 'Communities')]
def serialize(doc):
    doc['id'] = str(doc.pop('_id'))
    return doc
def dashboard_counts():
    sensors=sensors_db['sensors']
    return {'users':users_db['users'].count_documents({}),'sensors':sensors.count_documents({}),'communities':communities_db['communities'].count_documents({}),'activeSensors':sensors.count_documents({'status':'active'})}
def list_notes():
    return [serialize(doc) for doc in communities_db['analytics_notes'].find().limit(500)]
def create_note(data):
    result=communities_db['analytics_notes'].insert_one(data)
    return get_note(str(result.inserted_id))
def get_note(identifier):
    if not ObjectId.is_valid(identifier): return None
    doc=communities_db['analytics_notes'].find_one({'_id':ObjectId(identifier)})
    return serialize(doc) if doc else None
def update_note(identifier,data):
    if not ObjectId.is_valid(identifier): return None
    communities_db['analytics_notes'].update_one({'_id':ObjectId(identifier)},{'$set':data})
    return get_note(identifier)
def delete_note(identifier):
    if not ObjectId.is_valid(identifier): return False
    return communities_db['analytics_notes'].delete_one({'_id':ObjectId(identifier)}).deleted_count>0
