FROM node:24-alpine AS builder

WORKDIR /app

RUN corepack enable pnpm && \
    corepack prepare pnpm@12.21.0 --activate

COPY package.json .
COPY pnpm-lock.yaml .
COPY pnpm-workspace.yaml ./
COPY patches ./patches

RUN apk add --no-cache git
RUN pnpm install --frozen-lockfile

COPY . .

RUN echo `git rev-parse --short=9 HEAD` > health.html && \
    echo "" >> .env && \
    echo "SENTRY_RELEASE_VERSION=dashboard@$(git rev-parse --short=9 HEAD)" >> .env && \
    pnpm build

FROM fholzer/nginx-brotli:v1.30.7

# Install bash
RUN apk add --no-cache bash shadow

RUN useradd -m -s /bin/bash devtron

COPY --from=builder /app/dist/ /usr/share/nginx/html
COPY ./nginx.conf /etc/nginx/nginx.conf
COPY ./nginx-default.conf /etc/nginx/conf.d/default.conf

WORKDIR /usr/share/nginx/html

COPY --from=builder /app/env.sh .
COPY --from=builder /app/.env .
COPY --from=builder /app/health.html .

RUN sed -i 's/\r$//' env.sh && \
    chown -R devtron:devtron /usr/share/nginx/html && \
    chmod +x env.sh

USER devtron

# Override the default ENTRYPOINT to allow shell scripting as fholzer/nginx-brotli has by-default entrypoint of nginx
ENTRYPOINT ["/bin/bash", "-c"]

CMD ["./env.sh && nginx -g 'daemon off;'"]