# Initial Platform — Boilerplate Multi-Tenant

Base arquitectónica lista para producción local orientada al desarrollo de MVPs B2B y SaaS multi-tenant. Provee autenticación con JWT en cookies `HttpOnly`, protección CSRF por validación estricta de `Origin`, control de acceso basado en permisos (ACL), aislamiento por organización (`tenantId`) e invariantes transaccionales para preservar siempre al menos un administrador activo por tenant.

---

## Stack Tecnológico

| Capa | Tecnología | Detalles |
|---|---|---|
| **Monorepo** | `pnpm` Workspaces | `apps/api`, `apps/web`, `packages/shared` (Node.js `>=22.13`) |
| **Backend** | NestJS 11 | Monolito modular, `class-validator`, `@nestjs/throttler`, Helmet |
| **Base de Datos** | PostgreSQL 16 + Prisma 6 | Migraciones versionadas y transacciones `Serializable` para invariantes críticos |
| **Frontend** | Next.js 16 (App Router) | React 19, Feature-Sliced Design, TanStack Query v5, React Hook Form + Zod 4 |
| **Contratos** | `@platform/shared` | Tipos e interfaces TypeScript compartidos entre API y Web |
| **Entorno Local** | Docker Compose + `Makefile` | Ejecución 100% containerizada sin dependencias en el host |

---

## Requisitos Previos

- **Docker Desktop** o **Docker Engine + Docker Compose v2**
- **GNU Make** (`make`)
- **Importante:** No se requiere ni se debe ejecutar `node`, `pnpm`, `npm` ni `tsc` directamente en la máquina host. Todo el flujo de trabajo corre dentro de contenedores Docker.

---

## Quick Start (Paso a Paso)

### 1. Generar los archivos de entorno (aislados por proyecto)

```bash
make env
make bootstrap-env
```

- `make env` (que también se ejecuta automáticamente en el primer `make setup` o `make dev` si aún no existe `.env.development`) lanza el asistente `scripts/init-env.sh`:
  - Toma por defecto el nombre de la carpeta actual para `COMPOSE_PROJECT_NAME` (aislando contenedores, red, imagen y el volumen PostgreSQL `<proyecto>_db_data` cuando clonás este boilerplate en otra carpeta).
  - Pregunta interactivamente el nombre visible (`NEXT_PUBLIC_APP_NAME`) y los puertos de host (`WEB_HOST_PORT`, `API_HOST_PORT`, `DB_HOST_PORT`, `STUDIO_HOST_PORT`), o acepta parámetros directos por CLI:
    ```bash
    make env PROJECT_NAME=mi_saas APP_NAME="Mi SaaS" WEB_PORT=3200 API_PORT=3201 DB_PORT=5441 STUDIO_PORT=5561
    ```
  - Autogenera credenciales locales aleatorias seguras (`JWT_SECRET` y `POSTGRES_PASSWORD`) con permisos `600`. Si más adelante necesitás reconfigurarlo, ejecutá `make configure`.
- `make bootstrap-env` crea `.env.bootstrap` a partir de `.env.bootstrap.example` (permisos `600`).

### 2. Configurar `.env.bootstrap`

Definí una variable por línea en `.env.bootstrap` respetando las reglas de validación de `Joi`:

| Variable | Regla de validación | Ejemplo |
|---|---|---|
| `BOOTSTRAP_TENANT_SLUG` | Requerido, 2–63 caracteres, minúsculas/números/guiones (`^[a-z0-9]+(?:-[a-z0-9]+)*$`) | `erp-demo` |
| `BOOTSTRAP_TENANT_NAME` | Requerido, 2–120 caracteres | `ERP Demo` |
| `BOOTSTRAP_ADMIN_EMAIL` | Requerido, email válido en minúsculas | `admin@erp-demo.local` |
| `BOOTSTRAP_ADMIN_PASSWORD` | Requerido, mínimo 12 caracteres | *(generar con `openssl rand -base64 24`)* |

> **Nota de seguridad sobre `BOOTSTRAP_*`:**
> Las variables `BOOTSTRAP_*` viven **únicamente** en `.env.bootstrap` y son consumidas de forma efímera (one-shot) por el contenedor `seed`. **Nunca** deben agregarse a `.env.development`, evitando que las credenciales iniciales queden expuestas en el entorno de ejecución del contenedor `api`. El inicio de sesión (`POST /auth/sign-in`) valida siempre contra el hash `bcrypt` almacenado en PostgreSQL.

### 3. Construir y levantar la plataforma

```bash
make setup
```

Construye las imágenes de desarrollo, instala las dependencias en volúmenes dedicados, ejecuta las migraciones de Prisma y espera a que PostgreSQL (`localhost:5440`, configurable vía `DB_HOST_PORT`) y la API (`http://localhost:3101/health`, configurable vía `API_HOST_PORT`) estén saludables.

### 4. Ejecutar el seed inicial del tenant y administrador

```bash
make db-seed
```

