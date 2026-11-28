# Next.js вэб аппын Docker image (output: "standalone").
#
# Build хийхэд backend асаалттай байх ёстой: каталогийн хуудсууд build үед
# prerender хийгдэж ('use cache'), өгөгдлийг API_URL-аас татна.
#
#   docker build --build-arg API_URL=http://host.docker.internal:8080 -t onlineshop-web .
#   docker run -p 3000:3000 -e API_URL=http://host.docker.internal:8080 onlineshop-web

# --- 1-р шат: хамаарлууд ---
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# --- 2-р шат: build ---
FROM node:22-alpine AS build
WORKDIR /app
ARG API_URL=http://host.docker.internal:8080
ENV API_URL=$API_URL
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# --- 3-р шат: ажиллуулах (зөвхөн standalone гаралт, жижиг image) ---
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

# standalone: server.js + зөвхөн хэрэгтэй node_modules. Статик файлуудыг тусад нь хуулна.
COPY --from=build --chown=nextjs:nodejs /app/public ./public
COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
