FROM oven/bun:1
WORKDIR /app
COPY . .
RUN bun install --frozen-lockfile
WORKDIR /app/apps/api
ENV NODE_ENV=development
EXPOSE 3000
CMD ["bun", "src/index.ts"]