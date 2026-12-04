FROM node:22-bookworm-slim AS frontend-build
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/index.html frontend/vite.config.js ./
COPY frontend/src/ ./src/
RUN npm run build

FROM python:3.12-slim-bookworm AS web
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app/backend
COPY backend/pyproject.toml ./
COPY backend/api/ ./api/
RUN python -m pip install --no-cache-dir . \
    && groupadd --system pilot \
    && useradd --system --gid pilot --no-create-home pilot
COPY backend/alembic.ini ./
COPY backend/migrations/ ./migrations/
COPY --from=frontend-build /build/frontend/dist/ /app/frontend/dist/
USER pilot
EXPOSE 8000
CMD ["python", "-m", "uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log", "--no-proxy-headers"]
