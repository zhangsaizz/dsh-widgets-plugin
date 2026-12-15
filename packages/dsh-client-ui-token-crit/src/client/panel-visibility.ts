/**
 * Reactive visibility for token-crit's session-panel section.
 *
 * The "Widgets" manager page disables a floating widget without unloading its
 * plugin: it registers a negative-priority SHADOW entry under the same
 * `shell.overlay` id with registrant `widget-manager`. Docking in the card
 * container uses a shadow too, but under registrant `card-container` and keeps
 * the widget in use. The native session-panel section follows only the user's
 * explicit widget-manager choice, so docking never removes it.
 *
 * @module @dsh-plugins/client-ui-token-crit/client/panel-visibility
 */

import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type { HostObservable, StoredEntry } from '@deepseek-ai/dsh-client-ui-slots'

/** The floating widget's `shell.overlay` id. */
export const TOKEN_CRIT_WIDGET_ID = 'token-crit'

/** Registrant used by the widget manager's disable shadows. */
const WIDGET_MANAGER_REGISTRANT = 'widget-manager'

/**
 * Derive whether the native section should render from the overlay ledger.
 * @param entries - all live `shell.overlay` entries (`ctx.slots.entries`).
 * @returns false exactly while a widget-manager disable shadow exists for token-crit.
 */
export function isTokenCritSectionVisible(entries: readonly StoredEntry[]): boolean {
  return !entries.some((entry) =>
    entry.options.id === TOKEN_CRIT_WIDGET_ID
    && entry.registrant === WIDGET_MANAGER_REGISTRANT
    && (entry.options.priority ?? 0) < 0)
}

/**
 * Read token-crit's current visibility straight off the overlay ledger.
 * @param ctx - client context carrying the slot registry.
 */
export function isTokenCritSectionVisibleIn(ctx: ClientContext): boolean {
  return isTokenCritSectionVisible(ctx.slots.entries('shell.overlay'))
}

/**
 * Snapshot source injected as the section's `useVisible` selector hook. One
 * instance per client plugin apply; the subscription ends with the fiber.
 */
export class TokenCritSectionVisibility implements HostObservable<boolean> {
  private readonly listeners = new Set<() => void>()
  private readonly ctx: ClientContext
  private value: boolean

  /**
   * @param ctx - client context carrying the slot registry.
   */
  constructor(ctx: ClientContext) {
    this.ctx = ctx
    this.value = isTokenCritSectionVisibleIn(ctx)
    const stop = ctx.slots.subscribe('shell.overlay', () => { this.refresh() })
    ctx.effect(() => stop, 'token-crit: panel visibility ledger subscription')
  }

  /** `useSyncExternalStore` snapshot reader. */
  getSnapshot(): boolean {
    return this.value
  }

  /** `useSyncExternalStore` subscription side. */
  subscribe(fn: () => void): () => void {
    this.listeners.add(fn)
    return () => { this.listeners.delete(fn) }
  }

  /** Re-read the ledger and notify subscribers only when the value flips. */
  private refresh(): void {
    const next = isTokenCritSectionVisibleIn(this.ctx)
    if (next === this.value) return
    this.value = next
    for (const fn of [...this.listeners]) fn()
  }
}
