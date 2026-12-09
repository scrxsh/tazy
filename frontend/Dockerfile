# Etapa 1
FROM node:24-alpine AS build

WORKDIR /app

COPY package*.json ./

RUN npm ci --ignore-scripts

COPY . .

RUN npm run build

# Etapa 2
FROM node:24-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

ENV PORT=4000

COPY --from=build /app/dist ./dist

COPY --from=build /app/package*.json ./

RUN npm ci --omit=dev --ignore-scripts

EXPOSE 4000

USER node

CMD ["node", "dist/tazy/server/server.mjs"]
