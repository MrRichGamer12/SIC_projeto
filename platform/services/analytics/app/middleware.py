import logging
import os
import time
from pathlib import Path
import jwt
from fastapi import Header, HTTPException, Request
from pymongo.errors import PyMongoError
from app.models.repository import client

logger = logging.getLogger('analytics.http')
def jwt_secret():
    secret_file=os.getenv('JWT_SECRET_FILE')
    secret=Path(secret_file).read_text(encoding='utf-8').strip() if secret_file else os.getenv('JWT_SECRET')
    if not secret: raise RuntimeError('JWT secret is not configured')
    return secret
async def log_request(request: Request, call_next):
    started=time.perf_counter()
    try:
        response=await call_next(request)
    except Exception:
        logger.exception('http_request_failed method=%s path=%s',request.method,request.url.path)
        raise
    logger.info('http_request method=%s path=%s status=%s duration_ms=%.2f',request.method,request.url.path,response.status_code,(time.perf_counter()-started)*1000)
    return response

def require_auth(authorization: str | None = Header(default=None)):
    if not authorization or not authorization.lower().startswith('bearer '):
        raise HTTPException(status_code=401, detail='Bearer token required')
    try:
        return jwt.decode(authorization[7:], jwt_secret(), algorithms=['HS256'])
    except jwt.InvalidTokenError as exc:
        raise HTTPException(status_code=401, detail='Invalid or expired token') from exc

def database_ready() -> bool:
    try:
        client.admin.command('ping')
        return True
    except PyMongoError:
        return False
