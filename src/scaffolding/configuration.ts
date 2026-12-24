import { randomBytes } from 'node:crypto'
import { z, ZodError } from 'zod'
import type { OAuthConfiguration } from '../oauth/configuration.js'

const lunchMoneyOrigin = z
  .string()
  .url()
  .transform((value) => value.replace(/\/+$/, ''))
  .refine(
    (value) => {
      const url = new URL(value)
      return (
        url.protocol === 'https:' ||
        (url.protocol === 'http:' &&
          ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
      )
    },
    {
      message: 'must use HTTPS or a loopback HTTP origin',
    },
  )
  .refine((value) => new URL(value).origin === value, {
    message: 'must be an origin without a path, query, or fragment',
  })

export const DEFAULT_API_BASE_URL = 'https://api.lunchmoney.dev'
export const DEFAULT_OAUTH_BASE_URL = 'https://api.lunchmoney.app'

const schema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  OAUTH_CLIENT_ID: z.string().min(1),
  OAUTH_CLIENT_SECRET: z.string().min(1),
  OAUTH_REDIRECT_URI: z.string().url(),
  LUNCH_MONEY_API_BASE_URL: lunchMoneyOrigin.default(DEFAULT_API_BASE_URL),
  LUNCH_MONEY_OAUTH_BASE_URL: lunchMoneyOrigin.default(DEFAULT_OAUTH_BASE_URL),
  SESSION_SECRET: z.string().min(32).optional(),
  PORT: z.coerce.number().int().positive().default(4002),
})

export interface ApplicationConfiguration {
  readonly nodeEnv: 'development' | 'production' | 'test'
  readonly oauth: OAuthConfiguration
  readonly port: number
  readonly sessionSecret: string
}

/**
 * Call once while starting the confidential server. The application must
 * supply its registered client ID, client secret, and exact redirect URI. The
 * Lunch Money OAuth issuer and API origin default independently to production.
 * Each can be overridden for testing. The client secret and session secret must
 * stay on the server and out of logs. The sample generates a local session
 * secret at startup when one is omitted.
 */
export function loadConfiguration(
  environment: NodeJS.ProcessEnv = process.env,
): ApplicationConfiguration {
  const value = schema.parse(environment)
  const apiBaseUrl = new URL(value.LUNCH_MONEY_API_BASE_URL)
  return {
    nodeEnv: value.NODE_ENV,
    oauth: {
      issuer: new URL(value.LUNCH_MONEY_OAUTH_BASE_URL),
      clientId: value.OAUTH_CLIENT_ID,
      clientSecret: value.OAUTH_CLIENT_SECRET,
      redirectUri: value.OAUTH_REDIRECT_URI,
      meEndpoint: new URL('/v2/me', apiBaseUrl),
    },
    port: value.PORT,
    // The sample's sessions and credentials are already cleared on restart, so a
    // fresh signing secret is the safest zero-configuration local default.
    // Production applications must provide a strong value that remains stable
    // across restarts; it must not rotate for each OAuth authorization.
    sessionSecret:
      value.SESSION_SECRET ?? randomBytes(32).toString('base64url'),
  }
}

/**
 * Turns a startup configuration error into a message a developer can act on.
 * It names the settings that need attention without returning their submitted
 * values, the OAuth client secret, or the session-signing secret.
 */
export function safeConfigurationError(error: unknown): string {
  if (!(error instanceof ZodError))
    return 'OAuth discovery or server startup failed.'
  const names = [
    ...new Set(
      error.issues.map((issue) => String(issue.path[0] ?? 'configuration')),
    ),
  ]
  const originDetails = error.issues
    .filter(
      ({ path }) =>
        path[0] === 'LUNCH_MONEY_API_BASE_URL' ||
        path[0] === 'LUNCH_MONEY_OAUTH_BASE_URL',
    )
    .map(({ path, message }) => `${path[0]} ${message}.`)
  return [
    `Invalid or missing configuration: ${names.join(', ')}.`,
    ...originDetails,
  ].join(' ')
}
