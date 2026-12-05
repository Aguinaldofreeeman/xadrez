# Dockerfile para o servidor de Damas Online (Render / qualquer host Docker)
# Build multi-stage: compila shared + server e deixa só o necessário na imagem final.

FROM node:20-alpine AS builder
WORKDIR /app

RUN npm install -g pnpm@12.26.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json packages/shared/
COPY packages/server/package.json packages/server/
COPY packages/client/package.json packages/client/

RUN pnpm install --allow-build=esbuild --allow-build=@prisma/client --allow-build=@prisma/engines --allow-build=prisma

COPY . .

RUN pnpm --filter @damas/shared build \
 && pnpm --filter server build

# Imagem final
FROM node:20-alpine
WORKDIR /app

ENV NODE_ENV=production

RUN npm install -g pnpm@12.26.0

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder /app/packages/server/dist ./packages/server/dist
COPY --from=builder /app/packages/server/package.json ./packages/server/package.json
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/pnpm-workspace.yaml ./pnpm-workspace.yaml

EXPOSE 10000

CMD ["node", "packages/server/dist/index.js"]
