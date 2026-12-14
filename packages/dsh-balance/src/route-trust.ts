/**
 * Admission policy for this plugin's raw `/_dsh/*` Host routes.
 *
 * Harness 0.2.1 fenced `/api`, the app index and `/connect` with browser
 * authentication, but a plugin's own `webServer` routes were outside that
 * fence; this module used to close the gap from inside each handler by calling
 * `ctx.connection.requestRejection()` for every non-loopback authority.
 *
 * Harness 0.3.0 moved admission into the WebServer itself: every
 * registration carries `auth` (a fixed policy or a synchronous selector) and
 * the default is `required`, so the server admits the request — or answers 401
 * — before the handler runs. `requestRejection()` is gone, and a handler-side
 * gate would now be dead code at best and a TypeError at worst.
 *
 * The split this module expresses is unchanged: a loopback authority without a
 * reverse-proxy forwarding marker keeps the "same machine, no browser session"
 * behaviour — the local shell, the standalone desktop widget page
 * (`tauri://localhost` → 127.0.0.1, which has no browser session cookie) and
 * development probes. Every other authority is declared `required`: a LAN /
 * `--trusted-host` / reverse-proxy deployment must present the browser session
 * that the harness's own `/api` route demands. A proxy that rewrites `Host` to
 * the loopback authority is not trusted implicitly: it still adds
 * `X-Forwarded-*` (or `Forwarded`), so those markers force `required`.
 *
 * The harness applies its Host/Origin fence to `anonymous` routes as well, so
 * an unfamiliar authority is refused (403) even on the loopback policy.
 *
 * Keep this file byte-identical in every package that publishes a raw
 * `/_dsh/*` route; `scripts/build.mjs` asserts the copies stay in sync.
 *
 * @module route-trust
 */

/** Request headers as the harness hands them to a policy selector. */
type RouteHeaders = Headers | Readonly<Record<string, string | readonly string[] | undefined>>

/** The slice of a `WebAuthRequest` this policy reads. */
export interface RouteAdmissionRequest {
  readonly headers: RouteHeaders
}

/** What this module decides: public loopback access, or the browser session. */
export type RouteAuthPolicy = 'anonymous' | 'required'

/** Authorities that mean "same machine, no browser session": any port. */
const LOOPBACK_HOSTNAMES = new Set(['127.0.0.1', 'localhost', '::1'])

/** Headers a reverse proxy adds when it forwards traffic to this listener. */
const FORWARDING_HEADERS = [
  'forwarded',
  'x-forwarded-for',
  'x-forwarded-host',
  'x-forwarded-proto',
  'x-real-ip',
] as const

/** One header value, accepting both Fetch `Headers` and Node's header record. */
function headerValue(headers: RouteHeaders, name: string): string | undefined {
  if (headers instanceof Headers) return headers.get(name) ?? undefined
  const value = headers[name]
  if (value === undefined) return undefined
  return typeof value === 'string' ? value : value.join(', ')
}

/** Hostname of a request `Host` header, or undefined when it is not a valid authority. */
export function requestHostname(host: string | undefined): string | undefined {
  if (host === undefined || host === '') return undefined
  try {
    // WHATWG URL normalizes `host:port`, bracketed IPv6, octal/zero-padded IPv4
    // and case. Trailing dots are stripped by hand: WHATWG keeps them, so
    // `localhost.` would otherwise miss the loopback set.
    return new URL(`http://${host}`).hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '').toLowerCase()
  } catch {
    return undefined
  }
}

/** Whether a request authority is a loopback host (any port). */
export function isLoopbackHost(host: string | undefined): boolean {
  const name = requestHostname(host)
  return name !== undefined && LOOPBACK_HOSTNAMES.has(name)
}

/** Whether the request was forwarded by a reverse proxy (loopback Host can lie). */
function hasForwardingMarker(headers: RouteHeaders): boolean {
  for (const name of FORWARDING_HEADERS) {
    const value = headerValue(headers, name)
    if (value !== undefined && value.length > 0) return true
  }
  return false
}

/**
 * Admission policy for one route request: `anonymous` for the local shell,
 * `required` for any other authority or a forwarded request.
 */
export function routeAuth(request: RouteAdmissionRequest): RouteAuthPolicy {
  return isLoopbackHost(headerValue(request.headers, 'host')) && !hasForwardingMarker(request.headers)
    ? 'anonymous'
    : 'required'
}
