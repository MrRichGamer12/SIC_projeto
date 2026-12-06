import os
from bson import ObjectId
from pymongo import MongoClient

client = MongoClient(os.environ['MONGODB_URI'], serverSelectionTimeoutMS=3000)
db = client[os.environ.get('MONGO_DB', 'sic_platform')]
def serialize(doc):
    doc['id'] = str(doc.pop('_id'))
    return doc
def dashboard_counts():
    sensors=db['sensors']
    return {'users':db['users'].count_documents({}),'sensors':sensors.count_documents({}),'communities':db['communities'].count_documents({}),'activeSensors':sensors.count_documents({'status':'active'})}
def list_notes():
    return [serialize(doc) for doc in db['analytics_notes'].find().limit(500)]
def create_note(data):
    result=db['analytics_notes'].insert_one(data)
    return get_note(str(result.inserted_id))
def get_note(identifier):
    if not ObjectId.is_valid(identifier): return None
    doc=db['analytics_notes'].find_one({'_id':ObjectId(identifier)})
    return serialize(doc) if doc else None
def update_note(identifier,data):
    if not ObjectId.is_valid(identifier): return None
    db['analytics_notes'].update_one({'_id':ObjectId(identifier)},{'$set':data})
    return get_note(identifier)
def delete_note(identifier):
    if not ObjectId.is_valid(identifier): return False
    return db['analytics_notes'].delete_one({'_id':ObjectId(identifier)}).deleted_count>0
