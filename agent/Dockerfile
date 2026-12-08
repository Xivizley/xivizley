# ============================================================
# XIVIZLEY Installer & Agent — Official Dockerfile
# agent/Dockerfile
# ============================================================

FROM node:20-alpine

# Install Docker CLI and Docker Compose
RUN apk add --no-cache docker-cli docker-cli-compose curl

WORKDIR /app

# Install Node dependencies
COPY package.json ./
RUN npm install --production

# Copy application files
COPY server.js ./
COPY public/ ./public/

# Environment Variables
ENV PORT=8050
ENV DOCKER_SOCKET=/var/run/docker.sock
ENV ROOT_FS=/root

EXPOSE 8050

CMD ["npm", "start"]
