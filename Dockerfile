FROM node:24-slim AS web
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY app.json tsconfig.json eslint.config.js ./
COPY src ./src
COPY assets ./assets

RUN npx expo export -p web

FROM node:24-slim AS final
WORKDIR /app/server

COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev

COPY server ./
COPY data /app/data

RUN npm run data:build && chown -R node:node /app

COPY --from=web --chown=node:node /app/dist /app/dist

ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=10000 \
    WEB_DIST_DIR=/app/dist \
    DB_FILE=/tmp/bus-point.sqlite \
    LOG_LEVEL=warn

USER node
EXPOSE 10000

CMD ["node", "--import", "tsx", "src/server.ts"]
