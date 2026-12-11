# Image unique : sert l'appli Next (service app) et le json-server de l'API
# (service api), cf. docker-compose.local.yml.
FROM node:22.14-alpine

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
# Toutes les dépendances : json-server est en devDependencies.
RUN npm ci --no-audit --no-fund

COPY . .

# URL de l'API vue par le navigateur, figée dans le JS au build.
ARG NEXT_PUBLIC_API_URL=/api
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN npm run build

# Copie intacte des données : l'API repart de là à chaque démarrage.
RUN cp src/server/db.json /app/db.seed.json && chown -R node:node /app

USER node
ENV NODE_ENV=production
EXPOSE 3000 3005
CMD ["npm", "start"]
