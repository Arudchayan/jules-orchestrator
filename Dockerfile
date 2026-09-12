FROM node:20-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# DATABASE_URL, the Supabase client vars, and the encryption key are required
# at build time by env validation; dummies are fine because nothing connects
# during static generation. Do NOT set SKIP_ENV_VALIDATION here: the build
# must prove validation passes, and the runtime stage must fail fast on
# missing secrets instead of booting half-configured.
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
ENV NEXT_PUBLIC_SUPABASE_URL="http://localhost:54321"
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY="build-placeholder"
ENV INTEGRATION_CONFIG_ENCRYPTION_KEY="build-placeholder-key"
RUN npx next build

FROM base AS runtime
ENV NODE_ENV=production
ENV NPM_CONFIG_UPDATE_NOTIFIER=false
RUN addgroup -S nodejs && adduser -S nextjs -G nodejs
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/next.config.ts ./next.config.ts
COPY --from=build /app/prisma ./prisma
# Drop build-only tooling from the runtime image.
RUN npm prune --omit=dev \
  && chown -R nextjs:nodejs /app
USER nextjs
EXPOSE 3000
CMD ["npm", "start"]
