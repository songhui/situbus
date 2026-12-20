FROM node:22-alpine
WORKDIR /app
COPY package.json server.js markdown.js ./
COPY norway-*.md uk-*.md bg-*.md summary.md ./
COPY public ./public
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
USER node
CMD ["node", "server.js"]
