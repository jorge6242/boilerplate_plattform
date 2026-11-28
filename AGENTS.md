# AGENTS.md

Sistema base y boilerplate para nuevos MVPs. Incluye arquitectura backend/frontend preconfigurada, autenticación robusta (JWT HttpOnly), sistema de roles y permisos (ACL), y estructura limpia orientada a escalar.

## Skills

Usa `@` para invocar skills disponibles:

- `@nestjs-best-practices` — Al escribir, revisar o refactorizar código NestJS
- `@nextjs-best-practices` — Al trabajar con Next.js App Router
- `@docker-expert` — Para tareas de containerización y Docker

## Stack Base

| Capa | Tecnología |
|---|---|
| Backend | NestJS (monolito modular) |
| Frontend | Next.js (App Router) |
| DB | PostgreSQL |
| ORM | **Prisma** |
| Package Manager | pnpm |
| Docker | docker-compose |

## Reglas de Entorno — SOLO Docker

**NUNCA ejecutar comandos TypeScript, npm, pnpm, node, o cualquier comando de consola directamente en la máquina host.**

- **Comandos generales:** Todo vía `make shell-api`, `make shell-web`, `make shell-db` o tareas predefinidas en el `Makefile`.
- **Migraciones:** Siempre via `make db-migrate name=NombreMigracion` (dentro de Docker).
- Si necesitás ejecutar algo, primero usá los contenedores montados con volúmenes en `make dev`.

## Estructura del Monorepo

```text
initial_plattform/
  apps/api/         → NestJS (Backend)
  apps/web/         → Next.js (Frontend)
  packages/shared/  → DTOs, enums, interfaces compartidas
  docker-compose.dev.yml
```

## Arquitectura Backend (NestJS)

Patrón organizativo en `apps/api/src/`:

```text
apps/api/src/
├── auth/            ← Autenticación, JWT, Guards (JwtAuthGuard, AclGuard)
├── users/           ← Gestión de usuarios base
├── roles/           ← Roles y Permisos del sistema
├── common/          ← Recursos compartidos
│   ├── exceptions/  ← Custom business exceptions
│   ├── filters/     ← Global exception filter (HttpExceptionFilter)
│   ├── decorators/  ← @CurrentUser, @Public, @RequirePermission
│   └── utils/       ← Funciones puras (helpers)
├── config/          ← App config & env validation (Joi)
└── database/        ← PrismaService + PrismaModule
```

### Flujo y Patrones Backend
- **Controllers:** Rutas, DTOs y validación. NUNCA tienen lógica de negocio, NUNCA usan `try/catch`.
- **Services:** Contienen TODA la lógica de negocio y reglas. Lanzan excepciones custom o built-in (que luego atrapa el filtro global).
- **PrismaService:** Se inyecta directamente en los Services para el CRUD diario.
- **Repositories (Opcional):** Solo se crean para queries reutilizables (DRY) o consultas complejas/pesadas. No agregar esta capa por defecto si no es necesaria.
- **Seguridad en Endpoints:** Por defecto todo es privado. Usar `@Public()` para excepciones. Usar `@RequirePermission('resource', 'action')` para control de acceso (ACL).

## Autenticación y Seguridad

- **JWT Seguro:** Token emitido en cookie `HttpOnly` (mitiga XSS). NUNCA usar `localStorage` para tokens de acceso.
- **CSRF:** Toda mutación (`POST`, `PUT`, `PATCH`, `DELETE`) exige un `Origin` HTTP exacto a `WEB_ORIGIN`; si lleva body, debe ser JSON. Scripts y clientes no-browser deben enviar ese header explícitamente. Las mutaciones sin body, como sign-out, no necesitan `Content-Type`.
- **Payload JWT:** Mínimo indispensable (`sub`, `email`, `role`, `permissions`). SIN datos sensibles ni personales.
- **Hashing Asíncrono:** `bcrypt.hash()` y `bcrypt.compare()` SIEMPRE con `await`. Nunca usar las versiones `Sync` para no bloquear el event loop.
- **Tenant Safety (Multi-tenant):** Si la app crece a SaaS, TODA query de negocio debe estar aislada con `where: { tenantId }`.

