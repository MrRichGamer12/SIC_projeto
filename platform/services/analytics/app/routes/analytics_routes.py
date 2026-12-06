from fastapi import APIRouter, Response, Depends
from app.middleware import require_auth
from app.controllers.analytics_controller import get_dashboard, list_records, create_record, get_record, update_record, delete_record
router=APIRouter(prefix='/analytics',tags=['analytics'])
@router.get('/dashboard',summary='Get platform dashboard counts')
def dashboard(): return get_dashboard()
@router.post('/notes',status_code=201,summary='Create an analyst note')
def create(payload: dict,_claims: dict=Depends(require_auth)): return {'data':create_record(payload)}
@router.get('/notes',summary='List analyst notes')
def records(): return {'data':list_records()}
@router.get('/notes/{record_id}',summary='Get one analyst note')
def record(record_id: str): return {'data':get_record(record_id)}
@router.patch('/notes/{record_id}',summary='Update an analyst note')
def update(record_id: str,payload: dict,_claims: dict=Depends(require_auth)): return {'data':update_record(record_id,payload)}
@router.delete('/notes/{record_id}',status_code=204,summary='Delete an analyst note')
def delete_route(record_id: str,_claims: dict=Depends(require_auth)):
    delete_record(record_id)
    return Response(status_code=204)
