FROM node:20-alpine
WORKDIR /app

COPY shared/package*.json ./shared/
RUN cd shared && npm install --omit=dev
COPY shared/ ./shared/

WORKDIR /app/microservices/cart-service
COPY microservices/cart-service/package*.json ./
RUN npm install --omit=dev
COPY microservices/cart-service/ .

EXPOSE 3004
CMD ["node", "index.js"]
