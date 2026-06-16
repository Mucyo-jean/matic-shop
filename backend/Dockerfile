FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run prisma:generate
RUN npm run build

FROM node:20-alpine

WORKDIR /app

# Install OpenSSL and curl for Prisma and testing
RUN apk add --no-cache openssl curl

COPY package*.json ./
# Install with dev dependencies for ts-node to run migrations/seed
RUN npm ci

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma

ENV NODE_ENV=production
EXPOSE 4000

CMD ["npm", "start"]
