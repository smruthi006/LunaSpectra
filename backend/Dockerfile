# Production-style API image. Scientific data and SQLite are mounted at runtime.
FROM python:3.11-slim AS runtime

# Install required system libraries for scientific dependencies such as Rasterio.
RUN apt-get update \
    && apt-get install -y --no-install-recommends libexpat1 \
    && rm -rf /var/lib/apt/lists/*

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app/backend

RUN groupadd --system lunaspectra && useradd --system --gid lunaspectra --home-dir /app lunaspectra

COPY backend/requirements.txt ./requirements.txt
RUN pip install --upgrade pip && pip install -r requirements.txt

COPY backend/app ./app
COPY backend/scripts ./scripts
COPY data/manifest /app/data/manifest

RUN mkdir -p /app/data /app/tmp/reports && chown -R lunaspectra:lunaspectra /app

USER lunaspectra

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import os,urllib.request; urllib.request.urlopen('http://127.0.0.1:' + os.getenv('API_PORT','8000') + '/api/v1/live', timeout=3)"

CMD ["sh", "-c", "exec uvicorn app.main:app --host ${API_HOST:-0.0.0.0} --port ${API_PORT:-8000} --workers ${WORKER_COUNT:-1}"]
