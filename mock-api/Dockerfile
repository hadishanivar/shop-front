# Zero-dependency mock API – see server.mjs. Build context = ./mock-api
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=5000
COPY --chown=node:node server.mjs ./
USER node
EXPOSE 5000
CMD ["node", "server.mjs"]
