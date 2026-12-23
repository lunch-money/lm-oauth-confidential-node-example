# Lunch Money confidential OAuth example for Node.js

This repository is a focused reference for developers building a **confidential, server-side web client** in Node.js and TypeScript. It demonstrates one walkthrough end to end: register a Lunch Money OAuth client, authorize it with state and S256 PKCE, call `GET /v2/me`, optionally rotate tokens, revoke access, verify that the old access token fails, and reset the local demonstration.

The browser never receives the client secret, PKCE verifier, authorization code exchange, access token, or refresh token. Register `me:read` for the minimal path; optionally register `offline_access` at the same time to enable the refresh step. [`openid-client`](https://github.com/panva/openid-client) handles the OAuth protocol, and the official [`@lunch-money/lunch-money-js-v2`](https://github.com/lunch-money/lunch-money-js-v2) SDK makes the authenticated `/v2/me` API call. The small integration developers should study is in [`src/oauth/`](src/oauth/README.md); Hono and the static React server-rendered interface are replaceable scaffolding. No React runtime is sent to the browser.

> This is a teaching sample, not a production-ready application. Its fixed demo user and in-memory stores provide neither real authentication nor durable multi-user isolation. It does demonstrate browser-session binding, finite one-time attempts, and CSRF-protected forms.

This is a confidential client. Its trusted server keeps the client secret, performs the authorization-code exchange, and owns the OAuth credentials. If your installed application performs the exchange itself without a client secret, use the [native Expo sample](https://github.com/lunch-money/lm-oauth-native-expo-example). A responsive UI does not decide the client type—the credential boundary does.

## Is this the right sample for my application?

Use this confidential-client sample when:

- your application has a backend server you control;
- that server can keep a client secret and OAuth credentials away from browsers and installed applications;
- the server performs the OAuth code exchange and Lunch Money API calls; and
- your application has, or will have, its own server-side user authentication.

Use a native/public-client sample instead when:

- your application is installed directly on a phone or computer;
- there is no trusted application server that can hold a client secret;
- credentials must be stored with platform facilities such as Keychain or Android Keystore; and
- the installed application performs OAuth with PKCE and without a client secret.

A responsive interface does not determine the OAuth client type. A responsive web application backed by a trusted server can be a confidential client. A browser-only single-page application cannot safely contain a client secret.

> [!NOTE]
> You can install, build, test, and study this repository without Lunch Money OAuth access. The automated tests use mocked Lunch Money responses. Completing the real walkthrough requires a registered OAuth client.

## Run the sample with your OAuth client

[`docs/WALKTHROUGH.md`](docs/WALKTHROUGH.md) is the canonical first-run guide. It walks through registering a confidential client, configuring the sample, authorizing a real Lunch Money budgeting account, calling `/v2/me`, optionally testing refresh, revoking access, and starting again.

Begin by cloning and building the sample:

```sh
git clone https://github.com/lunch-money/lm-oauth-confidential-node-example.git
cd lm-oauth-confidential-node-example
npm ci
npm run build
```

Use Node.js 20 or newer and npm 11.6.2. Then continue with [Register a confidential client](docs/WALKTHROUGH.md#2-register-a-confidential-client). Keep the sample local: it has a fixed demo identity and stores sessions and credentials only in memory.

### Load settings from a `.env` file

The walkthrough configures the process with `export` commands. As an equivalent local option, copy [`env.example`](env.example) to `.env` in the repository root and replace the client ID, client secret, and redirect URI placeholders. Then run `npm run dev`.

The optional `LUNCH_MONEY_OAUTH_BASE_URL` defaults to `https://api.lunchmoney.app` for OAuth discovery. `LUNCH_MONEY_API_BASE_URL` defaults to `https://api.lunchmoney.dev` for v2 API calls. Leave both unset for production. For testing, set each origin you need to override. If you used one API override for both services, set both variables explicitly, even when the origins match. See [Configure the local process](docs/WALKTHROUGH.md#3-configure-the-local-process) for an example.

On startup, the sample uses [dotenv](https://github.com/motdotla/dotenv) to load that `.env` file when it exists. Variables already set in the shell are left unchanged, so the walkthrough's exports still take effect if both are present.

Do not commit `.env`. Git already ignores it. Keep the client secret out of screenshots, logs, support requests, and shared shell history. [`env.example`](env.example) contains placeholders only.

`PORT` defaults to `4002`. If you omit `SESSION_SECRET`, the sample generates a cookie-signing secret at startup.

## How credentials stay with the right application user

Before redirecting to Lunch Money, an application must remember which signed-in application user started authorization and which browser session made the request. When Lunch Money redirects back, the callback must match both saved values. After exchange, a complete `/v2/me` response identifies the Lunch Money user and budget. The application stores credentials under `(applicationUserId, lunchMoneyUserId, accountId)`; callback parameters and form fields never decide who owns them.

The sample represents its one application user as `local-demo-user`. A real application replaces it with an application-specific ID obtained from its authenticated server-side session. That ID should not be an email address or other personally identifiable information.

Each authorization attempt works once and expires after five minutes. That duration is a choice made by this sample, not a Lunch Money token lifetime. The [`CredentialStore`](src/oauth/tokens.ts) shows where an application supplies secure credential storage. The included implementation keeps everything in memory. A production application must encrypt saved credentials, keep each user's credentials separate, replace all values from a token response together, and remove credentials when access ends.

## What `openid-client` does—and does not do

It handles the OAuth protocol details: discovering Lunch Money's OAuth endpoints, creating state and PKCE values, building the authorization URL, checking the callback, exchanging the code, refreshing credentials, and revoking them.

Your application still has to authenticate its users, remember who started each connection, protect browser sessions and forms, save credentials for the right user, prevent two refreshes from using the same token at once, save replacement tokens together, and keep secrets out of browser responses and logs. The deeper responsibilities are documented in [SECURITY.md](SECURITY.md) and [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md).

## Code map and reading order

Read [`src/oauth/README.md`](src/oauth/README.md), then these files in order:

1. [`types.ts`](src/oauth/types.ts) — identity, attempt, credential, and protocol types.
2. [`configuration.ts`](src/oauth/configuration.ts) — discovery and the `openid-client` adapter.
3. [`authorization.ts`](src/oauth/authorization.ts) — state/PKCE start, finite lifetime, and user/session binding.
4. [`callback.ts`](src/oauth/callback.ts) — one-time callback consumption, user/session validation, code exchange, and credential ownership.
5. [`tokens.ts`](src/oauth/tokens.ts) — the replaceable `CredentialStore` boundary.
6. [`lunch-money-api.ts`](src/oauth/lunch-money-api.ts) — the official SDK's server-side `/v2/me` request and defensive handling for incomplete responses.
7. [`refresh.ts`](src/oauth/refresh.ts) — refreshing one connection at a time and saving every replacement value together.
8. [`revocation.ts`](src/oauth/revocation.ts) — revoking access, confirming the old token fails, and then deleting local credentials.
9. [`errors.ts`](src/oauth/errors.ts) — safe browser and log errors.

The executable documentation is in [`tests/oauth/`](tests/oauth/). Framework, cookies, sessions, pages, and startup live in [`src/scaffolding/`](src/scaffolding/README.md).

## Non-goals and intentionally omitted behavior

There is no native/Expo flow, backend-assisted mobile handoff, generic API explorer, production deployment recipe, application login, persistent database, background refresh scheduler, or token logger. Refresh is an optional step in the same walkthrough, not a second application. The in-memory store loses everything on restart, does not encrypt credentials, and is not shared by multiple server processes. Replace it before using this code in production.

## Validation and production adaptation

Run `npm run check` for formatting, lint, typechecking, tests, and a production TypeScript build. Also see [ARCHITECTURE.md](ARCHITECTURE.md), [SECURITY.md](SECURITY.md), and [PRODUCTION_CHECKLIST.md](PRODUCTION_CHECKLIST.md).

Public materials: [Lunch Money developer getting started](https://lunchmoney.dev/getting-started) and the [v2 API overview](https://lunchmoney.dev/v2/overview). Register the OAuth client in the environment whose authorization server you plan to use. Choose a v2 API origin that accepts its access tokens.

## Get help

For questions about this sample or Lunch Money's developer platform, email [dev-support@lunchmoney.app](mailto:dev-support@lunchmoney.app) or ask in the [developers channel on Discord](https://discord.com/channels/842337014556262411/1134594318414389258). [Join the Lunch Money Discord](https://lunchmoney.app/discord) if you are not already a member.

Send potential security concerns privately to [dev-support@lunchmoney.app](mailto:dev-support@lunchmoney.app), not to Discord or a public GitHub issue. Never include live credentials or personal financial data in a report.

This project is maintained by Lunch Money and licensed under the [MIT License](LICENSE).
