set -euo pipefail

mkdir -p .tmp/frontend .tmp/backend .tmp/install
export npm_config_cache="$PWD/.tmp/npm-cache"
export PIP_CACHE_DIR="$PWD/.tmp/pip-cache"
export TMPDIR="$PWD/.tmp/install"
export PYTHONDONTWRITEBYTECODE=1

backend_imports='import sys; assert sys.version_info >= (3, 11); import alembic, fastapi, psycopg, pydantic, pydantic_settings, sqlalchemy, tzdata, uvicorn'
backend_python=python3
if ! "$backend_python" -c "$backend_imports" 2>/dev/null; then
  backend_python=.tmp/venv/bin/python
fi

prepare_frontend() {
  echo 'Preparing the foundation frontend build.'
  if [ -L .tmp/frontend/node_modules ]; then
    rm .tmp/frontend/node_modules
  fi
  if ! cmp -s ../frontend/package-lock.json .tmp/frontend/package-lock.json || \
     ! cmp -s ../frontend/package.json .tmp/frontend/package.json || \
     [ ! -x .tmp/frontend/node_modules/.bin/vite ]; then
    if [ ! -e .tmp/frontend/node_modules ] && [ -x ../frontend/node_modules/.bin/vite ]; then
      ln -s ../../../frontend/node_modules .tmp/frontend/node_modules
      cp ../frontend/package.json ../frontend/package-lock.json .tmp/frontend/
    else
      cp ../frontend/package.json ../frontend/package-lock.json .tmp/frontend/
      npm ci --prefix .tmp/frontend --no-audit --no-fund --include=dev --prefer-offline
    fi
  fi

  rm -rf .tmp/frontend/src
  cp -R ../frontend/src .tmp/frontend/
  cp ../frontend/index.html ../frontend/vite.config.js .tmp/frontend/
  npm --prefix .tmp/frontend run build -- --configLoader native
}

prepare_backend() {
  if [ "$backend_python" = python3 ]; then
    echo 'Reusing installed foundation backend dependencies.'
    return
  fi
  echo 'Preparing the foundation backend dependencies.'
  if [ ! -x "$backend_python" ]; then
    python3 -m venv .tmp/venv
  fi
  if ! cmp -s ../backend/pyproject.toml .tmp/backend/pyproject.toml || \
     ! "$backend_python" -c "$backend_imports" 2>/dev/null; then
    rm -rf .tmp/backend/api
    cp ../backend/pyproject.toml .tmp/backend/
    cp -R ../backend/api .tmp/backend/
    "$backend_python" -m pip install .tmp/backend
  fi
}

prepare_frontend &
frontend_pid=$!
prepare_backend &
backend_pid=$!
trap 'kill "$frontend_pid" "$backend_pid" 2>/dev/null || true' EXIT
wait "$frontend_pid"
wait "$backend_pid"
trap - EXIT

export APP_ENVIRONMENT=local
export PYTHONPATH="../backend${PYTHONPATH:+:$PYTHONPATH}"
unset DATABASE_URL
if [ -n "${E2E_DATABASE_URL:-}" ]; then
  export DATABASE_URL="$E2E_DATABASE_URL"
fi
exec "$backend_python" -m uvicorn support.serve_foundation:create \
  --factory --host 127.0.0.1 --port 4173 --no-access-log --no-proxy-headers
