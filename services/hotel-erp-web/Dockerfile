FROM node:22-alpine AS build
WORKDIR /app

COPY services/hotel-erp-web/package*.json ./
RUN npm ci

COPY services/hotel-erp-web/ ./
ARG VITE_USE_MOCK_API=false
ENV VITE_USE_MOCK_API=${VITE_USE_MOCK_API}
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
