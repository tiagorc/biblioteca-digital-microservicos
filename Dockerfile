FROM node:24-alpine

ARG SERVICE_PATH
WORKDIR /app

COPY package.json package-lock.json ./
COPY services ./services

RUN npm ci --omit=dev

WORKDIR /app/services/${SERVICE_PATH}
ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "src/index.js"]
