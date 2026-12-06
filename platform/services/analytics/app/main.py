import logging, os
from fastapi import FastAPI
from fastapi.responses import JSONResponse
from strawberry.fastapi import GraphQLRouter
import strawberry
from app.routes.analytics_routes import router
from app.middleware import log_request, database_ready

logging.basicConfig(level=os.getenv('LOG_LEVEL','INFO'),format='%(asctime)s %(levelname)s %(name)s %(message)s')
@strawberry.type
class Dashboard:
    users: int
    sensors: int
    communities: int
    activeSensors: int
@strawberry.type
class Query:
    @strawberry.field
    def dashboard(self) -> Dashboard:
        from app.controllers.analytics_controller import get_dashboard
        return Dashboard(**get_dashboard())
app=FastAPI(title='Analytics API',version='1.0.0',docs_url='/analytics/docs',openapi_url='/analytics/openapi.json')
app.middleware('http')(log_request)
app.include_router(router)
app.include_router(GraphQLRouter(strawberry.Schema(query=Query),path='/graphql'))
@app.get('/health')
def health():
    ready=database_ready()
    if not ready: return JSONResponse(status_code=503,content={'service':'analytics','status':'unavailable'})
    return {'service':'analytics','status':'ok'}
