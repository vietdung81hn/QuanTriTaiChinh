FROM python:3.11-slim

WORKDIR /app

# System deps: build tools + ODBC driver for SQL Server (pyodbc)
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc g++ curl gnupg2 apt-transport-https unixodbc-dev \
    && curl -fsSL https://packages.microsoft.com/keys/microsoft.asc \
       | gpg --dearmor -o /usr/share/keyrings/microsoft.gpg \
    && echo "deb [arch=amd64 signed-by=/usr/share/keyrings/microsoft.gpg] \
       https://packages.microsoft.com/debian/12/prod bookworm main" \
       > /etc/apt/sources.list.d/mssql-release.list \
    && apt-get update \
    && ACCEPT_EULA=Y apt-get install -y --no-install-recommends msodbcsql18 \
    && rm -rf /var/lib/apt/lists/*

# cloudflared binary: used by the cf-access broker to run `cloudflared access tcp`
# listeners for cloudflare_tunnel datasources (see app/devtools/cf_access_broker.py)
RUN curl -fsSL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 \
       -o /usr/local/bin/cloudflared \
    && chmod +x /usr/local/bin/cloudflared

# Install Python deps first (layer cached unless pyproject.toml changes)
COPY pyproject.toml .
RUN pip install --no-cache-dir -e .

# Copy application
COPY . .

RUN chmod +x entrypoint.sh

EXPOSE 8000

# entrypoint.sh: runs `alembic upgrade head` then starts uvicorn
ENTRYPOINT ["./entrypoint.sh"]
