# ===== Stage 1: build =====
FROM node:20-alpine AS build
WORKDIR /build

# Cache deps
COPY package*.json ./
RUN npm install --no-audit --no-fund

# Build Angular
COPY . .
RUN npm run build

# ===== Stage 2: serve =====
FROM nginx:alpine
# Angular 19 outputs to dist/frontend/browser/
COPY --from=build /build/dist/frontend/browser /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
