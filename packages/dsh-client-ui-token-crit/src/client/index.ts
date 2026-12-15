/**
 * Token crit meter plugin, browser half. It contributes:
 *
 *  - the floating TokenCritWidget to `shell.overlay`;
 *  - its compact card to the card container's `widgets.card` seat;
 *  - an optional status row to `shell.bottom`;
 *  - a native section to the official session panel
 *    (`conversation.session.panel.section`, harness 0.3.0), showing this
 *    session's cumulative usage, context estimate and cache hit rate.
 *
 * All four surfaces read the session's token projections reactively — no Host
 * RPC and no polling. The panel section builds on the 0.3.0 slot and locale
 * services; the package's peer baseline is ^0.3.0-rc.2.
 *
 * @module @dsh-plugins/client-ui-token-crit/client
 */

import type { Context as ClientContext } from '@deepseek-ai/cordis'
// Type-only: pulls the shell.overlay SlotMap merge from ui-layout.
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
// Type-only: pulls the `ctx.slots` (SlotRegistry) Context merge from ui-renderer.
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
// Type-only: pulls the locale plugin's Context merge (ctx.locale).
import type {} from '@deepseek-ai/dsh-client-locale/client'
// Type-only: pulls the official session panel's SlotMap merge.
import type {} from '@deepseek-ai/dsh-client-ui-session-panel/client'
// Type-only: pulls the `widgets.card` SlotMap merge the card registration
// below type-checks against (declared by the card container).
import type {} from '@dsh-plugins/client-ui-card-container/client'
import { TokenCritWidget } from './TokenCritWidget.tsx'
import type { TokenCritInject } from './TokenCritWidget.tsx'
import { BottomMeter } from './BottomMeter.tsx'
import { CardContainerAvailability } from './container-dock.ts'
import { TokenCritCard } from './cards.tsx'
import { en, zh } from './locales.ts'
import { TokenCritSectionVisibility } from './panel-visibility.ts'
import { SessionPanelSection } from './SessionPanelSection.tsx'
import type { TokenCritPanelInject } from './SessionPanelSection.tsx'

// Type surface, mirroring the sibling widget packages (balance /
// session-monitor both re-export their inject + widget-props types).
export type { TokenCritInject, TokenCritWidgetProps } from './TokenCritWidget.tsx'
export type { BottomMeterProps } from './BottomMeter.tsx'
export type { TokenCritPanelInject, TokenCritPanelProps } from './SessionPanelSection.tsx'

/** Dictionary namespace owned by the session-panel section. */
const PANEL_NS = 'token-crit-panel'

/** Required services: the slot registry and the locale service. */
export const inject = ['slots', 'locale']

/**
 * Client plugin body: the floating token counter + its compact card view.
 * @param ctx - client root context.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(PANEL_NS, { zh, en }), 'token-crit: panel dictionaries')
  const t = ctx.locale.bind(PANEL_NS)

  // Whether the card container can currently receive this widget: the quick-dock
  // button on the badge is only rendered while it can (the dock request is a
  // silent no-op when the container is absent or closed on the manager page).
  // One instance per apply; its ledger subscription lives in this fiber.
  const cardContainer = new CardContainerAvailability(ctx)
  // Whether the user has switched the floating widget off on the Widgets
  // manager page. Docking uses another registrant's shadow and does not hide
  // the native panel section.
  const visibility = new TokenCritSectionVisibility(ctx)

  ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'token-crit',
    order: 50,
    // The card container resolves a widget's tray/card name from its overlay
    // label first. The floating widget predates the locale service (its panel
    // section has its own namespace), so this small thunk keeps its label in
    // sync with the page language.
    label: () => document.documentElement.lang === 'zh' ? 'Token 暴击' : 'Token crit',
    inject: (): TokenCritInject => ({ hooks: { cardContainer } }),
  }, TokenCritWidget))

  // Own compact card in the card container's grid. Registered at priority 0:
  // the container registers no built-in cards, so this is the sole card for
  // the token-crit id (unregistered widgets fall back to a placeholder).
  // `locale: 'card-container'` reuses the card container's shared stat labels.
  ctx.slots.inject('widgets.card', () => ctx.slots.register({
    name: 'widgets.card',
    id: 'token-crit',
    order: 50,
    priority: 0,
    locale: 'card-container',
  }, TokenCritCard))

  // Root-scope `shell.bottom` status bar (harness 0.2.1): full-width token usage
  // for the current session. It renders null while the badge's `bottomBar`
  // option is off (default) or no session is selected, so the row reserves no
  // height. `priority: 1` is deliberate: `shell.bottom` is a SINGLE slot and the
  // official experimental inspector registers the same cell at the default
  // priority 0 — a second registration at 0 throws, while 1 lets the inspector
  // own the row when that bundle is present and this bar render otherwise.
  ctx.slots.inject('shell.bottom', () => ctx.slots.register({
    name: 'shell.bottom',
    priority: 1,
  }, BottomMeter))

  // Native session panel (harness 0.3.0). `order: 110` places the section
  // after the built-in Environment (0) and Forge (100) sections. The panel
  // renders the title from this label; when the component returns null (no
  // usage yet or the widget is disabled), the official panel hides the title
  // and reserves no space for the section.
  ctx.slots.inject('conversation.session.panel.section', () => ctx.slots.register({
    name: 'conversation.session.panel.section',
    id: 'token-crit-usage',
    order: 110,
    label: () => t('sectionTitle'),
    locale: PANEL_NS,
    inject: (): TokenCritPanelInject => ({ hooks: { visible: visibility } }),
  }, SessionPanelSection))
}
