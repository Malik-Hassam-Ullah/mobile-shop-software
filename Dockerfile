FROM node:24.12.0-bookworm
WORKDIR /app
RUN npm install -g pnpm@11.25.0
COPY . .
RUN pnpm install --frozen-lockfile && pnpm generate
CMD ["pnpm","dev"]
