# --- build del frontend ---
FROM node:22-alpine AS web
WORKDIR /build
COPY shared ./shared
COPY web/package.json web/package-lock.json ./web/
RUN cd web && npm ci
COPY web ./web
RUN cd web && npm run build

# --- runtime ---
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8090 HOST=0.0.0.0 DATA_DIR=/data PUBLIC_DIR=/app/public
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev
COPY server ./server
COPY shared ./shared
COPY --from=web /build/web/dist ./public
VOLUME /data
EXPOSE 8090
CMD ["node", "server/index.js"]
