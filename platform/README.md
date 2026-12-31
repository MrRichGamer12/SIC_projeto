# SIC Air Quality Platform

## Business context and operations
This platform supports community-driven air-quality monitoring. Users register and authenticate; operators maintain sensor records/readings; residents publish and moderate posts; Analytics summarizes the domains and stores analyst notes.

## Services and architecture
- **Identity:** Node.js/Express + Mongoose; JWT auth, bcrypt hashes, user CRUD; Atlas `Users` database.
- **Sensors:** Node.js/Express + Mongoose; sensor CRUD/readings; Atlas `Sensors` database.
- **Community:** Node.js/Express + Mongoose; community CRUD/posts/moderation; Atlas `Communities` database.
- **Analytics:** Python/FastAPI + Strawberry GraphQL + PyMongo; reads the three databases and stores notes in `Communities.analytics_notes`.
- **Gateway:** NGINX single public API entrypoint.

The four services separate identity, monitoring, community content, and reporting. Analytics provides the heterogeneous Python service. Every service has routes, controllers, services, and models/repository layers.

```mermaid
flowchart LR
  Client[Browser / Postman] --> Gateway[NGINX :8080]
  Gateway --> Identity[Identity REST]
  Gateway --> Sensors[Sensor REST]
  Gateway --> Community[Community REST]
  Gateway --> Analytics[Analytics REST + GraphQL]
  Identity --> Atlas[(MongoDB Atlas: Users)]
  Sensors --> Atlas2[(MongoDB Atlas: Sensors)]
  Community --> Atlas3[(MongoDB Atlas: Communities)]
  Analytics --> Atlas
  Analytics --> Atlas2
  Analytics --> Atlas3
```

## MongoDB Atlas connection
Atlas is the sole database service; this project stack does not start local MongoDB containers. Create secrets interactively without putting the URI in shell history:
```powershell
./platform/setup-atlas-secrets.ps1
```
The script prompts with hidden input for the complete Atlas URI and a separate JWT signing secret, validates formats/length, creates external Swarm secrets `mongodb_uri` and `jwt_secret`, and never echoes secret contents. Configure Atlas Network Access to allow each Swarm host’s outbound address, and ensure the Atlas database user can read/write `Users`, `Sensors`, and `Communities`. Services read the URI from `/run/secrets/mongodb_uri` and select their database in application configuration.

The Sensors API should query the existing Atlas `Sensors.sensors` collection directly. It does not import or copy those records. Check `GET /api/sensors/sensors`; if it fails or returns no expected documents, check that `mongodb_uri` targets the screenshot’s Atlas cluster, the database name is `Sensors`, Atlas network access allows the host, and the database user has permission. Do not paste credentials into chat or commit them.

## API and demonstration
Gateway base: `http://localhost:8080`. Prefixes: `/api/identity`, `/api/sensors`, `/api/community`, `/api/analytics`; GraphQL endpoint: `/graphql`. Swagger: `/api/identity/docs`, `/api/sensors/docs`, `/api/community/docs`, `/api/analytics/docs`; Node OpenAPI JSON: `/identity/openapi.json`, `/sensors/openapi.json`, `/community/openapi.json`.

CRUD uses POST (201), GET (200), PATCH (200), DELETE (204). Registration/login are `/api/identity/auth/register` and `/api/identity/auth/login`; protected routes use `Authorization: Bearer <token>`. Analytics GraphQL query: `{ dashboard { users sensors communities activeSensors } }`.

Import `platform/postman/SIC-Platform.postman_collection.json`; it includes health/docs, auth, CRUD, readings, moderation, analytics REST and GraphQL. Registration generates a unique email and requests capture JWTs/IDs. Seed an admin, then set `adminEmail`/`adminPassword` in Postman for admin-only requests. `platform/verify.ps1` checks health, docs and analytics routes.

## Logging
Node services log JSON HTTP records (method/path/status/duration), startup and errors to stdout. Analytics uses Python logging. Inspect with `docker service logs <stack>_<service>`.

## Host-level HA: scope and limits
MongoDB is external Atlas. Host-level HA requires multiple physical/VM hosts. This HA profile requires at least three Ready Swarm managers for quorum and two Ready worker nodes in each role pool: `sic-role=edge`, `identity`, `sensors`, `community`, and `analytics`. Each service is constrained to its role and uses two replicas with one task per node plus rollback-enabled rolling updates. The gateway uses host-published port 8080 on its edge pool; expose a stable address with a health-checked external load balancer or DNS/client failover across edge-node addresses. Atlas is a shared external dependency: allowlist each node’s egress and verify Atlas availability/backups. Test one node failure per service pool and verify gateway access.

The current Docker Desktop Swarm has one node. Multiple replicas on it do **not** protect against loss of that host; it is only a single-host demo. The deploy script now refuses to proceed unless the HA prerequisites are present.

## Deploy and scale
Build and publish five images to a registry every Swarm node can access. Then:
```powershell
./platform/deploy.ps1 -Registry <registry-host/namespace> -ImageTag <tag> -StackName sic -PushImages
```
Run `./platform/setup-service-nodes.ps1 -ManagerAddresses <manager-vm-list> -RoleHostAddresses @{edge=@('<vm1>','<vm2>'); identity=@('<vm3>','<vm4>'); sensors=@('<vm5>','<vm6>'); community=@('<vm7>','<vm8>'); analytics=@('<vm9>','<vm10>')}` from an existing manager after installing Docker Engine on the Ubuntu VMs. It joins workers and labels role nodes; manager joins are performed interactively using a manager join token on each manager VM. The deploy script requires three Ready managers, two Ready nodes per role, Swarm secrets, and registry-pushed images; it rejects the current one-node Docker Desktop cluster before building/deploying. `./platform/scale-demo.ps1 -StackName sic -TargetReplicas 4 -RestoreReplicas 2` records sensor replica counts, verifies routes while scaled, then restores the target. This tests replica scaling, not host failover. Run `./platform/verify.ps1` before and after node-failure tests.

## GitHub status
The configured remote is `https://github.com/MrRichGamer12/SIC_projeto.git`. Local changes must be reviewed, committed and pushed; this update does not push them.
