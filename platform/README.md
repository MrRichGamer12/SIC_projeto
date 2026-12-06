# SIC Air Quality Platform — first-submission scaffold

## Business context and main operations
The platform supports community-driven air-quality monitoring. Users register and authenticate; operators manage sensors and readings; residents publish community posts; analytics presents summary counts and manages analyst notes.

## Functional requirements
- Register users, authenticate credentials, issue JWT access tokens, and manage user records.
- Create, list, retrieve, update, and delete sensor records and their readings.
- Create, list, retrieve, update, and delete communities; submit and moderate posts.
- Provide REST and OpenAPI/Swagger documentation per service, plus GraphQL analytics queries.
- Route client requests through a common entry point and provide health checks.
- Emit operational logs and deploy/scale services using Docker Swarm.
- Replicate application instances and database nodes; support rolling updates and restart policies.

## Services and technology choices
- **Identity:** Node.js/Express, Mongoose/MongoDB; registration, bcrypt password hashing, JWT, and user CRUD.
- **Sensors:** Node.js/Express, Mongoose/MongoDB; sensor lifecycle and readings.
- **Community:** Node.js/Express, Mongoose/MongoDB; community CRUD, posts, moderation.
- **Analytics:** Python/FastAPI, Strawberry GraphQL, PyMongo/MongoDB; summary reporting and analyst-note CRUD.
- **Gateway:** NGINX reverse proxy routes stable public paths to Swarm service DNS.

The boundaries isolate identity, sensor operations, community content, and reporting so services can evolve and scale independently. Analytics uses Python and FastAPI/Strawberry for a heterogeneous stack. It reads source collections for aggregate counts and owns CRUD for `analytics_notes`; production should replace direct reads with events or projections.

## Architecture
```mermaid
flowchart LR
  Client[Browser / Postman] --> Gateway[NGINX gateway :8080]
  Gateway --> Identity[Identity REST :4001]
  Gateway --> Sensors[Sensor REST :4002]
  Gateway --> Community[Community REST :4003]
  Gateway --> Analytics[Analytics REST + GraphQL :4004]
  Identity --> Mongo[(MongoDB replica set)]
  Sensors --> Mongo
  Community --> Mongo
  Analytics --> Mongo
```

## Layering, database, and authentication
Each Node service has `routes` (HTTP mapping), `controllers` (request/response), `services` (business logic), and `models` (Mongoose). Analytics has equivalent layers, with FastAPI REST and Strawberry GraphQL. Services connect to MongoDB through the configured replica-set URI. Identity issues JWTs; protected routes verify bearer tokens. This is demonstration authentication, not full production security hardening.

## APIs, OpenAPI, GraphQL, and Postman
Public base URL: `http://localhost:8080`. Prefixes: `/api/identity`, `/api/sensors`, `/api/community`, `/api/analytics`; GraphQL: `/graphql`. Node Swagger UI is available at `/api/identity/docs`, `/api/sensors/docs`, and `/api/community/docs`. Analytics Swagger UI is `/api/analytics/docs`; its OpenAPI JSON is available at `/analytics/openapi.json`. Analytics REST uses `/api/analytics/dashboard` and `/api/analytics/notes`; GraphQL query: `{ dashboard { users sensors communities activeSensors } }`. Import `postman/SIC-Platform.postman_collection.json` for CRUD/authentication requests. The collection uses placeholder IDs; set returned IDs manually.

CRUD uses POST (201), GET (200), PATCH (200), DELETE (204); missing resources return 404, invalid/auth failures use 4xx, and unexpected errors 500. Register at `POST /api/identity/auth/register`, login at `POST /api/identity/auth/login`, then pass `accessToken` as `Authorization: Bearer <token>`. First admin setup: create a Swarm secret with `printf '<long-random-secret>' | docker secret create jwt_secret -`, then seed an administrator inside an identity task with `MONGODB_URI`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (minimum 12 characters), and `ADMIN_NAME` passed as environment variables to `npm run seed:admin`. Do not commit secrets or put them into images.

## Logging, availability, and scaling
Services log structured request, startup, and error events to stdout; inspect them with `docker service logs`. Gateway and application services have two Swarm replicas, restart policies, rolling updates, health checks, and resource limits. Swarm routes the published gateway port; NGINX resolves service DNS dynamically. Scale with `docker service scale sic_sensors=4` without route changes.

MongoDB has three members pinned to separate labeled Swarm nodes: `sic-db=1`, `sic-db=2`, `sic-db=3`. The one-shot `mongo-init` service waits for MongoDB and executes `mongo/rs-init.js` through a Swarm config; confirm its logs and `rs.status()` before APIs. Use at least three managers for quorum and distribute tasks across failure domains. Named volumes are node-local; production requires resilient storage and backups. Replicas lower single-instance risk, but HA still requires multi-node ingress, monitoring, and recovery tests.

## Build and deploy
Build images from repository root:
```powershell
docker build -t sic-gateway:local ./platform/gateway
docker build -t sic-identity:local ./platform/services/identity
docker build -t sic-sensors:local ./platform/services/sensors
docker build -t sic-community:local ./platform/services/community
docker build -t sic-analytics:local ./platform/services/analytics
```
Initialize Swarm, distribute images to workers or publish them to a registry, label database nodes, create the external `jwt_secret`, then deploy with `docker stack deploy -c platform/stack.yml sic`. Verify Mongo replica-set health before APIs. `docker service scale sic_sensors=4` demonstrates elasticity.

## GitHub repository
This workspace is prepared as one repository containing the original app plus additive `platform/` services. No GitHub repository was created or pushed because that needs authorized repository creation and remote credentials. Services can be split into separate repositories if required.
