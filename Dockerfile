FROM node:22-alpine
WORKDIR /app
COPY . .
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATA_DIR=/dados
VOLUME ["/dados"]
EXPOSE 3000
USER node
CMD ["node", "server/index.js"]
