FROM node:20-alpine
WORKDIR /app

COPY shared/package*.json ./shared/
RUN cd shared && npm install --omit=dev
COPY shared/ ./shared/

WORKDIR /app/microservices/auth-service
COPY microservices/auth-service/package*.json ./
RUN npm install --omit=dev
COPY microservices/auth-service/ .

EXPOSE 3000
CMD ["node", "index.js"]
