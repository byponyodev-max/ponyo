# Ponyo storefront preview

A responsive Next.js storefront and FastAPI backend in one repository. The provided `src/ponyo-shopify` theme is a **visual reference**; Shopify is not the runtime backend. The storefront still runs in local preview mode without AWS or Stripe credentials. Backend endpoints, local services, and AWS foundation are in [backend/README.md](backend/README.md) and [infra/terraform/README.md](infra/terraform/README.md).

## Run locally

- Node.js 24+ (`.nvmrc` pins 24.16.0)
- npm

Run the full local stack (optimized Next.js storefront, FastAPI API, PostgreSQL, and Redis) from the repository root with `docker compose up --build -d`. Open http://localhost:3000 on the development computer; the API docs are at http://localhost:8000/docs. Compose also starts a Cloudflare Quick Tunnel; get its temporary public HTTPS URL with `docker compose logs tunnel` and open that URL on your phone. Do not use `localhost` on the phone: it points to the phone itself. The storefront proxies API calls through the same origin. Rebuild the frontend after changing frontend source with `docker compose up --build -d frontend`. The tunnel URL changes when the tunnel is recreated and publicly exposes this local preview; stop it with `docker compose stop tunnel` when finished. The API container runs migrations and seeds the development catalog on startup. Stop the stack with `docker compose down`; this keeps database data in its named volume. Use `docker compose down -v` only when you also want to delete that local data.

For a Cloudflare preview with hot reload and a clean terminal showing just the link and errors, run this in the WSL terminal from the repository root:

```sh
./scripts/preview-cloudflare.sh
```

This builds the preview image from the current workspace, starts a separate Next.js development server at http://localhost:3001, and recreates the temporary public Cloudflare tunnel so its fresh URL is printed on every run. The script filters routine container logs but keeps the URL and errors visible, and stays open to sync source changes for Fast Refresh. Run it directly rather than through npm so WSL uses its own Docker CLI. Stop the preview with `Ctrl+C`, or run `docker compose --profile cloudflare-preview stop frontend-preview cloudflare-preview`. The Cloudflare container uses WSL's CA bundle read-only to validate TLS; keep certificate verification enabled. The preview uses the local API and seeded development data, not production services. Quick Tunnel links are public to anyone who has the URL; do not enter real customer data or secrets, and share the link only with intended reviewers.

To run only the storefront without Docker, install dependencies and start it with `npm run dev`. Open http://localhost:3000. No environment variables are required for preview mode.

Optional backend connection: start the local backend from [backend/README.md](backend/README.md), then copy the root `.env.example` to `.env.local` and set `NEXT_PUBLIC_PONYO_API_BASE_URL` to `http://localhost:8000`. All storefront imagery is served from Ponyo's local [public/images](public/images) assets, including the 16 catalog/reference photos in [public/images/catalog](public/images/catalog). Runtime translations and styles are also app-owned under `src/locales` and `src/app`; `src/ponyo-shopify` is read-only design reference only. The frontend contract is documented in [docs/backend-api-contract.md](docs/backend-api-contract.md). Never add AWS, database, supplier, or payment secrets to the frontend or to a `NEXT_PUBLIC_` variable.

For a deployment Docker image, set `NEXT_PUBLIC_PONYO_API_BASE_URL` to the deployed API origin at build time. The Dockerfile disables the local-preview rewrite and Cloudflare tunnel allowance by default; `docker-compose.yml` explicitly enables them only for the local preview stack.

## Main routes

- `/` — responsive homepage, animated stats, merchandising shelves, category rails, size guide, and newsletter preview.
- `/collections/[slug]` and `/shop` — responsive collection banner, filters, sorting, and product cards.
- `/products/[slug]` — product gallery and purchase preview.
- `/account/login`, `/account/register`, `/account/forgot-password`, and `/orders` — account/order screens; they use local preview behavior until the API is configured.
- `/admin-portal` — role-protected marketplace operations for products, shipping destinations, reservations/interests, orders, and admin accounts.
- `/cart`, `/checkout`, and `/wishlist` — browser-local interaction previews; configured checkout redirects to the backend-provided hosted payment session.
- `/blogs/news` — Plush Journal landing page.
- `/pages/about`, `/pages/faq`, `/pages/contact`, `/pages/domina-xl`, `/rare-alerts` — storefront information and Rare Alerts signup pages.

All UI changes should be compared against the Liquid/theme files in `src/ponyo-shopify`; treat that folder as read-only reference. The FastAPI backend now implements catalog, account/session, order history, checkout session, Stripe webhook, newsletter, and contact APIs. Real fulfillment queues, supplier integrations, email delivery, S3 upload/signing, and production AWS rollout still require configuration and additional work before accepting real payments.

## Validate

Run `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build`.