Crea de forma idempotente el tenant inicial, el catálogo base de permisos (`users:read`, `users:write`, `roles:read`, `roles:write`), el rol `admin` y el usuario administrador inicial.

### 5. Operación diaria y rotación de contraseña de admin

- Para iniciar los contenedores en sesiones posteriores sin reconstruir imágenes:
  ```bash
  make dev
  ```
- Si actualizás `BOOTSTRAP_ADMIN_PASSWORD` en `.env.bootstrap` y necesitás sincronizar el hash en PostgreSQL sin recrear volúmenes:
  ```bash
  make db-reset-admin-password
  ```

Una vez levantado el entorno (puertos de host dedicados para no chocar con otros proyectos en `3000`/`3001`/`5432`):
- **Web App:** `http://localhost:3100` (`WEB_HOST_PORT`)
- **API:** `http://localhost:3101` (`GET /health`, `API_HOST_PORT`)
- **PostgreSQL:** `127.0.0.1:5440` (`DB_HOST_PORT`)
- **Prisma Studio:** `http://localhost:5560` (`STUDIO_HOST_PORT`, al correr `make db-studio`)

---

## Estructura del Monorepo

```text
initial_plattform/
├── apps/
│   ├── api/                 # Backend NestJS + Prisma ORM
│   │   ├── prisma/          # schema.prisma, migraciones y scripts de bootstrap/reset
│   │   └── src/
│   │       ├── auth/        # Cookie HttpOnly JWT, estrategia Passport, endpoints /auth/*
│   │       ├── bootstrap/   # Servicio idempotente de seed y validación de entorno bootstrap
│   │       ├── common/      # Guards (ACL, CSRF Origin), filtro global HTTP, decoradores y políticas
│   │       ├── config/      # Validación de variables de entorno con Joi
│   │       ├── database/    # PrismaModule y PrismaService
│   │       ├── health/      # Healthcheck endpoint (/health)
│   │       ├── roles/       # CRUD de roles por tenant y catálogo de permisos
│   │       └── users/       # CRUD de usuarios por tenant y asignación de roles
│   └── web/                 # Frontend Next.js (App Router)
│       └── src/
│           ├── app/         # Rutas (/login, /dashboard, /dashboard/users, /dashboard/roles)
│           ├── features/    # Módulos por dominio (auth, dashboard, users, roles)
│           └── shared/      # Cliente HTTP (apiFetch), aislamiento de caché por tenant y UI base
├── packages/
│   └── shared/              # Contratos TypeScript compartidos (@platform/shared)
├── docker/
│   └── dev.Dockerfile       # Imagen Node 22 Alpine con Corepack + pnpm 10.15.0
├── docker-compose.dev.yml   # Orquestación local (db, deps, api, web, seed, integration)
└── Makefile                 # Punto de entrada único para comandos de desarrollo y CI local
```

---

## Arquitectura Backend (`apps/api`)

- **Autenticación JWT en Cookie `HttpOnly`:**
  - `POST /auth/sign-in` aplica rate-limiting estricto (`5 req / 60s`), valida credenciales con `bcrypt.compare` asíncrono y emite el JWT en la cookie `HttpOnly` (`SameSite=Lax`, `Path=/`, `Secure` en producción). Nunca expone el token en el cuerpo de la respuesta.
  - El payload del JWT contiene únicamente `{ sub, email, role, permissions }`.
  - En cada request autenticado, `JwtStrategy` verifica la identidad activa en base de datos a partir del `sub` firmado y deriva el `tenantId` exclusivamente desde la base de datos (nunca desde headers o parámetros del cliente).
- **Protección CSRF (`CsrfOriginGuard`):**
  - Toda mutación (`POST`, `PUT`, `PATCH`, `DELETE`) exige que el header `Origin` coincida exactamente con `WEB_ORIGIN` (`http://localhost:3100`).
  - Si la petición incluye cuerpo, exige `Content-Type: application/json`. Mutaciones sin cuerpo (`POST /auth/sign-out`) solo requieren el `Origin`.
- **Autorización por Defecto y ACL (`JwtAuthGuard` + `AclGuard`):**
  - Todos los endpoints son privados por defecto salvo los decorados con `@Public()`.
  - El control de permisos granular se declara con `@RequirePermission(resource, action)` (por ejemplo, `@RequirePermission('users', 'write')`).
- **Aislamiento Multi-Tenant y Soft-Deactivate:**
  - Todas las consultas y mutaciones de `UsersService` y `RolesService` filtran explícitamente por `tenantId`.
  - Usuarios, roles y tenants utilizan desactivación lógica (`isActive = false`), nunca borrado físico (`DELETE`).
- **Política de Preservación de Administrador Crítico:**
  - Las actualizaciones de usuarios y roles se ejecutan en transacciones `Serializable` (`runSerializableTransaction`) para impedir que un tenant quede sin al menos un usuario activo con permisos críticos (`users:write` y `roles:write`).

---

## Arquitectura Frontend (`apps/web`)

