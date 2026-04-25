FROM node:20-alpine
WORKDIR /app

COPY shared/package*.json ./shared/
RUN cd shared && npm install --omit=dev
COPY shared/ ./shared/

WORKDIR /app/microservices/product-service
COPY microservices/product-service/package*.json ./
RUN npm install --omit=dev
COPY microservices/product-service/ .

EXPOSE 3001
CMD ["node", "index.js"]
