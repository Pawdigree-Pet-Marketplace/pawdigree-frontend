# Pawdigree Frontend

Pawdigree is a pet marketplace that connects customers with pet vendors, listings, products, and pet-care services. This repository contains the customer-facing and vendor-facing single-page web application. The Django API is maintained separately in `pawdigree-backend`; the Admin Dashboard is not part of this frontend repository.

This README describes the frontend as it is currently implemented and is intended as a starting point for developers joining the project.

## Contents

- [Technology](#technology)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Project structure](#project-structure)
- [Application architecture](#application-architecture)
- [Routes and workspaces](#routes-and-workspaces)
- [API and authentication](#api-and-authentication)
- [Frontend conventions](#frontend-conventions)
- [Tests and quality checks](#tests-and-quality-checks)
- [Production build and Docker](#production-build-and-docker)

## Technology

- React 19 with TypeScript
- Vite 8 for local development and production builds
- React Router 7 for client-side routing
- Vitest, Testing Library, and jsdom for tests
- ESLint for linting
- Lucide React for interface icons

Use a Node.js version supported by the installed Vite release: `^20.19.0` or `>=22.12.0`. npm is used for package management; `package-lock.json` is committed, so use `npm ci` for a lockfile-based install.

## Getting started

1. Install Node.js and npm.
2. From the repository root, install dependencies:

   ```bash
   npm ci
   ```

3. Create a local environment file using [`.env.example`](.env.example):

   ```bash
   cp .env.example .env
   ```

   On Windows PowerShell, use `Copy-Item .env.example .env`.

4. Set `VITE_API_BASE_URL` to the backend origin reachable from your browser. For example, if the API is at `http://localhost:8000`, set that origin only; frontend services append `/api` themselves.
5. Start the Vite development server:

   ```bash
   npm run dev
   ```

Vite prints the local URL (normally `http://localhost:5173`). The app needs a reachable backend for API-backed pages. The Google client ID is only needed when working on Google sign-in.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Yes outside test mode | Backend origin, for example `http://localhost:8000`. Do not include the `/api` suffix. |
| `VITE_GOOGLE_CLIENT_ID` | Only for Google sign-in | OAuth client ID passed to the Google OAuth provider. |

Vite embeds `VITE_*` values into the client bundle at build time. They are public configuration, not a place for passwords, private keys, or other secrets. Keep local `.env` files out of commits.

## Project structure

```text
src/
  App.tsx                 Route table, lazy page imports, route guards
  main.tsx                React root and application-wide providers
  assets/                 Logos and static images
  components/             Shared UI, forms, navigation, and feature components
  context/                Cross-route state such as cart and comparison
  data/                   Static or fallback presentation data
  hooks/                  Reusable React hooks
  layouts/                Public, customer, vendor, and authentication shells
  pages/Customer/         Customer pages and page-level styles/tests
  pages/Vendor/           Vendor pages and page-level styles/tests
  services/               API clients, session helpers, and domain logic
  styles/                 Shared styles and global UI treatments
  test/                   Vitest setup and browser API mocks
  tests/                  Additional integration/component tests
  utils/                  Pure validation, formatting, and domain helpers
public/                   Files served directly by Vite
```

Most feature pages keep their page component, stylesheet, and tests together under `src/pages`. Reusable UI lives under `src/components`. Services should own API request/response handling rather than embedding endpoint details in unrelated components.

## Application architecture

`src/main.tsx` mounts the application inside React Strict Mode and BrowserRouter. Global providers include feedback notifications, Google OAuth, product comparison, and the shopping cart. `src/App.tsx` declares the public, customer, vendor, and authentication routes. Larger pages are generally loaded with `React.lazy` and displayed through a shared loading fallback.

The application has customer and vendor roles. Route authorization is handled by `ProtectedRoute`, which redirects unauthenticated users to the appropriate login and shows an access-denied page for the wrong role. Vendor business URLs are additionally wrapped in `VendorBusinessRoute`; it validates the requested business with the backend and supplies the selected business through `VendorBusinessContext`.

Customer and vendor experiences use separate layouts and navigation. `VendorLayout` combines the vendor sidebar, top bar, page header, and workspace content. The vendor sidebar adapts its navigation for the central vendor workspace or a selected business, including business-type-specific links.

## Routes and workspaces

Routes are declared in `src/App.tsx`. The main route families are:

| Route family | Purpose |
| --- | --- |
| `/`, `/pets`, `/services`, `/merchandise`, `/vendors` | Public marketplace browsing and vendor profiles |
| `/login`, `/registration`, `/forgot-password`, `/reset-password`, `/verify-email` | Customer authentication and account recovery |
| `/vendor/login`, `/vendor/register/*` | Vendor authentication and registration |
| `/customer/dashboard`, `/customer/orders`, `/customer/bookings`, `/customer/adoption` | Protected customer account, order, booking, and adoption workflows |
| `/vendor/dashboard` | Vendor-wide overview across the vendor’s businesses |
| `/vendor/wallet` | Consolidated vendor wallet across all businesses |
| `/vendor/business/:businessId/dashboard` | Dashboard for one validated vendor business |
| `/vendor/business/:businessId/wallet` | Wallet filtered to one validated vendor business |
| `/vendor/business/:businessId/...` | Business-scoped profile, listings, orders, services, documents, and notifications |

The vendor-wide dashboard and the business dashboard have different scopes. Business pages must use the selected business context and its ID when calling business-specific APIs. For the wallet, the consolidated page omits the business filter; the business wallet page passes the selected business ID to the existing wallet API. The server remains the source of wallet balances and withdrawal eligibility.

## API and authentication

### API base and request clients

`src/services/api.ts` exports `apiRequest` for common JSON requests. It prefixes endpoint paths with `${VITE_API_BASE_URL}/api`, sets the JSON content type, handles `204 No Content`, and converts API error responses into readable errors.

Authenticated customer and vendor requests use `customerAuthenticatedFetch` and `vendorAuthenticatedFetch`. These clients attach a bearer access token, retry once after refreshing an expired token, and clear the session if refresh fails or the retry is still unauthorized. Use the role-appropriate client for protected endpoints. Public read caching is implemented in `publicGetCache` and is cleared after successful mutations.

`src/services/auth/authStorage.ts` owns session token and role access. `ProtectedRoute` should be used for routes that require a customer or vendor session; do not add role checks that bypass this route-level authorization.

### Feature services

Services are grouped by feature where useful. Examples include `vendorDashboardApi.ts`, `vendorOrdersApi.ts`, `vendorNotificationsApi.ts`, `vendorSupportApi.ts`, `payments/paymentApi.ts`, `cart/cartApi.ts`, and the public business, service, merchandise, and pet API clients. Prefer extending the relevant service and its tests when adding an endpoint integration.

### Vendor wallet API

The wallet UI is implemented by `VendorWalletPanel` and the request wrappers in `src/services/vendorWalletApi.ts`. It uses vendor endpoints only:

| Operation | Endpoint |
| --- | --- |
| Balance summary | `GET /api/vendor/wallet/` |
| Transaction history | `GET /api/vendor/wallet/transactions/` |
| Payout methods | `GET` and `POST /api/vendor/wallet/payout-methods/` |
| One payout method | `PATCH` and `DELETE /api/vendor/wallet/payout-methods/:id/` |
| Withdrawal history and request | `GET` and `POST /api/vendor/wallet/withdrawals/` |
| One withdrawal | `GET /api/vendor/wallet/withdrawals/:id/` |

The optional `business` query parameter scopes balance, transaction, and withdrawal results to a business the authenticated vendor owns. Without it, wallet balances and history are consolidated across the vendor’s businesses. Transaction history supports `entry_type`, `status`, `page`, and `page_size`; the UI fetches ten entries per page. Withdrawal creation includes its selected business, amount, and optional saved payout method ID. The UI displays only masked payout account details and uses server responses for configured minimums, balance checks, and open-request restrictions.

## Frontend conventions

- Keep endpoint and response mapping code in `src/services`.
- For API-backed pages, represent loading, empty, and error states explicitly; avoid showing dashboard sales or revenue as a wallet balance.
- Treat business IDs from route parameters as untrusted until `VendorBusinessRoute` validates them. Use `vendorBusinessPath` when creating links that must remain inside a business workspace.
- Follow the current Pawdigree styling: teal `#216C68`, coral `#FB8665` used sparingly, ink `#2C302F`, sand `#F3F0EA`, and paper `#FBFAF7`. Fredoka is used for display headings; Nunito is the main body font, with some legacy Inter/Poppins treatments still present.
- Keep responsive behavior and keyboard-accessible labels, buttons, and navigation states when changing shared components.
- Avoid adding frontend calculations for values owned by the backend, especially financial balances, permissions, and payout eligibility.

## Tests and quality checks

Tests use Vitest with jsdom, Testing Library, and jest-dom. Global test setup and shared browser API mocks live in `src/test/setup.ts`. Most feature tests are colocated with the feature using a `.test.ts` or `.test.tsx` suffix.

Run the checks from the repository root:

```bash
npm test                         # Run the test suite
npm test -- --run src/App.test.tsx  # Run a focused test file once
npm run typecheck                # Type-check app and Vite configuration
npm run lint                     # Run ESLint
npm run build                    # Type-check and create the production bundle
```

`npm run preview` serves the built `dist/` directory locally. For changes to routes or shared navigation, update the route and navigation tests as well as the page tests.

## Production build and Docker

The production build is a static Vite bundle in `dist/`. The included Dockerfile builds the bundle with Node 22 and serves it with Nginx. Nginx falls back to `index.html` for client-side routes and gives fingerprinted assets a long cache lifetime.

Build the image with the backend origin and optional Google client ID supplied at build time:

```bash
docker build \
  --build-arg VITE_API_BASE_URL=https://api.example.com \
  --build-arg VITE_GOOGLE_CLIENT_ID=your-public-client-id \
  -t pawdigree-frontend .
```

Run it locally with:

```bash
docker run --rm -p 8080:80 pawdigree-frontend
```

Open `http://localhost:8080`. Because Vite embeds configuration during the build, changing the API origin requires rebuilding the image.
