# SIC Air Quality Platform

## Business context and main operations
The platform supports community-driven air-quality monitoring. Users register and authenticate; operators manage sensors/readings; residents publish and moderate community posts; analytics presents summary counts and manages analyst notes. The target MongoDB layout uses the three domain databases shown in your MongoDB view: `Users`, `Sensors`, and `Communities`.

## Functional requirements
- Register/authenticate users with JWT and manage user profiles.
- Create, list, retrieve, update, and delete sensor and community data; record readings and moderate posts.
- Provide REST and OpenAPI documentation for each service plus a GraphQL analytics query.
- Route clients through one gateway, log operations, deploy on Swarm, and support replica-based scaling.
- Run MongoDB as a replica set and define deployment for failure-domain separation.

## Services, decomposition, and technology choices
- **Identity:** Node.js/Express, Mongoose/MongoDB; password hashing, JWT, and user CRUD.
- **Sensors:** Node.js/Express, Mongoose/MongoDB; sensor lifecycle and readings.
- **Community:** Node.js/Express, Mongoose/MongoDB; communities, posts, moderation.
- **Analytics:** Python/FastAPI, Strawberry GraphQL, PyMongo/MongoDB; dashboard queries and analyst-note CRUD.
- **Gateway:** NGINX reverse proxy routes public URIs to internal service DNS.

These boundaries separate user identity, sensor operations, community content, and reporting so each service can evolve and scale independently. Python/FastAPI/Strawberry makes analytics heterogeneous. Analytics reads source collections for counts and owns `analytics_notes`; production should replace cross-service reads with events or projections and independent database ownership.

## Architecture
```mermaid
flowchart LR
  Client[Browser / Postman] --> Gateway[NGINX :8080, two replicas]
  Gateway --> Identity[Identity REST]
  Gateway --> Sensors[Sensor REST]
  Gateway --> Community[Community REST]
  Gateway --> Analytics[Analytics REST + GraphQL]
  Identity --> Mongo[(MongoDB replica set)]
  Sensors --> Mongo
  Community --> Mongo
  Analytics --> Mongo
```

## Layers and data access
Each Node service separates `routes` (HTTP mapping), `controllers` (request/response), `services` (business rules), and `models` (Mongoose schemas). Analytics uses equivalent `routes`, `controllers`, `services`, and `models` packages. Identity connects to `Users`, Sensors to `Sensors`, Community to `Communities`; Analytics reads all three and stores its notes in `Communities.analytics_notes`. The services share the same replica-set members but select their own database in the connection URI. Identity issues JWTs; protected routes validate bearer tokens. Admin provisioning uses `npm run seed:admin` in an identity image with explicit environment variables.

## APIs, Swagger, GraphQL, and Postman
Gateway base URL: `http://localhost:8080`. Prefixes: `/api/identity`, `/api/sensors`, `/api/community`, `/api/analytics`; GraphQL: `/graphql`. Swagger UIs: `/api/identity/docs`, `/api/sensors/docs`, `/api/community/docs`, `/api/analytics/docs`. OpenAPI JSON: `/identity/openapi.json`, `/sensors/openapi.json`, `/community/openapi.json`, and FastAPI `/analytics/openapi.json`. Analytics REST: `/api/analytics/dashboard`, `/api/analytics/notes`. GraphQL example: `{ dashboard { users sensors communities activeSensors } }`.

`postman/SIC-Platform.postman_collection.json` includes health/docs, auth, CRUD, readings, moderation, REST, and GraphQL; health requests are grouped for Gateway, Users, Sensors, and Communities. Register generates a unique demo email; run Login user. For admin requests, seed an administrator, set `adminEmail` and `adminPassword`, and run Admin login. Created resource IDs and JWTs are captured automatically.

CRUD uses POST (201), GET (200), PATCH (200), DELETE (204). Missing resources return 404 and invalid/auth requests use 4xx. Analytics notes accept non-empty `title` and `text`. `platform/verify.ps1` checks public health, docs, dashboard, and GraphQL routes.

## Logging
Node services emit JSON request logs with method, path, status, duration, plus startup/error events; Analytics uses Python logging. Use `docker service logs <stack>_<service>` for diagnosis. Health endpoints are exposed by gateway and Node services; Analytics health checks MongoDB internally.

## Swarm availability and the current limit
Application services request two replicas, rolling updates, restart policies, node-spread preferences, resource limits, and healthchecks. MongoDB members are individually constrained to nodes labelled `sic-db=1`, `sic-db=2`, and `sic-db=3`. The one-shot `mongo-init` task completes; `0/1` after completion is expected. Confirm MongoDB primary/secondary state with `rs.status()`. The live Swarm now uses `Users`, `Sensors`, and `Communities`; the original `sic_platform` collections remain as a rollback copy. For another environment, back up first, then run `./platform/mongo/migrate-domain-databases.ps1 -StackName <stack> -CopyLegacyData`; it idempotently copies `users` into `Users`, `sensors` into `Sensors`, and `communities` plus `analytics_notes` into `Communities`, retaining the source. Compare source/target counts before switching service URIs. The migration is never automatic.

**The current Swarm is one Docker Desktop node.** All service replicas and MongoDB members currently share that host, so host-level SPOF elimination is not achieved. Multi-node HA requires at least three ready managers for quorum, three distinct labelled database nodes, additional worker capacity, resilient cross-node storage/backups, registry-accessible images, and a tested failover exercise. Placement preferences/constraints in `stack.yml` define scheduling intent but cannot create nodes or prove HA. The current live Swarm remains one Docker Desktop node; the named databases and replica set are configured, but host-level HA is not provided.

## Build, publish, preflight, deploy, scale
The deployment manifest requires explicit registry/tag values and external secret `jwt_secret`. Use a registry reachable from every node. Example from repo root:
```powershell
$registry = 'registry.example.com/your-org'
$tag = 'audit-2026-12'
./platform/deploy.ps1 -Registry $registry -ImageTag $tag -StackName sic -PushImages
```
The script blocks if three ready managers, all three distinct Mongo node labels, or the external secret are missing; it builds/pushes five service images, deploys, and waits for application/database replicas. Create the external secret out-of-band with a secure random value. Never commit secret values. The existing one-node demo is already using the named databases; no migration or redeploy is needed for it. On a fresh legacy environment, back up first and use `./platform/mongo/migrate-domain-databases.ps1 -StackName <stack> -CopyLegacyData`, review target counts, then deploy the new database URIs using registry-published images. `sic_platform` remains intact for rollback.

Verify deployment with `docker stack services sic`, `docker service ps sic_gateway`, `docker service ps sic_mongo1`, and MongoDB `rs.status()`. Run `./platform/verify.ps1` for HTTP smoke checks. For repeatable scalability evidence, run `./platform/scale-demo.ps1 -StackName <stack> -TargetReplicas 4 -RestoreReplicas 2`; it records replica counts, runs HTTP checks while scaled, and restores the requested target. The deploy helper requires three ready managers, distinct database-node labels, external secret `jwt_secret`, and registry-pushed images; it exits without deploying if these prerequisites are absent. Run failover checks on a multi-node cluster, not this single-node Docker Desktop environment. `platform/deploy.ps1` rejects fewer than three ready managers or database labels assigned to the same node.

## GitHub delivery
The configured origin is `https://github.com/MrRichGamer12/SIC_projeto.git`. Local source includes the services. Pending working-tree changes must be reviewed, committed, and pushed before the remote repository reflects them. No push is claimed here.
