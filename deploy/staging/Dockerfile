FROM oven/bun:1.4.2
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
ENV GGCOPILOT_STAGING_BUILD=1
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build
ENV NODE_ENV=production
CMD ["sh", "/app/start-isolated.sh"]
