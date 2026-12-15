/**
 * Pure, display-oriented calculations for token-crit's session-panel section.
 * Keeping them apart from the component lets the bucket arithmetic, guard
 * conditions and rounding rules be checked without a browser.
 *
 * The figures describe token usage, not billing or a hard context limit.
 *
 * @module @dsh-plugins/client-ui-token-crit/client/panel-metrics
 */

import type {
  ContextPressureProjection,
  TokenUsageProjection,
} from '@deepseek-ai/dsh-token-meter/client'

/** A finite, non-negative token count; missing or malformed values become 0. */
function tokenCount(value: number | undefined): number {
  return finiteNonNegative(value) ?? 0
}

/** Preserve a present zero while rejecting missing or malformed values. */
function finiteNonNegative(value: number | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined
}

/**
 * Total tokens accumulated in the session. The four usage buckets are
 * mutually exclusive (`outputTokens` already includes reasoning tokens).
 * @param usage - the session's `tokenUsage` projection.
 * @returns the non-negative sum of input, output, cache-read and cache-write tokens.
 */
export function totalTokens(usage: TokenUsageProjection): number {
  return tokenCount(usage.uncachedInputTokens)
    + tokenCount(usage.outputTokens)
    + tokenCount(usage.cacheReadTokens)
    + tokenCount(usage.cacheWriteTokens)
}

/** Prompt-cache figures for the session. */
export interface CacheBreakdown {
  /** All prompt input tokens: uncached input plus cache reads and writes. */
  readonly promptTokens: number
  /** Tokens served from the prompt cache. */
  readonly cacheReadTokens: number
  /** Tokens written to the prompt cache. */
  readonly cacheWriteTokens: number
  /** Cache reads divided by all prompt input tokens, in the range 0..1. */
  readonly hitRate: number
}

/**
 * Compute the session's cache-hit ratio.
 * @param usage - the session's `tokenUsage` projection.
 * @returns undefined when the session has no prompt input tokens (no ratio exists).
 */
export function cacheBreakdown(usage: TokenUsageProjection): CacheBreakdown | undefined {
  const uncached = tokenCount(usage.uncachedInputTokens)
  const cacheReadTokens = tokenCount(usage.cacheReadTokens)
  const cacheWriteTokens = tokenCount(usage.cacheWriteTokens)
  const promptTokens = uncached + cacheReadTokens + cacheWriteTokens
  if (promptTokens <= 0) return undefined
  return {
    promptTokens,
    cacheReadTokens,
    cacheWriteTokens,
    hitRate: cacheReadTokens / promptTokens,
  }
}

/** Visual pressure tier of the current context estimate. */
export type ContextLevel = 'normal' | 'elevated' | 'critical'

/** Context-window occupancy for the next request estimate. */
export interface ContextLoad {
  /** Estimated tokens carried into the next request. */
  readonly usedTokens: number
  /** The model's context window. */
  readonly limitTokens: number
  /** `usedTokens / limitTokens`; may exceed 1 when the estimate overflows the window. */
  readonly ratio: number
  /** Presentation tier: elevated from 80%, critical from 95%. */
  readonly level: ContextLevel
}

/**
 * Compute context-window occupancy. Uses `projectedTokens` whenever it is
 * present — including a legitimate zero after compaction — and falls back to
 * `pressureTokens` only when the next-request estimate is absent.
 * @param pressure - the current session's `contextPressure` projection.
 * @returns undefined when there is no positive window or no usable estimate.
 */
export function contextLoad(pressure: ContextPressureProjection | undefined): ContextLoad | undefined {
  if (pressure === undefined) return undefined
  const limitTokens = tokenCount(pressure.contextWindow)
  const projected = finiteNonNegative(pressure.projectedTokens)
  const usedTokens = projected ?? finiteNonNegative(pressure.pressureTokens)
  if (limitTokens <= 0 || usedTokens === undefined) return undefined
  const ratio = usedTokens / limitTokens
  const level: ContextLevel = ratio >= 0.95 ? 'critical' : ratio >= 0.8 ? 'elevated' : 'normal'
  return { usedTokens, limitTokens, ratio, level }
}

/**
 * Format a ratio as a compact percentage (pass 0.423 for 42.3%): zero stays
 * "0%", positive values below 0.1% become "<0.1%", values below 10% keep one
 * decimal, and the rest round to whole percent.
 * @param ratio - a non-negative ratio where 1 means 100%.
 * @returns the localized-number-neutral percentage string.
 */
export function formatPercent(ratio: number): string {
  if (!Number.isFinite(ratio) || ratio <= 0) return '0%'
  const percent = ratio * 100
  if (percent < 0.05) return '<0.1%'
  if (percent < 9.95) return `${percent.toFixed(1).replace(/\.0$/, '')}%`
  return `${Math.round(percent)}%`
}

/**
 * Format cache-hit counts without rounding a partial hit up to 100%.
 * Ordinary readings keep the compact percentage style above; when integer
 * rounding would reach 100 for a partial hit, add only the decimals needed to
 * keep a cache miss visible. Exact hits stay "100%".
 * @param cacheReadTokens - tokens served from the prompt cache.
 * @param promptTokens - all prompt-side input tokens.
 * @returns percentage text; "0%" when no cache read occurred.
 */
export function formatCacheHitPercent(cacheReadTokens: number, promptTokens: number): string {
  const read = tokenCount(cacheReadTokens)
  const prompt = tokenCount(promptTokens)
  if (prompt <= 0 || read <= 0) return '0%'
  if (read >= prompt) return '100%'
  const percent = read / prompt * 100
  if (percent < 0.05) return '<0.1%'
  if (percent < 9.95) return `${percent.toFixed(1).replace(/\.0$/, '')}%`
  const rounded = Math.round(percent)
  if (rounded < 100) return `${rounded}%`
  for (let digits = 1; digits <= 15; digits++) {
    const fixed = percent.toFixed(digits)
    if (Number(fixed) < 100) return `${fixed.replace(/\.?0+$/, '')}%`
  }
  // Unreachable for real token counts; never claim a full hit for a partial one.
  return '<100%'
}

/**
 * Width of the occupancy bar as a percentage clamped to its track.
 * @param ratio - occupancy ratio where 1 means full.
 * @returns a number in the range 0..100.
 */
export function meterWidth(ratio: number): number {
  if (!Number.isFinite(ratio) || ratio <= 0) return 0
  return Math.min(100, ratio * 100)
}
