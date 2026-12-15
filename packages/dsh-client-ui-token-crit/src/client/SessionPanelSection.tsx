/**
 * Token-crit's section in the official session panel (harness 0.3.0).
 *
 * The panel owns the section frame, title, collapse/reorder behavior and row
 * typography. This component contributes only data-bound rows for the session
 * it is rendered in: cumulative token usage, context-window occupancy and
 * prompt-cache hit rate. There are no buttons, RPCs or polling.
 *
 * @module @dsh-plugins/client-ui-token-crit/client/SessionPanelSection
 */

import type { HostObservable } from '@deepseek-ai/dsh-client-ui-slots'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
// Type-only: the conversation.session.panel.section SlotMap merge.
import type {} from '@deepseek-ai/dsh-client-ui-session-panel/client'
// Type-only: tokenUsage/contextPressure projection keys and their value types.
import type {} from '@deepseek-ai/dsh-token-meter/client'
import {
  IconDatabaseOutlineRegular,
  IconGaugeOutlineRegular,
  IconLayersOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import { compact } from './format.ts'
import {
  cacheBreakdown,
  contextLoad,
  formatCacheHitPercent,
  formatPercent,
  meterWidth,
  totalTokens,
} from './panel-metrics.ts'
import css from './SessionPanelSection.module.css'

/** Hooks injected into the section by the token-crit client plugin. */
export interface TokenCritPanelInject {
  hooks: {
    /** Follows the widget manager's enable/disable choice for the floating counter. */
    visible: HostObservable<boolean>
  }
}

/** Full composed props of the session-panel section. */
export type TokenCritPanelProps =
  PropsRuntime<'conversation.session.panel.section'>
  & PropsLocale<'token-crit-panel'>
  & InjectFace<TokenCritPanelInject>

/** Native section showing this session's token usage, context estimate and cache rate. */
export function SessionPanelSection(props: TokenCritPanelProps) {
  const { t, useProjection, useVisible } = props
  const visible = useVisible((value: boolean) => value)
  const usage = useProjection('tokenUsage')
  const pressure = useProjection('contextPressure')

  if (!visible || usage === undefined) return null
  const total = totalTokens(usage)
  const cache = cacheBreakdown(usage)
  const context = contextLoad(pressure)

  return (
    <div className={css.section} data-token-crit-panel="">
      <div
        className={css.row}
        data-session-panel-row=""
        data-token-crit-metric="total"
        title={t('totalHint')}
      >
        <span data-row-part="body">
          <span data-row-part="icon" aria-hidden="true">
            <IconLayersOutlineRegular size={16} />
          </span>
          <span data-row-part="content">{t('total')}</span>
        </span>
        <span data-row-part="trailing" className={css.totalValue}>
          {compact(total)}<span className={css.unit}> tok</span>
        </span>
      </div>

      {context !== undefined && (
        <div
          className={`${css.row} ${css.gaugeRow}`}
          data-session-panel-row=""
          data-token-crit-metric="context"
          title={t('contextHint')}
        >
          <span data-row-part="body">
            <span data-row-part="icon" aria-hidden="true">
              <IconGaugeOutlineRegular size={16} />
            </span>
            <span data-row-part="lines" className={css.lines}>
              <span data-row-part="content">{t('context')}</span>
              <span data-row-part="detail">
                {compact(context.usedTokens)} / {compact(context.limitTokens)} tok
              </span>
              <span
                className={css.gauge}
                role="progressbar"
                aria-label={t('context')}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(meterWidth(context.ratio))}
                aria-valuetext={`${formatPercent(context.ratio)} · ${compact(context.usedTokens)} / ${compact(context.limitTokens)} tok`}
              >
                <span
                  className={css.gaugeFill}
                  data-level={context.level}
                  style={{ width: `${meterWidth(context.ratio)}%` }}
                />
              </span>
            </span>
          </span>
          <span data-row-part="trailing" className={css.metric} data-level={context.level}>
            {formatPercent(context.ratio)}
          </span>
        </div>
      )}

      {cache !== undefined && (
        <div
          className={css.row}
          data-session-panel-row=""
          data-token-crit-metric="cache"
          title={t('cacheHint')}
        >
          <span data-row-part="body">
            <span data-row-part="icon" aria-hidden="true">
              <IconDatabaseOutlineRegular size={16} />
            </span>
            <span data-row-part="lines" className={css.lines}>
              <span data-row-part="content">{t('cacheHit')}</span>
              <span data-row-part="detail">
                {t('cacheRead')} {compact(cache.cacheReadTokens)} · {t('cacheWrite')} {compact(cache.cacheWriteTokens)}
              </span>
            </span>
          </span>
          <span data-row-part="trailing" className={css.metric}>
            {formatCacheHitPercent(cache.cacheReadTokens, cache.promptTokens)}
          </span>
        </div>
      )}
    </div>
  )
}
