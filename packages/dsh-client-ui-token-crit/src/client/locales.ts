/**
 * Locale dictionaries for token-crit's contribution to the official session
 * panel (namespace `token-crit-panel`). Kept separate from the floating
 * widget's own settings copy, which predates the locale service.
 *
 * @module @dsh-plugins/client-ui-token-crit/client/locales
 */

/** Dictionary keys of the `token-crit-panel` namespace. */
export type TokenCritPanelKey =
  | 'sectionTitle'
  | 'total'
  | 'totalHint'
  | 'context'
  | 'contextHint'
  | 'cacheHit'
  | 'cacheHint'
  | 'cacheRead'
  | 'cacheWrite'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** Session-panel copy owned by token-crit. */
    'token-crit-panel': TokenCritPanelKey
  }
}

/** Simplified Chinese dictionary. */
export const zh: Record<TokenCritPanelKey, string> = {
  sectionTitle: 'Token 用量',
  total: '累计用量',
  totalHint: '本会话累计 Token，含输入、输出、缓存读取与缓存写入',
  context: '上下文占用',
  contextHint: '下一次请求的上下文估算，供参考',
  cacheHit: '缓存命中',
  cacheHint: '缓存读取占提示词输入的比例',
  cacheRead: '读',
  cacheWrite: '写',
}

/** English dictionary. */
export const en: Record<TokenCritPanelKey, string> = {
  sectionTitle: 'Token usage',
  total: 'Session total',
  totalHint: 'Tokens accumulated in this session, including input, output, cache reads, and cache writes',
  context: 'Context usage',
  contextHint: 'Estimated context for the next request, for reference only',
  cacheHit: 'Cache hit rate',
  cacheHint: 'Cache reads as a share of prompt input',
  cacheRead: 'Read',
  cacheWrite: 'Write',
}
