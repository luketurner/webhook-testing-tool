# syntax = docker/dockerfile:1
# Keep the major.minor in sync with .tool-versions (bun run check:bun-version)
ARG BUN_VERSION=1.5
FROM oven/bun:${BUN_VERSION}-debian
WORKDIR /app

RUN apt update && apt install -y python3 make g++ libc-dev

# Install node modules
# (dev dependencies are needed for `bun run build`)
COPY --link package.json bun.lock ./
RUN bun install --frozen-lockfile

# Copy application code
COPY --link . .

RUN bun run build -t bun-linux-x64 --skip-compress

# Start the server by default, this can be overwritten at runtime
EXPOSE 3000
CMD [ "dist/wtt-linux-x64" ]