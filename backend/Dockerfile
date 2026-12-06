FROM node:20-alpine
WORKDIR /app
ARG NPM_REGISTRY=https://registry.npmmirror.com
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund --registry=${NPM_REGISTRY}
COPY src ./src
ENV NODE_ENV=production
EXPOSE 3001
CMD ["node", "src/index.js"]