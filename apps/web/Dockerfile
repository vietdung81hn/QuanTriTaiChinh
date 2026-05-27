FROM node:20-slim

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

EXPOSE 5173

# VITE_API_TARGET: override proxy target for Docker (default: localhost for local dev)
# Set via docker-compose environment: VITE_API_TARGET=http://api:8000
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
