#!/usr/bin/env bash
set -euo pipefail

ENV_FILE="${ENV_FILE_PATH:-.env.development}"
FORCE=0
if [[ "${1:-}" == "--force" ]]; then
  FORCE=1
fi

if [[ -f "$ENV_FILE" && "$FORCE" -eq 0 ]]; then
  chmod 600 "$ENV_FILE"
  exit 0
fi

sanitize_project_name() {
  local raw
  raw="$(printf '%s' "$1" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9_-]+/-/g; s/^[^a-z0-9]+//; s/[-_]+$//')"
  printf '%s' "${raw:-platform}"
}

humanize_folder_name() {
  printf '%s' "$1" | tr '_-' '  ' | awk '{for(i=1;i<=NF;i++) $i=toupper(substr($i,1,1)) substr($i,2)}1'
}

prompt_if_unset() {
  local current="$1" prompt_label="$2" default_val="$3" answer=""
  if [[ -n "$current" ]]; then
    printf '%s' "$current"
    return
  fi
  if [[ -t 0 && "${NON_INTERACTIVE:-0}" != "1" ]]; then
    read -r -p "  ${prompt_label} [${default_val}]: " answer
  fi
  printf '%s' "${answer:-$default_val}"
}

validate_port() {
  local name="$1" port="$2"
  if [[ ! "$port" =~ ^[0-9]+$ ]] || (( port < 1024 || port > 65535 )); then
    echo "Error: ${name} debe ser un puerto válido entre 1024 y 65535 (recibido: '${port}')." >&2
    exit 1
  fi
}

FOLDER_NAME="$(basename "$(pwd)")"
DEFAULT_PROJECT="$(sanitize_project_name "$FOLDER_NAME")"
DEFAULT_APP_NAME="$(humanize_folder_name "$FOLDER_NAME")"

if [[ -t 0 && "${NON_INTERACTIVE:-0}" != "1" ]]; then
  echo "Configurando entorno local (${ENV_FILE}) — presioná Enter para aceptar el valor por defecto:"
fi

RESOLVED_PROJECT="$(sanitize_project_name "$(prompt_if_unset "${PROJECT_NAME:-}" "Identificador Docker (COMPOSE_PROJECT_NAME)" "$DEFAULT_PROJECT")")"
RESOLVED_APP_NAME="$(prompt_if_unset "${APP_NAME:-}" "Nombre visible de la aplicación (NEXT_PUBLIC_APP_NAME)" "${DEFAULT_APP_NAME:-Initial Platform}")"
RESOLVED_WEB_PORT="$(prompt_if_unset "${WEB_PORT:-}" "Puerto Host Web (Next.js)" "3100")"
RESOLVED_API_PORT="$(prompt_if_unset "${API_PORT:-}" "Puerto Host API (NestJS)" "3101")"
RESOLVED_DB_PORT="$(prompt_if_unset "${DB_PORT:-}" "Puerto Host PostgreSQL" "5440")"
RESOLVED_STUDIO_PORT="$(prompt_if_unset "${STUDIO_PORT:-}" "Puerto Host Prisma Studio" "5560")"

validate_port "WEB_PORT" "$RESOLVED_WEB_PORT"
validate_port "API_PORT" "$RESOLVED_API_PORT"
validate_port "DB_PORT" "$RESOLVED_DB_PORT"
validate_port "STUDIO_PORT" "$RESOLVED_STUDIO_PORT"

UNIQUE_PORTS="$(printf '%s\n' "$RESOLVED_WEB_PORT" "$RESOLVED_API_PORT" "$RESOLVED_DB_PORT" "$RESOLVED_STUDIO_PORT" | sort -u | wc -l | tr -d ' ')"
if [[ "$UNIQUE_PORTS" -ne 4 ]]; then
  echo "Error: WEB_PORT, API_PORT, DB_PORT y STUDIO_PORT deben ser distintos entre sí." >&2
  exit 1
fi

DB_NAME="$(printf '%s' "$RESOLVED_PROJECT" | tr '-' '_')"
DB_PASSWORD="$(openssl rand -hex 16)"
JWT_SECRET_VALUE="$(openssl rand -base64 48 | tr -d '\n\r')"
SAFE_APP_NAME="${RESOLVED_APP_NAME//\"/}"

umask 077
cat > "$ENV_FILE" <<EOF
# Generado automáticamente por scripts/init-env.sh (no versionar en Git)

# --- Identidad del Proyecto (aísla contenedores, red, imagen y volúmenes Docker) ---
COMPOSE_PROJECT_NAME=${RESOLVED_PROJECT}

# --- Host Ports (publicados en 127.0.0.1 para no colisionar con otros proyectos) ---
DB_HOST_PORT=${RESOLVED_DB_PORT}
API_HOST_PORT=${RESOLVED_API_PORT}
WEB_HOST_PORT=${RESOLVED_WEB_PORT}
STUDIO_HOST_PORT=${RESOLVED_STUDIO_PORT}

# --- Database ---
POSTGRES_USER=${DB_NAME}
POSTGRES_PASSWORD=${DB_PASSWORD}
POSTGRES_DB=${DB_NAME}
DATABASE_URL=postgresql://${DB_NAME}:${DB_PASSWORD}@localhost:${RESOLVED_DB_PORT}/${DB_NAME}?schema=public&connection_limit=10&pool_timeout=20

# --- API ---
NODE_ENV=development
PORT=3001
JWT_SECRET=${JWT_SECRET_VALUE}
JWT_EXPIRES_IN=8h
WEB_ORIGIN=http://localhost:${RESOLVED_WEB_PORT}

# --- Web ---
NEXT_PUBLIC_APP_NAME="${SAFE_APP_NAME}"
NEXT_PUBLIC_API_URL=http://localhost:${RESOLVED_API_PORT}
API_INTERNAL_URL=http://api:3001
EOF

chmod 600 "$ENV_FILE"
echo "Creado ${ENV_FILE} -> proyecto=${RESOLVED_PROJECT}, web=http://localhost:${RESOLVED_WEB_PORT}, api=http://localhost:${RESOLVED_API_PORT}, db=127.0.0.1:${RESOLVED_DB_PORT}"
