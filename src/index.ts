// Load a repository-root `.env` file when present. Existing process environment wins.
import 'dotenv/config'
import { ClientError } from 'openid-client'
import { createOpenIdClient } from './oauth/index.js'
import {
  loadConfiguration,
  safeConfigurationError,
} from './scaffolding/configuration.js'
import { createApp } from './scaffolding/http/app.js'
import { startServer } from './scaffolding/http/server.js'

async function start(): Promise<void> {
  let configuration
  try {
    configuration = loadConfiguration()
  } catch (error) {
    // When startup settings are invalid, name only the affected settings so
    // rejected secrets or private URLs cannot enter logs.
    console.error(`Startup failed: ${safeConfigurationError(error)}`)
    process.exitCode = 1
    return
  }

  let protocol
  try {
    protocol = await createOpenIdClient(configuration.oauth)
  } catch (error) {
    // Use fixed messages so upstream metadata and configured values stay out of logs.
    const issuerMismatch =
      error instanceof ClientError &&
      error.code === 'OAUTH_JSON_ATTRIBUTE_COMPARISON_FAILED'
    console.error(
      issuerMismatch
        ? 'Startup failed: OAuth discovery returned a different issuer. Check LUNCH_MONEY_OAUTH_BASE_URL against the issuer advertised by discovery.'
        : 'Startup failed: OAuth discovery failed. Check LUNCH_MONEY_OAUTH_BASE_URL and confirm that Node can reach /.well-known/oauth-authorization-server on the OAuth issuer.',
    )
    process.exitCode = 1
    return
  }

  try {
    startServer(createApp(configuration, protocol), configuration.port)
  } catch {
    console.error(
      'Startup failed: the local HTTP server could not start. Check PORT and confirm that it is available.',
    )
    process.exitCode = 1
  }
}

await start()