- **Feature-Sliced Design:**
  - Organización modular bajo `src/features/{auth,dashboard,users,roles}` separando `components/`, `hooks/`, `services/` y `schemas/`.
- **Cliente HTTP Centralizado (`apiFetch`):**
  - Envía siempre `credentials: 'include'` para adjuntar la cookie `HttpOnly` y serializa cuerpos JSON automáticamente.
- **Estado del Servidor y Aislamiento de Caché por Tenant:**
  - TanStack Query gestiona las lecturas y mutaciones, utilizando claves jerárquicas por tenant (`tenantQueryKeys`) y limpieza de caché al cambiar de sesión o cerrar sesión (`tenant-cache.ts`).
- **Formularios y Validación:**
  - Todos los formularios (`SignInForm`, `CreateUserForm`, `EditUserForm`, `RoleForm`) combinan `react-hook-form` con esquemas `zod` alineados a las reglas del backend.

---

## Prueba Rápida de API con `curl`

### 1. Iniciar sesión y guardar la cookie `HttpOnly`

```bash
curl -i -c /tmp/platform_cookies.txt \
  -X POST http://localhost:3101/auth/sign-in \
  -H "Origin: http://localhost:3100" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@erp-demo.local","password":"TU_BOOTSTRAP_ADMIN_PASSWORD"}'
```

Respuesta esperada (`200 OK` o `201 Created`):

```json
{"authenticated":true}
```

### 2. Consultar la sesión actual (`/auth/me`)

```bash
curl -i -b /tmp/platform_cookies.txt \
  http://localhost:3101/auth/me
```

Respuesta esperada (`200 OK`):

```json
{
  "id": "...",
  "tenantId": "...",
  "email": "admin@erp-demo.local",
  "role": "admin",
  "permissions": ["roles:read", "roles:write", "users:read", "users:write"]
}
```

---

## Comandos del `Makefile`

| Comando | Categoría | Descripción |
|---|---|---|
| `make help` | General | Lista todos los comandos disponibles en el `Makefile` |
| `make env` | Entorno | Crea `.env.development` desde `.env.example` (permisos `600`) |
| `make bootstrap-env` | Entorno | Crea `.env.bootstrap` desde `.env.bootstrap.example` (permisos `600`) |
| `make setup` | Desarrollo | Construye imágenes, levanta servicios y espera a DB + API |
| `make dev` | Desarrollo | Inicia los contenedores en segundo plano sin reconstruir |
| `make down` | Desarrollo | Detiene y elimina los contenedores |
| `make down-v` | Desarrollo | Detiene contenedores y elimina volúmenes (reinicia la base de datos) |
| `make deps-sync` | Desarrollo | Ejecuta `pnpm install` dentro de Docker y actualiza `pnpm-lock.yaml` |
| `make logs` / `make logs-web` | Desarrollo | Muestra logs en tiempo real de `api` o `web` |
| `make shell-api` / `make shell-web` | Desarrollo | Abre una terminal interactiva `sh` en el contenedor `api` o `web` |
| `make shell-db` | Base de Datos | Abre una sesión interactiva `psql` en PostgreSQL |
| `make db-migrate name=Nombre` | Base de Datos | Crea y aplica una nueva migración de Prisma en desarrollo |
| `make db-deploy` | Base de Datos | Aplica las migraciones pendientes |
| `make db-generate` | Base de Datos | Regenera el cliente de Prisma dentro de Docker |
| `make db-seed` | Base de Datos | Ejecuta el bootstrap idempotente de tenant, permisos, rol y admin |
| `make db-reset-admin-password` | Base de Datos | Actualiza la contraseña del admin inicial según `.env.bootstrap` |
| `make db-studio` | Base de Datos | Inicia Prisma Studio en `http://localhost:5560` (`STUDIO_HOST_PORT`) |
| `make test-api` | Calidad | Ejecuta los tests unitarios del backend con Jest |
| `make test-api-integration` | Calidad | Ejecuta los tests de integración sobre una base PostgreSQL efímera |
| `make typecheck-api` | Calidad | Verifica tipos TypeScript en `apps/api` (`tsc --noEmit`) |
| `make lint-api` | Calidad | Ejecuta ESLint con chequeo de tipos en `apps/api` |
| `make test-web` | Calidad | Ejecuta los tests unitarios de componentes y hooks en `apps/web` con Vitest |
| `make typecheck-web` | Calidad | Verifica tipos TypeScript en `apps/web` (`tsc --noEmit`) |
| `make lint-web` | Calidad | Ejecuta ESLint en `apps/web` |

---

## Estado Actual y Próximos Pasos

- **Estado actual:** Aprobado para desarrollo y validación local en Docker (`apps/api`, `apps/web`, `packages/shared`, autenticación, RBAC/ACL multi-tenant, suites unitarias e integración).
- **Próximos pasos (fuera del alcance local actual):**
  - Definición de `Dockerfile` multi-stage de producción y configuración de despliegue en **Railway**.
  - Pipeline de integración continua (CI) para ejecutar `typecheck`, `lint`, `test` y `test-api-integration` automáticamente.
