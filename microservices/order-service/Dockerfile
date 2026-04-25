FROM node:20-alpine
WORKDIR /app

COPY shared/package*.json ./shared/
RUN cd shared && npm install --omit=dev
COPY shared/ ./shared/

WORKDIR /app/microservices/order-service
COPY microservices/order-service/package*.json ./
RUN npm install --omit=dev
COPY microservices/order-service/ .

EXPOSE 3002
CMD ["node", "index.js"]
