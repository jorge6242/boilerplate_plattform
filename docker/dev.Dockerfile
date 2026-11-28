FROM node:22-alpine

# openssl: Prisma engines | python3/make/g++: bcrypt native build | curl: healthchecks
RUN apk add --no-cache openssl libc6-compat python3 make g++ curl

ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable && corepack prepare pnpm@10.15.0 --activate

# Store lives inside the root node_modules volume so pnpm can hardlink instead of copy
ENV npm_config_store_dir=/app/node_modules/.pnpm-store

WORKDIR /app
