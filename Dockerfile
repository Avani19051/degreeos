# One image: builds the frontend, then serves it and the API from the same address.
FROM node:22-slim AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend .
RUN npm run build

FROM python:3.13-slim
WORKDIR /app
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend .
COPY --from=web /web/dist /site
# Persona sign-in stays off: on a public address anyone could become the admin.
ENV STATIC_DIR=/site DEMO_AUTH=false PORT=8000
RUN useradd --system app
USER app
CMD ["sh", "-c", "exec uvicorn server:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips='*'"]
