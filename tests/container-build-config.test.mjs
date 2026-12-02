import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const dockerfile = readFileSync(new URL("../Dockerfile", import.meta.url), "utf8");
const compose = readFileSync(new URL("../docker-compose.yml", import.meta.url), "utf8");
const previewScript = readFileSync(
	new URL("../scripts/preview-cloudflare.sh", import.meta.url),
	"utf8",
);
const productionCompose = readFileSync(
	new URL("../docker-compose.prod.yml", import.meta.url),
	"utf8",
);
const caddyfile = readFileSync(new URL("../Caddyfile", import.meta.url), "utf8");

test("container production defaults disable local preview exposure and require an API URL", () => {
	assert.match(dockerfile, /^ARG NEXT_PUBLIC_PONYO_API_BASE_URL$/m);
	assert.match(dockerfile, /^ARG NEXT_PUBLIC_ADMIN_PORTAL_HOST=admin\.byponyo\.com$/m);
	assert.match(dockerfile, /^ARG NEXT_PUBLIC_SUPPLIER_PORTAL_HOST=suppliers\.byponyo\.com$/m);
	assert.match(dockerfile, /^ARG PONYO_LOCAL_PREVIEW=false$/m);
	assert.match(dockerfile, /^ARG PONYO_DEV_API_PROXY=false$/m);
	assert.match(dockerfile, /^ARG PONYO_ALLOW_CLOUDFLARE_QUICK_TUNNEL=false$/m);
	assert.match(dockerfile, /RUN test -n "\$NEXT_PUBLIC_PONYO_API_BASE_URL"/);
});

test("local Compose explicitly enables its preview-only proxy and tunnel", () => {
	assert.match(compose, /NEXT_PUBLIC_PONYO_API_BASE_URL: \/ponyo-api/);
	assert.match(compose, /PONYO_LOCAL_PREVIEW: "true"/);
	assert.match(compose, /PONYO_DEV_API_PROXY: "true"/);
	assert.match(compose, /PONYO_ALLOW_CLOUDFLARE_QUICK_TUNNEL: "true"/);
});

test("Cloudflare dev preview syncs source without exposing local environment files", () => {
	assert.match(compose, /frontend-preview:\s*\n\s+profiles:\s*\n\s+- cloudflare-preview/);
	assert.match(compose, /target: development/);
	assert.match(compose, /NEXT_PUBLIC_PONYO_API_BASE_URL: \/ponyo-api/);
	assert.match(compose, /PONYO_ALLOW_CLOUDFLARE_QUICK_TUNNEL: "true"/);
	assert.match(compose, /PONYO_API_SERVER_BASE_URL: http:\/\/api:8000/);
	assert.match(compose, /path: \.\s*\n\s+target: \/app\s*\n\s+ignore:\s*\n\s+- \.git\/\s*\n\s+- \.env\*/);
	assert.match(compose, /cloudflare-preview:\s*\n\s+profiles:\s*\n\s+- cloudflare-preview/);
	assert.match(compose, /http:\/\/frontend-preview:3000/);
	assert.match(compose, /SSL_CERT_FILE: \/etc\/ssl\/certs\/ca-certificates\.crt/);
	assert.match(
		compose,
		/\/etc\/ssl\/certs\/ca-certificates\.crt:\/etc\/ssl\/certs\/ca-certificates\.crt:ro/,
	);
	assert.match(
		previewScript,
		/docker compose --profile cloudflare-preview up --build --watch --force-recreate frontend-preview cloudflare-preview/,
	);
	assert.match(previewScript, /https:\/\/\[\[:alnum:/);
	assert.match(previewScript, /\[Ff\]ailed\|\[Ee\]rror\|\[Ee\]xited/);
});

test("production Compose keeps app services private and disables preview features", () => {
	assert.match(productionCompose, /NEXT_PUBLIC_PONYO_API_BASE_URL: https:\/\/\$\{API_DOMAIN/);
	assert.match(productionCompose, /NEXT_PUBLIC_ADMIN_PORTAL_HOST: \$\{ADMIN_DOMAIN/);
	assert.match(productionCompose, /NEXT_PUBLIC_SUPPLIER_PORTAL_HOST: \$\{SUPPLIER_DOMAIN/);
	assert.match(productionCompose, /FRONTEND_ORIGINS: "https:\/\/\$\{SITE_DOMAIN.*\$\{ADMIN_DOMAIN.*\$\{SUPPLIER_DOMAIN/);
	assert.match(productionCompose, /PONYO_LOCAL_PREVIEW: "false"/);
	assert.match(productionCompose, /PONYO_DEV_API_PROXY: "false"/);
	assert.match(productionCompose, /PONYO_ALLOW_CLOUDFLARE_QUICK_TUNNEL: "false"/);
	assert.match(productionCompose, /"80:80"/);
	assert.match(productionCompose, /"443:443"/);
	assert.doesNotMatch(productionCompose, /"3000:3000"|"8000:8000"|"6379:6379"|"5000:5000"/);
	assert.doesNotMatch(productionCompose, /cloudflare\/cloudflared|app\.seed|POSTGRES_PASSWORD/);
	assert.match(productionCompose, /REDIS_URL: redis:\/\/redis:6379\/0/);
	assert.match(productionCompose, /env_file:\s*\n\s+- \.\/backend\/\.env\.prod/);
});

test("Caddy serves the configured storefront and API domains over automatic HTTPS", () => {
	assert.match(caddyfile, /\{\$SITE_DOMAIN\}/);
	assert.match(caddyfile, /www\.\{\$SITE_DOMAIN\}/);
	assert.match(caddyfile, /redir https:\/\/\{\$SITE_DOMAIN\}\{uri\} permanent/);
	assert.match(caddyfile, /\{\$ADMIN_DOMAIN\}/);
	assert.match(caddyfile, /\{\$SUPPLIER_DOMAIN\}/);
	assert.match(caddyfile, /\{\$API_DOMAIN\}/);
	assert.match(caddyfile, /reverse_proxy frontend:3000/);
	assert.match(caddyfile, /reverse_proxy api:8000/);
});
