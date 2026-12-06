from fastapi import HTTPException
from app.services.analytics_service import dashboard, list_notes, create_note, get_note, update_note, delete_note

def get_dashboard(): return dashboard()
def list_records(): return list_notes()
def _validated_note(data: dict, partial=False):
    if not isinstance(data,dict): raise HTTPException(status_code=400,detail='JSON object required')
    allowed={'title','text'}
    if set(data)-allowed: raise HTTPException(status_code=400,detail='Only title and text are accepted')
    if not partial and not {'title','text'}.issubset(data): raise HTTPException(status_code=400,detail='title and text are required')
    for key,value in data.items():
        if not isinstance(value,str) or not value.strip(): raise HTTPException(status_code=400,detail=f'{key} must be a non-empty string')
    return {key:value.strip() for key,value in data.items()}
def create_record(data: dict): return create_note(_validated_note(data))
def get_record(identifier: str):
    item=get_note(identifier)
    if not item: raise HTTPException(status_code=404,detail='Analytics note not found')
    return item
def update_record(identifier: str,data: dict):
    patch=_validated_note(data,partial=True)
    if not patch: raise HTTPException(status_code=400,detail='At least one editable field is required')
    item=update_note(identifier,patch)
    if not item: raise HTTPException(status_code=404,detail='Analytics note not found')
    return item
def delete_record(identifier: str):
    if not delete_note(identifier): raise HTTPException(status_code=404,detail='Analytics note not found')
