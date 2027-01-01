FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY shared shared
COPY server server
COPY public public
USER node
ENV PORT=3011
EXPOSE 3011
CMD ["node", "server/index.js"]