## Arquitectura Frontend (Next.js App Router)

El frontend usa Next.js App Router, React y una organización por features. La estructura real en `apps/web/src/` es:

```text
apps/web/src/
├── app/                         # Rutas, layouts y estilos globales
│   ├── login/                   # /login
│   └── dashboard/               # /dashboard, /dashboard/users, /dashboard/roles
├── features/
│   ├── auth/                    # Sesión, login, logout y límite de autenticación
│   ├── dashboard/               # Shell y vista principal
│   ├── roles/                   # Hooks, servicios, formularios y tablas de roles
│   └── users/                   # Hooks, servicios, formularios y tabla de usuarios
└── shared/
    ├── api/                    # apiFetch y ApiError
    ├── providers/              # QueryProvider
    ├── query/                  # Query keys y limpieza de caché por tenant
    └── ui/                     # Componentes propios: Button, Input, Select, etc.
```

La ruta raíz (`/`) redirige a `/login`. Las páginas de `app/` orquestan componentes de `features/`; no contienen llamadas HTTP directas.

### Flujo y Patrones Frontend
- **Server Components por defecto.** Usar `'use client'` solo en componentes que necesitan hooks, estado o interactividad. Las páginas y layouts se mantienen como componentes de servidor cuando es posible.
- **Datos y estado:** TanStack Query administra consultas, mutaciones, estados de carga y caché del servidor. Las claves de usuarios, roles y permisos están aisladas por `tenantId`. El estado efímero de la UI se maneja con `useState` dentro de hooks de feature; no hay Zustand.
- **Servicios:** Las funciones de `features/[domain]/services` llaman a la API exclusivamente mediante `shared/api/apiFetch`, que incluye credenciales de cookie y serialización JSON. Los servicios no contienen lógica visual.
- **Autenticación:** `AuthBoundary` protege el dashboard desde el cliente, redirige los errores `401/403` a `/login` y mantiene los guards del backend como autoridad de seguridad. El login invalida la caché de identidad antes de navegar a `/dashboard`.
- **Manejo de errores UI:** `apiFetch` transforma respuestas no exitosas en `ApiError`. Los hooks exponen estados de React Query y mensajes de dominio; los componentes los renderizan inline con elementos `role="alert"`. Los estados de carga usan `role="status"`. No hay Toasts ni sistema global de notificaciones, y los componentes no usan `try/catch` para presentar errores.
- **Formularios:** Usar `react-hook-form` con `zodResolver` y esquemas Zod definidos en el feature. Los errores de validación se muestran junto al campo mediante los componentes propios de `shared/ui`.
- **Componentes UI:** `shared/ui` contiene primitivas propias, estilizadas con `globals.css`; no se usa Shadcn. Extraer componentes genéricos allí y composiciones de dominio a `features/[domain]/components` solo cuando exista una responsabilidad o reutilización real.
- **Composición:** Los componentes visuales reciben datos y callbacks tipados. Las reglas de negocio, mutaciones y coordinación de estado viven en hooks y servicios del feature.
- **Custom Hooks:** Encapsular consultas, mutaciones, efectos y comportamiento reutilizable en hooks del feature. No crear hooks para esconder funciones triviales sin estado, efectos o valor de reutilización.
- **SOLID en Frontend:** Cada componente y hook tiene una responsabilidad clara, depende de contratos tipados y se extiende mediante composición antes que condicionales o componentes monolíticos.

## Principios de Clean Code y Estilo

1. **Anti-Arrow Pattern (Early Returns):** Validar y lanzar excepciones al principio. Evitar el uso de `else`.
2. **TypeScript Estricto:** `strict: true`, `strictNullChecks: true`. NUNCA usar `any`.
3. **Soft Deactivate:** Entidades estructurales (Usuarios, Roles) no se borran físicamente (`DELETE`), se utiliza `isActive = false` o `status = 'deleted'`.
4. **Funciones Cortas:** Máximo 30 líneas. Si hay complejidad, extraer a métodos privados o funciones helper en `utils/`.
