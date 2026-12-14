/**
 * The session monitor dashboard widget: a floating, draggable panel
 * registered into the shell.overlay list. It projects the live session list
 * through the standard `useSessions` prop — the list and running bits ride
 * the reactive projection with no Host RPC; only the turn-end REASON table
 * plus the executing-TOOL table (progress labels) are polled from the Host
 * status route every few seconds — and:
 *
 *  - lists the live (non-blank, non-subagent by default) sessions with their
 *    status (running / idle / round-done), title, pending-interaction flag and
 *    last-update time; a parent row shows a 子×N badge while it has N
 *    subagents running (subagent rows themselves stay filtered out);
 *  - rows with tasks in flight (a running turn, running subagents, background
 *    jobs) show a thin indeterminate progress bar + a label naming what is
 *    executing right now: the current model tool call and in-progress round
 *    for running rows (Host-tracked), the subagent/job load for busy rows;
 *    sessions running a task GOAL show a determinate bar instead — the goal
 *    projection rides `row.projectionValues.goal`, so rounds-started / cap
 *    renders as a real percentage (「目标 第 X/Y 轮」, plus the current tool);
 *  - watches `running` true→false edges and, per the user settings, pops a
 *    toast notification for every finished round ("完成一轮"), with 跳转
 *    (jump) and 知道了 (dismiss) actions — auto-dismiss or confirm-required;
 *  - clicking a row (or a toast's jump button) switches the app to that
 *    session through the injected `open` action
 *    (ctx.uiWorkspace.openSession in harness 0.1.7).
 *
 * Settings and the panel position persist to localStorage; the config panel
 * (widgets.config) writes the same keys and announces changes via a window
 * event this component listens to.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import type {
  InjectFace, PropsLocale, PropsRuntime, TranslateNS,
} from '@deepseek-ai/dsh-client-ui-slots'
import type { SessionListState, SessionSummary } from '@deepseek-ai/dsh-api-session-controller/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
// Type-only: pulls the `useSessions` standard-prop merge from ui-session
// (`useSessionPendingInteraction` was replaced by the unified status snapshot
// in 0.1.7).
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
// Type-only: 0.3.0 moved the unified status hook out of ui-session into the
// dedicated ui-session-status plugin — its `/client` face is what merges
// `useSessionStatus` into GlobalStandardProps.
import type {} from '@deepseek-ai/dsh-client-ui-session-status/client'
import { currentSessionId } from './session-selection.ts'
import type { CardContainerAvailability } from './container-dock.ts'
import { jobWatchTargets, useWatchedJobRows } from './jobs-bridge.ts'
import { useArchivedSessions } from './archive-bridge.ts'
import {
  MAX_SCALE, MIN_SCALE, MIN_WIDTH, POS_KEY, SCALE_KEY, SETTINGS_CHANGED_EVENT,
  SETTINGS_KEY, WIDTH_KEY, clampToViewport, loadDone, loadLastActive, loadPos, loadScale, loadSettings,
  loadWidth, nextPanelWidth, playChime, saveDone, saveLastActive, savePos, saveScale, saveWidth,
} from './settings.ts'
import type { MonitorSettings } from './settings.ts'
import { overlayTopInset } from './overlay-inset.ts'
import css from './SessionMonitorWidget.module.css'

/** Injected business face: the jump-to-session verb (backed by
 *  `ctx.uiWorkspace.openSession` — 0.1.7 moved Session navigation out of the
 *  Session Controller) plus the card container's availability probe (the
 *  "put into container" button is only rendered while the container can take
 *  the widget; see ./container-dock.ts). */
export interface SessionMonitorInject {
  open: (sessionId: string) => void
  hooks: { cardContainer: CardContainerAvailability }
}

/** Full composed props for the widget (runtime + inject + locale shares). */
export type SessionMonitorWidgetProps =
  & PropsRuntime<'shell.overlay'>
  & InjectFace<SessionMonitorInject>
  & PropsLocale<'session-monitor'>

/** What a round-completion toast represents; each kind gets a distinct accent. */
type ToastKind =
  | 'done'
  | 'approval'
  | 'plan-review'
  | 'question'
  | 'subagent'
  | 'error'
  | 'aborted'
  | 'blocked'
  | 'max-tokens'
  | 'interrupted'

/** One queued round-completion toast. */
interface Toast {
  key: number
  sessionId: string
  title: string
  at: number
  kind: ToastKind
  /** Round number this completion represents (Host count preferred, else observed). */
  round?: number
}

/** One session's currently-open model tool call (Host-tracked via tool/call →
 *  tool/result; absent while the session is between tools or the Host is
 *  down). Feeds the "正在执行 …" progress label on running rows. */
interface CurrentTool {
  /** Tool name as the model invoked it (e.g. web_search, bash). */
  name: string
  /** Event wall time of the tool/call (epoch ms). */
  at: number
}

/**
 * Loose client-side view of the `goal` session projection. The authoritative
 * shape is declared by `@deepseek-ai/dsh-goal` (`GoalProjection | null` in the
 * SessionProjectionMap), which is intentionally NOT in this package's
 * typecheck graph — same loose-shape convention as desktop-snapshot.ts. The
 * projection rides `row.projectionValues.goal` reactively (no Host RPC):
 * `roundsStarted / maxGoalRounds` is the determinate goal-round progress.
 */
interface GoalProjectionLoose {
  readonly goal?: {
    /** Durable lifecycle phase: active / paused / blocked / complete. */
    readonly phase?: string
    /** Total admitted goal-round cap. */
    readonly maxGoalRounds?: number
  }
  /** Highest admitted round number for this goal. */
  readonly roundsStarted?: number
}

/** Read one row's goal projection through the loose shape (absent/null = no
 *  goal). The cast is safe: `projectionValues` is a partial projection map. */
function goalProjectionOf(row: SessionSummary): GoalProjectionLoose | null | undefined {
  const goal = (row.projectionValues as { goal?: unknown } | undefined)?.goal
  if (goal === null || goal === undefined) return goal
  return goal as GoalProjectionLoose
}

/** Read one row's working directory. 0.3.0 promotes it to a first-class row
 *  field (`SessionSummary.cwd`, the same value behind `displayTitle`'s project
 *  basename fallback) and no longer guarantees the `workingDirectory` projection
 *  in a row's summary values, so prefer the row field and keep the projection as
 *  a lower-version fallback. Same loose-shape convention as the goal projection. */
function workingDirectoryOf(row: SessionSummary): string | undefined {
  const direct = (row as { cwd?: unknown }).cwd
  if (typeof direct === 'string' && direct.length > 0) return direct
  const value = (row.projectionValues as { workingDirectory?: unknown } | undefined)?.workingDirectory
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

/** Basename of a host filesystem path (both separators; trailing ones dropped). */
function baseName(path: string): string {
  const parts = path.split(/[\\/]+/).filter((part) => part.length > 0)
  return parts.length > 0 ? parts[parts.length - 1] : ''
}

/** One kind of work a session row can have in flight; the row's progress bar
 *  shows one at a time and rotates through them when several are live. */
type ProgressKind = 'turn' | 'sub' | 'jobs'

/** A finished round waiting for its Host turn-end reason before toasting. */
interface PendingAlert {
  at: number
  baseKind: ToastKind
  title: string
  sessionId: string
  /** Round number as observed by this widget (Host cumulative count may replace it). */
  round: number
  /** Emit without waiting for the Host turn-end reason (interaction pauses
   *  have no turn/end record to wait for — the kind is known immediately). */
  immediate?: boolean
}

/** Turn-end reasons that deserve their own notification kind (vs plain done). */
const REASON_KINDS: ReadonlySet<string> = new Set([
  'error', 'aborted', 'blocked', 'max-tokens', 'interrupted',
])

/** Map a Host turn-end reason onto a toast kind; completed/unknown keep the base kind. */
function mapReasonKind(reason: string | undefined, base: ToastKind): ToastKind {
  return reason !== undefined && REASON_KINDS.has(reason) ? reason as ToastKind : base
}

/** Why a session is waiting on the user (`PendingQuestion.kind` splits the
 *  plan-review presentation out of the generic question). The pending snapshot
 *  types `kind` as a bare `string` (each domain owns its own vocabulary), so
 *  this is a narrowing of the kinds the shipped domains publish today — only
 *  `ui-approval` and `ui-user-questions` register pending interactions in
 *  0.1.5. A future domain's kind would fall through {@link interactionKind} to
 *  `question`; extend this union (and that mapping) when one appears. */
type PendingInteractionStatus = 'approval' | 'question' | 'plan-review'

/** One session list row plus the pending interaction joined from its own snapshot. */
type MonitorSessionRow = SessionSummary & { pendingInteraction?: PendingInteractionStatus }

/** List snapshot whose rows carry the joined pending status. */
type MonitorSessionList = Omit<SessionListState, 'byId'> & { byId: Record<SessionId, MonitorSessionRow> }

/** Map a session's pending-interaction status onto its notification kind. */
function interactionKind(status: PendingInteractionStatus | undefined): ToastKind {
  if (status === 'approval') return 'approval'
  if (status === 'plan-review') return 'plan-review'
  return 'question'
}

/** Narrow a published pending-interaction kind onto this widget's vocabulary.
 *  The status snapshot types `kind` as a bare `string` (each domain owns its
 *  own vocabulary), so only the kinds the shipped domains publish today are
 *  recognised; an unknown domain's kind falls through to `question`. */
function narrowPendingKind(kind: string): PendingInteractionStatus {
  return kind === 'approval' || kind === 'plan-review' ? kind : 'question'
}

/** Window event the widget dispatches for client-transient interaction pauses
 *  (question / plan-review) so the browser half can relay them into the Host
 *  inbox — those states never hit the session log, so without this relay the
 *  desktop widget could never see "waiting for you" items. */
export const RELAY_EVENT = 'dsh.smon.relay'

/** Narrow a pending-interaction status to the kinds the Host relay accepts
 *  (`approval` is host-side via the approval audit log). */
function interactionRelayKind(status: PendingInteractionStatus | undefined): 'question' | 'plan-review' | undefined {
  return status === 'question' || status === 'plan-review' ? status : undefined
}

/** Dispatch an interaction-pause relay event (open = appeared, closed = gone). */
function relayInteraction(
  sessionId: string,
  kind: 'question' | 'plan-review' | undefined,
  state: 'open' | 'closed',
  title?: string,
): void {
  if (kind === undefined) return
  try {
    window.dispatchEvent(new CustomEvent(RELAY_EVENT, { detail: { sessionId, kind, state, title } }))
  } catch { /* events unavailable */ }
}

/** Per-kind notification copy (title + body builder), shared by toasts and system notifications. */
function toastCopy(t: TranslateNS<'session-monitor'>, kind: ToastKind): { title: string; body: (title: string, round?: number) => string } {
  switch (kind) {
    case 'approval': return { title: t('approvalTitle'), body: (title) => t('approvalBody', { title }) }
    case 'plan-review': return { title: t('planReviewTitle'), body: (title) => t('planReviewBody', { title }) }
    case 'question': return { title: t('questionTitle'), body: (title) => t('questionBody', { title }) }
    case 'subagent': return { title: t('subagentTitle'), body: (title, round) => t('toastBody', { title, round }) }
    case 'error': return { title: t('errorTitle'), body: (title) => t('errorBody', { title }) }
    case 'aborted': return { title: t('abortedTitle'), body: (title) => t('abortedBody', { title }) }
    case 'blocked': return { title: t('blockedTitle'), body: (title) => t('blockedBody', { title }) }
    case 'max-tokens': return { title: t('maxTokensTitle'), body: (title) => t('maxTokensBody', { title }) }
    case 'interrupted': return { title: t('interruptedTitle'), body: (title) => t('interruptedBody', { title }) }
    default: return { title: t('toastTitle'), body: (title, round) => t('toastBody', { title, round }) }
  }
}

/** Per-kind icon glyph shown next to the toast title (geometric text glyphs). */
function toastIcon(kind: ToastKind): string {
  switch (kind) {
    case 'approval': return '⏳'
    case 'plan-review': return '📋'
    case 'question': return '❓'
    case 'subagent': return '⇄'
    case 'error': return '✕'
    case 'aborted': return '⏹'
    case 'blocked': return '⚠'
    case 'max-tokens': return '⛶'
    case 'interrupted': return '⏸'
    default: return '✓'
  }
}

/** How many toasts may stack in 'auto' mode (oldest dropped beyond this). */
const MAX_TOASTS = 5
/** 'confirm' mode cap: unconfirmed toasts are never evicted by new arrivals
 *  within this many simultaneous sessions (per-session toasts merge instead). */
const MAX_CONFIRM_TOASTS = 12
/** Default corner placement while the user has not dragged the panel. */
const DEFAULT_RIGHT = 16
const DEFAULT_BOTTOM = 150
/** Panel width used to clamp dragging; matches the CSS width. */
const PANEL_W = 268
/** BroadcastChannel name for cross-tab acknowledgment sync. */
const SYNC_CHANNEL = 'dsh-smon-sync'
/** Poll interval for the Host turn-end reason table (and the `tools` table). */
const POLL_INTERVAL_MS = 3000
/** Host status route: turn-end reasons + currently-executing tools. */
const STATUS_ROUTE = '/_dsh/session-monitor/status'
/** Host inbox route: the durable "not handled yet" unread count (badge). */
const INBOX_ROUTE = '/_dsh/session-monitor/notifications'
/** Host inbox ack route: marking records read (handling them clears the badge). */
const INBOX_ACK_ROUTE = '/_dsh/session-monitor/notifications/ack'
/** Badge poll cadence — slower than the reasons table, the count is not urgent. */
const INBOX_POLL_MS = 5000
/** Inbox kinds that raise the red dot: MAIN-session turn-end records. `done` is
 *  a normal completion; the other five are the terminal reasons the Host maps
 *  from `turn/end` (aborted / blocked / error / max-tokens / interrupted).
 *  Non-turn-end records (approval, question, plan-review, job-failed, subagent,
 *  title, new-session) stay in the desktop inbox list without lighting the dot.
 *  Keep in sync with `RED_DOT_KINDS` in widget-page.html (the standalone page
 *  cannot import this module). */
const RED_DOT_KINDS: ReadonlySet<string> = new Set([
  'done', 'error', 'blocked', 'max-tokens', 'aborted', 'interrupted',
])
/** How long each activity kind keeps the progress bar while a row has several
 *  kinds in flight at once (see the rotating-progress logic in the row list). */
const PROGRESS_ROTATE_MS = 1600
/** Phase modulus for that rotation: 6 is divisible by both 2 and 3 kinds, so
 *  every kind gets the same share of a cycle whichever combination is live. */
const PROGRESS_ROTATE_STEPS = 6
/** How long a Host turn-end record may precede the client's edge detection
 *  and still count as the reason for THAT round. The Host records the turn-end
 *  at event wall time, which precedes the client's running-flip detection by a
 *  few hundred ms to one poll interval; a record strictly AFTER the detection
 *  belongs to a later round, so the window is one-sided (see flushPending). */
const REASON_FRESH_WINDOW_MS = 10_000

/** Cross-tab sync message: one tab acknowledged a completion; the others
 *  mirror the cleanup so a reminder acknowledged anywhere stops nagging
 *  everywhere. */
type SyncMessage =
  | { type: 'opened'; sessionId: string }
  | { type: 'toast-dismissed'; sessionId: string }
  | { type: 'done-cleared-all' }

/** Pointer-drag state for the panel. */
interface DragState {
  /** 'move' drags the panel; 'resize' drags the bottom-right zoom handle;
   *  'width' drags the bottom-left width handle. */
  mode: 'move' | 'resize' | 'width'
  pointerId: number
  startX: number
  startY: number
  originLeft: number
  originTop: number
  /** Visual right edge of the anchor at drag start (width drags keep it fixed). */
  originRight: number
  startScale: number
  /** Layout width at drag start (mode 'width'). */
  startWidth: number
  /** Panel position at drag start (null = default right/bottom anchor). */
  startPos: { x: number; y: number } | null
}

/** Compact relative-time label for a session's updatedAt (uses the ticking `now`). */
function formatAgo(ts: number, now: number, t: TranslateNS<'session-monitor'>): string {
  const delta = Math.max(0, now - ts)
  const minutes = Math.floor(delta / 60_000)
  if (minutes < 1) return t('justNow')
  if (minutes < 60) return t('minutesAgo', { n: String(minutes) })
  return t('hoursAgo', { n: String(Math.floor(minutes / 60)) })
}

/** True when two sets hold exactly the same members (O(n) content compare). */
function sameSet<T>(a: ReadonlySet<T>, b: ReadonlySet<T>): boolean {
  if (a.size !== b.size) return false
  for (const value of a) if (!b.has(value)) return false
  return true
}

/** True when two tool tables hold exactly the same entries (content compare so
 *  the 3s status poll does not re-render the panel when nothing changed). */
function sameTools(a: Readonly<Record<string, CurrentTool>>, b: Readonly<Record<string, CurrentTool>>): boolean {
  const aKeys = Object.keys(a)
  if (aKeys.length !== Object.keys(b).length) return false
  for (const key of aKeys) {
    const ta = a[key]
    const tb = b[key]
    if (tb === undefined || tb.name !== ta.name || tb.at !== ta.at) return false
  }
  return true
}

/**
 * Whether the user is currently NOT looking at this page: the tab is hidden,
 * the window is minimized, or the browser window simply lost focus. Both the
 * current-session suppression and the OS-level system notification hinge on
 * this — an in-page toast only helps while the user can see the page.
 */
function isUserAway(): boolean {
  return typeof document !== 'undefined'
    && (document.visibilityState === 'hidden' || !document.hasFocus())
}

/**
 * Order the visible rows: busy first (running, or not running but still doing
 * work — running subagents or background jobs), then round-done, then idle;
 * each group newest first.
 */
function orderRows(list: readonly MonitorSessionRow[], doneIds: ReadonlySet<string>, busyIds: ReadonlySet<string>): MonitorSessionRow[] {
  const rows = list.slice()
  rows.sort((a, b) => {
    const rankA = a.running || busyIds.has(a.id) ? 0 : doneIds.has(a.id) ? 1 : 2
    const rankB = b.running || busyIds.has(b.id) ? 0 : doneIds.has(b.id) ? 1 : 2
    if (rankA !== rankB) return rankA - rankB
    return b.updatedAt - a.updatedAt
  })
  return rows
}

export function SessionMonitorWidget(props: SessionMonitorWidgetProps) {
  const { t, open } = props
  // The card container must be mounted AND not "closed" on the manager page for
  // the quick-dock button to have any effect — the dock request event is a
  // silent no-op otherwise (see ./container-dock.ts).
  const cardContainerReady = props.useCardContainer((available) => available)
  /** The live session-list snapshot (stable reference between changes). */
  const list = props.useSessions((s: SessionListState) => s)
  /**
   * Unified per-session UI status (0.1.7 replaced the standalone pending
   * interaction snapshot with one map carrying running / pendingInteraction /
   * completionUnread per Session).
   */
  const sessionStatus = props.useSessionStatus((m) => m)
  /** Pending user interactions by session (approval / question / plan-review). */
  const pendingInteractions = useMemo(() => {
    const map = new Map<SessionId, PendingInteractionStatus>()
    for (const [id, status] of sessionStatus) {
      const kind = status.pendingInteraction?.kind
      if (kind === undefined) continue
      map.set(id, narrowPendingKind(kind))
    }
    return map
  }, [sessionStatus])
  /**
   * The list with each row's pending-interaction kind joined back on. The
   * framework publishes pending interactions in their own session-keyed
   * snapshot (a list row no longer carries the status), while every consumer
   * below reads `row.pendingInteraction` — so the join happens once here, and
   * the joined list changes identity with either source (which keeps the
   * `[sessions]` effects and memos below in step with pauses appearing and
   * clearing).
   */
  const sessions: MonitorSessionList = useMemo(() => {
    if (pendingInteractions.size === 0) return list
    const byId: Record<SessionId, MonitorSessionRow> = { ...list.byId }
    let joined = false
    for (const [id, interaction] of pendingInteractions) {
      const row = byId[id]
      // Address-only rows (a catalog route with no list row) stay untouched.
      if (row === undefined) continue
      byId[id] = { ...row, pendingInteraction: interaction }
      joined = true
    }
    return joined ? { ...list, byId } : list
  }, [list, pendingInteractions])

  /**
   * The Session the main view currently shows (0.1.7: derived from the list
   * row's `mainView` retention — the controller no longer carries `current`).
   */
  const currentId = currentSessionId(sessions)

  /**
   * Canonical "running" bit for every listed Session (byId is keyed by SessionId
   * — a branded string — so the map is keyed by plain string).
   *
   * The unified status map is the harness's own source of truth for liveness —
   * its session tree reads `statuses.get(id)?.running ?? row.running` — and the
   * Host pushes an `api-session/status` edge the moment an Agent stops, so the
   * map clears on an aborted or errored turn even when the list snapshot a row
   * came from has not caught up. Reading the list row alone would leave this
   * widget's busy / 子×N / 后×N state — and the progress bar keyed off it — on
   * for a Session nothing is executing any more: exactly the reported
   * "abnormally ended session keeps its subagent-ish state" symptom.
   */
  const runningById = useMemo(() => {
    const map = new Map<string, boolean>()
    for (const id of sessions.ids) {
      const row = sessions.byId[id]
      if (row === undefined) continue
      map.set(id, sessionStatus.get(id)?.running ?? row.running)
    }
    return map
  }, [sessions, sessionStatus])

  /** Whether one listed Session is running, by the canonical source above. */
  const isRunning = (id: string): boolean => runningById.get(id) === true

  /**
   * Session ids the user archived (see ./archive-bridge.ts). An archived Session
   * is hidden from the list, excluded from the busy counts and job watches, and
   * never raises a reminder: it is work the user explicitly put away, and the
   * Host only archives a Session whose running work was stopped first. Without
   * a Workspace Controller the set stays empty and nothing changes.
   */
  const archivedIds = useArchivedSessions()
  /** Whether one listed Session is archived (state the list snapshot omits). */
  const isArchived = (id: string): boolean => archivedIds.has(id)

  const [settings, setSettings] = useState<MonitorSettings>(loadSettings)
  const [collapsed, setCollapsed] = useState(false)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(loadPos)
  const [scale, setScale] = useState(loadScale)
  /** Layout width of the expanded panel (the bottom-left handle drags it). */
  const [width, setWidth] = useState(loadWidth)
  /** Current viewport width: a width persisted on a wide display must be capped
   *  to the space actually available, or the panel (and its handles) would sit
   *  off-screen on a narrower window. */
  const [viewportW, setViewportW] = useState(() => window.innerWidth)
  const [dragging, setDragging] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  /** Sessions that finished a round since last visited. Persisted (loadDone
   *  prunes expired entries and sessions that no longer exist), so a reload
   *  keeps the badge; toasts/pending are in-memory only. */
  const [doneIds, setDoneIds] = useState<ReadonlySet<string>>(() => loadDone(new Set(sessions.ids)))
  /** Per-session last-observed-activity ms (persisted; feeds the recent window). */
  const [lastActive, setLastActive] = useState<Record<string, number>>(loadLastActive)
  /**
   * Monotonic "now" refreshed every 30s. The session snapshot only changes on
   * list mutations, so without this the recent-window filter (and the relative
   * timestamps) would only be evaluated at load time and stale sessions would
   * never age out.
   */
  const [now, setNow] = useState(() => Date.now())
  /** Red-dot count: unread MAIN-session turn-end records (`RED_DOT_KINDS`). */
  const [inboxUnread, setInboxUnread] = useState(0)
  /** Any unread inbox record (all kinds) — keeps the "全部已读" action available
   *  even when the red dot itself counts only main-session turn ends. */
  const [inboxAnyUnread, setInboxAnyUnread] = useState(0)
  /** Currently-executing tool per session (Host-tracked; state so the row
   *  progress labels update when the status poll lands a change). */
  const [tools, setTools] = useState<Readonly<Record<string, CurrentTool>>>({})
  /** Rotation phase for progress bars of rows with SEVERAL kinds of work in
   *  flight (a turn plus subagents plus background jobs): one shared phase for
   *  the whole list, advanced by a single interval while such a row is visible
   *  (see rotatingProgressVisible below). */
  const [progressPhase, setProgressPhase] = useState(0)

  /** Last-observed running bits per session; a true→false edge = one finished round. */
  const prevRunningRef = useRef<Map<string, boolean>>(new Map())
  const settingsRef = useRef(settings)
  const doneIdsRef = useRef(doneIds)
  const lastActiveRef = useRef(lastActive)
  /** Latest flushPending, so the mount-time poll loop never captures a stale closure. */
  const flushPendingRef = useRef<() => void>(() => undefined)
  const toastKeyRef = useRef(0)
  const dragRef = useRef<DragState | null>(null)
  const anchorRef = useRef<HTMLDivElement | null>(null)
  /** Whether the current drag moved far enough to count as a drag (vs a tap). */
  const movedRef = useRef(false)
  /** Live system-Notification instances per session, so other surfaces can dismiss them. */
  const notifyInstRef = useRef<Map<string, Notification>>(new Map())
  /** Host turn-end reason table (sessionId → { reason, at }), refreshed by polling. */
  const reasonsRef = useRef<Record<string, { reason: string; at: number; round?: number }>>({})
  /** Host cumulative finished-round counts (sessionId → count; NOT TTL-pruned),
   *  refreshed by the same poll — the IN-PROGRESS round of a running turn is
   *  `count + 1`, accurate even for long turns. */
  const roundsHostRef = useRef<Record<string, number>>({})
  /** Whether the Host status route answered at least once ('unknown' before the first poll). */
  const hostStatusRef = useRef<'unknown' | 'up' | 'down'>('unknown')
  /** Finished rounds waiting for their Host reason before the toast is emitted. */
  const pendingRef = useRef<Map<string, PendingAlert>>(new Map())
  /** Per-session finished-round counter observed by THIS widget (fallback when
   *  the Host is absent; the Host's cumulative count is preferred when fresh). */
  const roundsRef = useRef<Map<string, number>>(new Map())
  /** Last-observed pending-interaction presence per session (appearance edges). */
  const prevInteractionRef = useRef<Map<string, PendingInteractionStatus | undefined>>(new Map())
  /** Newest unread turn-end record's session (the badge click jumps to it). */
  const newestUnreadRef = useRef<string | null>(null)
  /** Sessions whose inbox ack we attempted but the Host did not commit; the
   *  poll retries them so a transient Host outage can't strand the red dot on
   *  a session the user already opened (acks are sent on the badge click, on
   *  opening a session, and on "全部已读"). */
  const pendingAckRef = useRef<Set<string>>(new Set())
  /** True when a "mark all read" ack did not commit; the poll retries it. */
  const pendingAckAllRef = useRef(false)
  /** Live BroadcastChannel for cross-tab acknowledgment sync (null when unavailable). */
  const syncChannelRef = useRef<BroadcastChannel | null>(null)
  /** Last-observed session-id set; shrinking ids = disposed sessions. */
  const prevIdsRef = useRef<ReadonlySet<string>>(new Set())
  /** Last-observed archive set, so only newly archived sessions are retired. */
  const prevArchivedRef = useRef<ReadonlySet<string>>(archivedIds)
  /** Latest dragged position / scale / width, so drag-end can persist them once
   *  instead of writing localStorage on every pointermove (sync writes jank). */
  const posRef = useRef<{ x: number; y: number } | null>(null)
  const scaleRef = useRef(scale)
  const widthRef = useRef(width)
  /** Latest current-session id for the return-cleanup listener (below). */
  const currentIdRef = useRef<string | undefined>(currentId)
  /** Previous current-session id for the app-open acknowledgment effect. */
  const prevCurrentRef = useRef<string | undefined>(undefined)
  /** Skip the first run of that effect: the mount-time current is not an "opened" event. */
  const currentFirstRunRef = useRef(true)
  /** False after the widget unmounts; late ack/refresh handlers check it so a
   *  stale fetch response can't setState on an unmounted component. */
  const liveRef = useRef(true)

  useEffect(() => {
    liveRef.current = true
    return () => { liveRef.current = false }
  }, [])

  useEffect(() => { settingsRef.current = settings }, [settings])
  useEffect(() => { doneIdsRef.current = doneIds }, [doneIds])
  useEffect(() => { lastActiveRef.current = lastActive }, [lastActive])
  useEffect(() => { widthRef.current = width }, [width])
  // Track the viewport width so the rendered panel width can be capped to it
  // (the stored width is kept, so a later wider window restores the user's
  // choice without another drag).
  useEffect(() => {
    const onResize = (): void => setViewportW(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  useEffect(() => { currentIdRef.current = currentId })
  // Re-point the flush ref every render: flushPending closes over the latest
  // `t`/settings, so the mount-time poll loop must not hold the first frame's.
  useEffect(() => { flushPendingRef.current = flushPending })
  // Persist the done marks on every change so a reload keeps the record of
  // finished rounds (toasts and pending alerts stay in-memory by design).
  useEffect(() => { saveDone(doneIds) }, [doneIds])

  // Re-read settings/position/scale/width whenever the config panel writes them.
  useEffect(() => {
    const handler = (): void => {
      const p = loadPos()
      posRef.current = p
      setPos(p)
      setSettings(loadSettings())
      setScale(loadScale())
      setWidth(loadWidth())
    }
    window.addEventListener(SETTINGS_CHANGED_EVENT, handler)
    return () => window.removeEventListener(SETTINGS_CHANGED_EVENT, handler)
  }, [])

  // Cross-tab acknowledgment sync: when one tab dismisses a toast, opens a
  // session, or clears the done marks, the other tabs' widgets mirror it, so a
  // completion acknowledged anywhere stops nagging everywhere. BroadcastChannel
  // never echoes to the sender, and absence degrades to per-tab behavior.
  useEffect(() => {
    let channel: BroadcastChannel | null = null
    try {
      if (typeof BroadcastChannel !== 'undefined') channel = new BroadcastChannel(SYNC_CHANNEL)
    } catch { /* BroadcastChannel unavailable */ }
    if (!channel) return
    syncChannelRef.current = channel
    channel.onmessage = (ev: MessageEvent) => {
      const msg = ev.data as SyncMessage | undefined
      if (!msg || typeof msg !== 'object') return
      if (msg.type === 'opened' || msg.type === 'toast-dismissed') {
        setToasts((prev) => prev.filter((t) => t.sessionId !== msg.sessionId))
      }
      if (msg.type === 'opened') {
        // The session was opened in another tab — acknowledge the completion
        // here too: clear its done mark and close any live system notification.
        setDoneIds((ds) => {
          if (!ds.has(msg.sessionId)) return ds
          const next = new Set(ds)
          next.delete(msg.sessionId)
          return next
        })
        closeBrowserNotify(msg.sessionId)
      } else if (msg.type === 'done-cleared-all') {
        setDoneIds(new Set())
      }
    }
    return () => {
      syncChannelRef.current = null
      channel?.close()
    }
  }, [])

  // Settings / layout saved in another tab (the config panel writes
  // localStorage): the `storage` event fires only in the other tabs, so re-read
  // there — position, zoom and width included (a layout change in one tab must
  // not leave the other one stale).
  useEffect(() => {
    const onStorage = (e: StorageEvent): void => {
      if (e.key === SETTINGS_KEY) setSettings(loadSettings())
      else if (e.key === POS_KEY) {
        const p = loadPos()
        posRef.current = p
        setPos(p)
      } else if (e.key === SCALE_KEY) setScale(loadScale())
      else if (e.key === WIDTH_KEY) setWidth(loadWidth())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // Session disposal cleanup: once a session leaves the list, drop its pending
  // alerts, toasts, done marks and system notifications — a reminder for a
  // vanished session is just noise. The empty-start guard avoids treating the
  // first snapshot as "everything was disposed".
  useEffect(() => {
    const prev = prevIdsRef.current
    const next = new Set<string>(sessions.ids)
    prevIdsRef.current = next
    if (prev.size === 0) return
    const removed: string[] = []
    for (const id of prev) if (!next.has(id)) removed.push(id)
    if (removed.length === 0) return
    for (const id of removed) {
      // A pending interaction vanished with the session — resolve it in the
      // Host inbox (otherwise a "waiting for you" record would dangle forever).
      const prevKind = prevInteractionRef.current.get(id)
      if (prevKind === 'question' || prevKind === 'plan-review') relayInteraction(id, prevKind, 'closed')
      pendingRef.current.delete(id)
      roundsRef.current.delete(id)
      prevInteractionRef.current.delete(id)
      prevRunningRef.current.delete(id)
      closeBrowserNotify(id)
    }
    setToasts((ts) => ts.filter((t) => !removed.includes(t.sessionId)))
    setDoneIds((ds) => {
      let changed = false
      const nextDs = new Set(ds)
      for (const id of removed) if (nextDs.delete(id)) changed = true
      return changed ? nextDs : ds
    })
  }, [sessions.ids])

  // Archive retirement: an archived session keeps its list row (the Host hides
  // it by the archive filter, not by removing it), so the disposal cleanup above
  // never sees it. Its monitor state must go the moment it is archived: the user
  // put it away, so a queued round alert, an in-page toast, a live system
  // notification and a "本轮完成" mark would all be stale nagging about work the
  // Host stopped. The previous set is tracked in a ref; only NEW archive members
  // are retired, so unarchiving restores the row without re-firing anything.
  useEffect(() => {
    const prev = prevArchivedRef.current
    prevArchivedRef.current = archivedIds
    if (archivedIds.size === 0) return
    let hasNew = false
    for (const id of archivedIds) {
      if (!prev.has(id)) {
        hasNew = true
        break
      }
    }
    if (!hasNew) return
    for (const id of archivedIds) {
      if (prev.has(id)) continue
      pendingRef.current.delete(id)
      roundsRef.current.delete(id)
      closeBrowserNotify(id)
    }
    setToasts((ts) => {
      const next = ts.filter((t) => !archivedIds.has(t.sessionId))
      return next.length === ts.length ? ts : next
    })
    setDoneIds((ds) => {
      let changed = false
      const next = new Set(ds)
      for (const id of archivedIds) if (next.delete(id)) changed = true
      return changed ? next : ds
    })
  }, [archivedIds])

  // Tick "now" so the time-window filter and relative timestamps age sessions
  // out while the page stays open without any session-list mutation.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(id)
  }, [])

  // "Returned to the page" cleanup: the completion notices exist to reach the
  // user while they are NOT looking at the page (tab hidden, window
  // minimized, or the browser window simply lost focus — another program in
  // front). Once they actually come back (window refocused / tab shown), the
  // CURRENT session's notices have served their purpose — the conversation
  // they were viewing is right there, so the finished round needs no further
  // pestering: close any live system notification, clear the session's
  // "round done" badge, drop its in-page toast, and cancel a round whose
  // Host reason was still pending (a late reason must not re-toast after the
  // return). This runs regardless of whether a system notification was
  // actually delivered — the user is back either way, so the in-page toast
  // and badge would only linger stale. Scope: ONLY the current session
  // (other sessions' completions still await the user's attention and must
  // not be silently dropped). Each tab cleans its own notice instances — no
  // cross-tab broadcast: another tab may have a different current session,
  // and its own return event cleans its own instance.
  //
  // The away↔back edge must be tracked on BOTH directions. Listening to
  // `focus` alone is not enough: switching to another program leaves the tab
  // `visible` (the window is merely unfocused) and fires NO event on the way
  // out, so prevAway would never become true and the later `focus` would not
  // be recognized as a return. `blur` records the away transition,
  // `visibilitychange` covers tab hidden/shown and window minimize/restore.
  useEffect(() => {
    let prevAway = isUserAway()
    const sync = (): void => {
      const away = isUserAway()
      const returned = prevAway && !away
      prevAway = away
      if (!returned) return
      const id = currentIdRef.current
      if (id === undefined) return
      closeBrowserNotify(id)
      // Cancel a still-pending alert first: if its Host turn-end reason had
      // not been resolved by the time the user came back, the next poll would
      // otherwise toast a round the user is already looking at.
      pendingRef.current.delete(id)
      setToasts((ts) => {
        if (!ts.some((t) => t.sessionId === id)) return ts
        return ts.filter((t) => t.sessionId !== id)
      })
      setDoneIds((ds) => {
        if (!ds.has(id)) return ds
        const next = new Set(ds)
        next.delete(id)
        return next
      })
    }
    window.addEventListener('focus', sync)
    window.addEventListener('blur', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      window.removeEventListener('focus', sync)
      window.removeEventListener('blur', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])

  // "Session opened through the app" acknowledgment: the moment the app's
  // CURRENT session changes to a defined session (opened via the app's own UI
  // — sidebar, history, … — not the widget's rows/toasts), that session's
  // completion notices are stale: the user is looking at it now. Mirror
  // handleOpen: clear its done mark, toasts, pending alert and any live system
  // notification, and broadcast the acknowledgment so other tabs stop nagging
  // for it too. The FIRST run is skipped, and so is the first DEFINED current:
  // the session list may load a frame after the widget, so that transition is a
  // mount-time restore, not an "opened" event — acking it would silence the
  // restored session's notifications without a click. While the user is away no
  // app-side switch happens without them, so nothing fires then — the
  // return-cleanup owns that window.
  useEffect(() => {
    const prev = prevCurrentRef.current
    const next = currentId
    prevCurrentRef.current = next
    if (currentFirstRunRef.current) {
      currentFirstRunRef.current = false
      return
    }
    if (next === undefined || prev === undefined || prev === next || isUserAway()) return
    pendingRef.current.delete(next)
    closeBrowserNotify(next)
    setToasts((ts) => {
      if (!ts.some((t) => t.sessionId === next)) return ts
      return ts.filter((t) => t.sessionId !== next)
    })
    setDoneIds((ds) => {
      if (!ds.has(next)) return ds
      const n = new Set(ds)
      n.delete(next)
      return n
    })
    broadcastSync({ type: 'opened', sessionId: next })
    // Opening a session through the app consumes its inbox records too (the red
    // dot drops for that session); ackOpenedSession is idempotent, so the
    // widget's own row click (which also acks) cannot double-count.
    ackOpenedSession(next)
  }, [currentId])

  // Round-completion detection: diff the running bits across snapshots. The
  // same canonical source the rows render from (see runningById) feeds the
  // edge, so a Session that stops on an aborted / errored turn notifies on the
  // Host's status edge instead of waiting for a list snapshot that may lag.
  useEffect(() => {
    const prev = prevRunningRef.current
    const next = new Map<string, boolean>()
    const finished: MonitorSessionRow[] = []
    for (const id of sessions.ids) {
      const row = sessions.byId[id]
      if (!row) continue
      const running = isRunning(id)
      next.set(id, running)
      if (prev.get(id) === true && !running) finished.push(row)
    }
    prevRunningRef.current = next

    const cfg = settingsRef.current
    const now = Date.now()
    // Whether the user is actually looking at this page. The current-session
    // suppression below assumes exactly that: if they switched away (another
    // tab, a minimized window, or the browser window simply lost focus), a
    // finished round of the *current* session still deserves a notification —
    // the in-page toast waits for them on return, and the system notification
    // (when enabled) reaches them on the OS level.
    const userAway = isUserAway()
    // Record the moment a session starts or finishes a round as its last
    // activity (feeds the recent-window filter; updatedAt only tracks prompts).
    // The `prev.has(id)` guard is load-bearing: `prev` starts empty on mount,
    // so without it the first snapshot would stamp EVERY session as "active
    // just now", wipe the persisted last-active map, and disable the
    // time-window filter after every page reload.
    const bumps = new Map<string, number>()
    for (const id of next.keys()) {
      if (prev.has(id) && prev.get(id) !== next.get(id)) bumps.set(id, now)
    }
    if (bumps.size > 0) {
      const merged = { ...lastActiveRef.current }
      for (const [id, ts] of bumps) merged[id] = ts
      // Persist OUTSIDE the state updater: updaters must stay pure (StrictMode
      // double-invokes them, and a write inside would also duplicate per bump).
      saveLastActive(merged)
      setLastActive(merged)
    }
    // A session that starts a new round loses its stale "round done" mark.
    const newDone = new Set(doneIdsRef.current)
    for (const id of next.keys()) {
      if (next.get(id)) newDone.delete(id)
    }
    // Queue finished rounds as pending alerts: the toast is emitted by the
    // poll driver below once the Host turn-end reason is known (or immediately
    // when no Host is present), so error/aborted rounds get the right kind.
    for (const row of finished) {
      // An archived Session raises no reminder: the user put its work away, and
      // the Host archives only after stopping what ran.
      if (isArchived(row.id)) continue
      // Subagents are filtered out by default — skip them entirely unless
      // "show subagents" is enabled (then they show up and notify too).
      if (row.origin === 'subagent' && !cfg.showSubagents) continue
      // Current session: skip only while the user is looking at it AND has not
      // opted in; once they are away, the round still notifies. Exception:
      // rounds that stop waiting for the user's input/confirmation always
      // notify — "your turn" is the one case the user must not miss, even
      // while looking at the page (the ordinary "round done" can stay silent).
      if (row.id === currentId && !cfg.notifyCurrent && !userAway && !row.pendingInteraction) continue
      newDone.add(row.id)
      // Base kind from what the client alone can observe; the Host reason may
      // refine it to error / aborted / blocked / max-tokens / interrupted.
      const baseKind: ToastKind = row.pendingInteraction
        ? interactionKind(row.pendingInteraction)
        : row.origin === 'subagent'
          ? 'subagent'
          : 'done'
      // Round number as observed by this widget: every finished edge counts as
      // one round (goal-mode multi-rounds included). The Host's cumulative
      // count replaces this in flushPending when available.
      roundsRef.current.set(row.id, (roundsRef.current.get(row.id) ?? 0) + 1)
      // The pending slot is one per session: if an earlier alert for the same
      // session is STILL waiting for its Host reason, a new round would
      // overwrite (and silently drop) it — emit the earlier one now with its
      // base kind so no finished round goes unnotified.
      const previous = pendingRef.current.get(row.id)
      if (previous !== undefined && previous.immediate !== true && settingsRef.current.notify) {
        appendToasts([{
          key: ++toastKeyRef.current,
          sessionId: previous.sessionId,
          title: previous.title,
          at: previous.at,
          kind: previous.baseKind,
          round: previous.round,
        }])
      }
      pendingRef.current.set(row.id, {
        at: now,
        baseKind,
        title: row.displayTitle || row.id,
        sessionId: row.id,
        round: roundsRef.current.get(row.id) ?? 1,
      })
    }
    // Interaction pauses (approval / plan-review / question): a session that
    // stops to wait for the user mid-turn does NOT flip `running`, so the
    // round-edge loop above never fires for it. Watch pendingInteraction
    // APPEARANCE instead. Rows that finished a round in the same run were
    // already queued above (their base kind reflects the interaction); the
    // `tracked` guard skips pre-existing pending states on first mount, so
    // only pauses that happen while the widget is open notify.
    const finishedIds = new Set<string>(finished.map((row) => row.id))
    // byId is keyed by SessionId (a branded string); index through a plain view.
    const byId = sessions.byId as Readonly<Record<string, MonitorSessionRow>>
    for (const id of next.keys()) {
      const row = byId[id]
      if (!row) continue
      const prevKind = prevInteractionRef.current.get(id)
      const wasPending = prevKind !== undefined
      const nowPending = row.pendingInteraction !== undefined
      const tracked = prevInteractionRef.current.has(id)
      prevInteractionRef.current.set(id, row.pendingInteraction)
      // Closed edge: a pause ended (or changed kind) while the widget is open —
      // relay it so the Host inbox resolves the record.
      if (tracked && wasPending && !nowPending) {
        relayInteraction(id, interactionRelayKind(prevKind), 'closed')
        continue
      }
      if (!tracked || !nowPending || wasPending) continue
      if (finishedIds.has(id)) continue
      // An archived Session raises no reminder. The closed edge above still
      // runs: if a pause was open when the user archived (archiving stops the
      // work), the Host inbox record must be resolved rather than dangle.
      if (isArchived(id)) continue
      if (row.origin === 'subagent' && !cfg.showSubagents) continue
      // Interaction toasts are exempt from the current-session suppression —
      // "your turn" must not be missed even while looking at the page (same
      // rule as the round-edge path). Emitted immediately: no turn/end record
      // exists to wait for. Also relay the pause into the Host inbox so the
      // desktop widget sees it.
      relayInteraction(id, interactionRelayKind(row.pendingInteraction), 'open', row.displayTitle || row.id)
      pendingRef.current.set(row.id, {
        at: now,
        baseKind: interactionKind(row.pendingInteraction),
        title: row.displayTitle || row.id,
        sessionId: row.id,
        round: roundsRef.current.get(row.id) ?? 1,
        immediate: true,
      })
    }
    // Compare by CONTENT, not size: a snapshot where one session's mark is
    // added and another's removed keeps the same size — skipping then would
    // lose the new mark and keep the stale one (and doneIdsRef would lag too).
    if (!sameSet(newDone, doneIdsRef.current)) setDoneIds(newDone)
    // With no Host reachable, emit pending toasts immediately instead of
    // waiting for the next poll.
    flushPending()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions, runningById, archivedIds])

  /** Append toasts with the mode's dedupe/eviction policy (newest first). */
  function appendToasts(emit: Toast[]): void {
    if (emit.length === 0) return
    setToasts((prevToasts) => {
      if (settingsRef.current.notifyMode === 'confirm') {
        // Confirm mode: a session's newer round replaces its older toast, and
        // unconfirmed toasts are never evicted by new arrivals. Newest first.
        const deduped = prevToasts.filter((t) => !emit.some((nt) => nt.sessionId === t.sessionId))
        return [...emit, ...deduped].slice(0, MAX_CONFIRM_TOASTS)
      }
      // Auto mode: newest first, oldest dropped beyond the stack cap.
      return [...emit, ...prevToasts].slice(0, MAX_TOASTS)
    })
  }

  /**
   * Emit toasts (and browser notifications) for finished rounds once their
   * Host turn-end reason is known. Without a Host, pending rounds flush with
   * their base kind right away; with one, each poll resolves the reason (or a
   * stale fallback kicks in after 12s for rounds the Host never saw).
   */
  function flushPending(): void {
    const cfg = settingsRef.current
    const pending = pendingRef.current
    if (pending.size === 0) return
    const now = Date.now()
    const host = hostStatusRef.current
    const emit: Toast[] = []
    const settled: string[] = []
    for (const [sessionId, alert] of pending) {
      // Archived between the round edge and this flush: the queued alert is
      // dropped rather than emitted — a Session the user put away must not pop a
      // toast or a system notification. (This closure is refreshed every render,
      // so it reads the current archive set.)
      if (isArchived(sessionId)) {
        settled.push(sessionId)
        continue
      }
      const rec = reasonsRef.current[sessionId]
      // The Host records the turn-end at event wall time, which precedes the
      // client's running-flip detection (the status frame arrives after the
      // event). A record matches THIS round when it sits in a window
      // immediately BEFORE the alert — a record strictly after the detection
      // belongs to a later round, so it must not mislabel this toast.
      const recFresh = rec !== undefined && rec.at <= alert.at && rec.at >= alert.at - REASON_FRESH_WINDOW_MS
      const stale = now - alert.at > 12_000
      let kind: ToastKind
      if (alert.immediate === true) {
        // Interaction pauses carry no turn/end record — the kind is known now.
        kind = alert.baseKind
      } else if (host === 'down' || stale) {
        kind = alert.baseKind
      } else if (recFresh) {
        kind = mapReasonKind(rec.reason, alert.baseKind)
      } else {
        // Wait for the next poll to resolve the reason.
        continue
      }
      // Round number: the Host's cumulative per-session count is authoritative
      // when fresh (it counts every turn/end, surviving page reloads); the
      // widget's own observed count is the fallback (Host down / stale).
      const round = recFresh && rec.round !== undefined ? rec.round : alert.round
      emit.push({ key: ++toastKeyRef.current, sessionId, title: alert.title, at: alert.at, kind, round })
      settled.push(sessionId)
    }
    for (const id of settled) pending.delete(id)
    if (emit.length === 0) return
    // The chime is an audible alert for when the user is NOT looking at the
    // page (a background tab can still play it); while they are present the
    // visual toast is enough — same away-gate as the system notification.
    if (cfg.sound && isUserAway()) playChime()
    if (cfg.notify) appendToasts(emit)
    // The system notification exists to reach the user while they are NOT
    // looking at the page (tab hidden / window unfocused): the in-page toast
    // already covers the "user is here" case, so skip the OS-level popup then.
    if (cfg.browserNotify && isUserAway()) {
      for (const toast of emit) {
        const copy = toastCopy(t, toast.kind)
        sendBrowserNotify(copy.title, copy.body(toast.title, toast.round), toast.sessionId)
      }
    }
  }

  // Poll the Host status route (turn-end reasons + executing tools) and drive
  // the pending-alert queue. Polled unconditionally: the same response feeds
  // the row progress labels ("正在执行 …"), which must stay fresh even when
  // the user disabled both notification surfaces.
  useEffect(() => {
    let cancelled = false
    const tick = async (): Promise<void> => {
      let up: boolean
      try {
        const res = await fetch(STATUS_ROUTE, { cache: 'no-store' })
        if (!res.ok) throw new Error(`status ${res.status}`)
        const body: any = await res.json()
        if (cancelled) return
        // A null/array `sessions` would poison reasonsRef and crash the next
        // flushPending lookup — only accept a plain object.
        if (body && body.ok && body.value && typeof body.value.sessions === 'object'
          && body.value.sessions !== null && !Array.isArray(body.value.sessions)) {
          reasonsRef.current = body.value.sessions
        }
        // Same guard for the tools table; content-compare so an unchanged
        // table does not re-render the panel every poll.
        if (body && body.ok && body.value && typeof body.value.tools === 'object'
          && body.value.tools !== null && !Array.isArray(body.value.tools)) {
          const next: Record<string, CurrentTool> = {}
          for (const [id, tool] of Object.entries(body.value.tools)) {
            if (tool !== null && typeof tool === 'object'
              && typeof (tool as CurrentTool).name === 'string'
              && typeof (tool as CurrentTool).at === 'number') {
              next[id] = { name: (tool as CurrentTool).name, at: (tool as CurrentTool).at }
            }
          }
          setTools((prev) => (sameTools(prev, next) ? prev : next))
        }
        // Cumulative round counts: same plain-object guard; numbers only.
        if (body && body.ok && body.value && typeof body.value.rounds === 'object'
          && body.value.rounds !== null && !Array.isArray(body.value.rounds)) {
          const next: Record<string, number> = {}
          for (const [id, count] of Object.entries(body.value.rounds)) {
            if (typeof count === 'number' && Number.isFinite(count)) next[id] = count
          }
          roundsHostRef.current = next
        }
        up = true
      } catch {
        if (cancelled) return
        up = false
      }
      hostStatusRef.current = up ? 'up' : 'down'
      flushPendingRef.current()
    }
    void tick()
    const id = window.setInterval(() => { void tick() }, POLL_INTERVAL_MS)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [])

  // Unread inbox badge: poll the Host inbox count independently of the toast
  // settings — the inbox is the durable "not handled yet" surface, so it must
  // light up even when round-completion toasts are off. An absent host (route
  // 404) keeps the last value (0), degrading gracefully. Each tick first retries
  // any inbox ack that did not commit, so the red dot can't be stranded on a
  // session the user already opened.
  useEffect(() => {
    let cancelled = false
    const tick = async (): Promise<void> => {
      try {
        await flushPendingAck()
        if (cancelled) return
        const res = await fetch(INBOX_ROUTE, { cache: 'no-store' })
        if (!res.ok) throw new Error(`inbox ${res.status}`)
        const body: any = await res.json()
        if (cancelled) return
        applyInboxSnapshot(body)
      } catch { /* host absent → keep last */ }
    }
    void tick()
    const id = window.setInterval(() => { void tick() }, INBOX_POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(id)
    }
  }, [])

  // Auto-dismiss toasts in 'auto' mode (timers restart on any toast change).
  useEffect(() => {
    if (settings.notifyMode !== 'auto' || toasts.length === 0) return
    const timers = toasts.map((toast) =>
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.key !== toast.key))
      }, settings.autoDismissSec * 1000))
    return () => timers.forEach((id) => window.clearTimeout(id))
  }, [toasts, settings.notifyMode, settings.autoDismissSec])

  // Keep a free/stored position inside the viewport: clamp once when it
  // changes, and again whenever the window resizes. The window-size sources
  // are not reactive by themselves, so an explicit resize listener is
  // required — a deps-array-only version would never re-run on resize.
  useEffect(() => {
    if (!pos) return
    const clamp = (): void => {
      const rect = anchorRef.current?.getBoundingClientRect()
      if (!rect) return
      const current = posRef.current ?? pos
      const p = clampToViewport(current.x, current.y, rect.width, rect.height)
      if (p.x !== current.x || p.y !== current.y) {
        posRef.current = p
        setPos(p)
        savePos(p)
      }
    }
    clamp()
    window.addEventListener('resize', clamp)
    return () => window.removeEventListener('resize', clamp)
  }, [pos])

  /**
   * Running subagent count per session (shown as a 子×N badge on the row).
   * Aggregates the WHOLE descendant chain, not just direct children: every
   * running subagent contributes +1 to each ancestor up its parent line, so a
   * main session counts all nested subagents working under it (a nested
   * subagent's own row, when visible, counts only what is under it).
   */
  const runningSubagentsByParent = useMemo(() => {
    const map = new Map<string, number>()
    for (const id of sessions.ids) {
      const row = sessions.byId[id]
      if (!row || row.origin !== 'subagent' || !isRunning(id) || !row.parentId) continue
      // An archived child is a child the user put away; it never keeps a
      // parent's 子×N badge alive (the Host stops its work when archiving).
      if (isArchived(id)) continue
      const seen = new Set<string>()
      // byId is keyed by SessionId (a branded string); the ancestor chain walks
      // parentId strings, so index through a plain-string view.
      const byId = sessions.byId as Readonly<Record<string, MonitorSessionRow>>
      let pid: string | undefined = row.parentId
      while (pid !== undefined && !seen.has(pid)) {
        seen.add(pid)
        map.set(pid, (map.get(pid) ?? 0) + 1)
        pid = byId[pid]?.parentId
      }
    }
    return map
  }, [sessions, runningById, archivedIds])

  // Only the Sessions that can have a roster are watched (running, already
  // holding a live job, or the current one) — 0.1.7 serves rosters per Session,
  // so watching the whole list would keep one stream open per Session. Archived
  // Sessions are skipped: they are hidden here, and the Host stopped their work.
  const watchedIds = useMemo(
    () => sessions.ids.filter((id) => !isArchived(id)),
    [sessions, archivedIds],
  )
  const jobRows = useWatchedJobRows((rows) => jobWatchTargets(
    watchedIds,
    isRunning,
    rows,
    currentId === undefined || isArchived(currentId) ? undefined : currentId,
  ))

  /**
   * Live background-job count per session (shown as a 后×N badge on the row).
   * 0.1.7 removed the runtime's global `session/jobs` mirror
   * (`SessionListState.jobsBySession`): rosters now come from `ctx.jobs`, one
   * reference-counted `job.list` stream per watched session (see
   * ./jobs-bridge.ts). Only still-executing jobs (`running` / `stopping`) count:
   * settled jobs (`completed` / `killed` / `failed`) linger in the registry
   * until the owner session is disposed, so including them would show stale
   * totals.
   */
  const runningJobsBySession = useMemo(() => {
    const map = new Map<string, number>()
    for (const id of sessions.ids) {
      const jobs = jobRows[id]
      if (!jobs || jobs.length === 0) continue
      let n = 0
      for (const job of jobs) {
        if (job.status === 'running' || job.status === 'stopping') n++
      }
      if (n > 0) map.set(id, n)
    }
    return map
  }, [sessions, jobRows])

  // Sessions currently doing work: in a turn, or not in a turn but with
  // subagents / background jobs executing. Feeds the header and collapsed-pill
  // counts — a parent waiting on running subagents is not idle, so it must
  // count. Placed after the two busyness sources (TDZ — see the rows memo).
  const busyCount = useMemo(
    () => sessions.ids.reduce((n, id) => {
      const row = sessions.byId[id]
      if (!row || row.blank) return n
      if (row.origin === 'subagent' && !settings.showSubagents) return n
      // An archived Session is not "busy" for the header count: the user put it
      // away, and the list hides it entirely.
      if (isArchived(id)) return n
      if (isRunning(id)) return n + 1
      // A session pausing for the user's input/confirmation is not idle — it
      // counts as needing attention (and stays visible, see the rows memo).
      if (row.pendingInteraction !== undefined) return n + 1
      if ((runningSubagentsByParent.get(id) ?? 0) > 0 || (runningJobsBySession.get(id) ?? 0) > 0) return n + 1
      return n
    }, 0),
    [sessions, runningById, archivedIds, settings.showSubagents, runningSubagentsByParent, runningJobsBySession],
  )

  // The visible rows projection. Deliberately placed after the two busyness
  // sources above: it reads runningSubagentsByParent / runningJobsBySession,
  // and JavaScript's temporal dead zone would throw if it ran before them.
  const { rows, hiddenCount } = useMemo(() => {
    // Archived Sessions are dropped up front: they are the user's "put away",
    // and the row set, the busy ranking, the time-window filter and the hidden
    // count must all agree on that. `SessionRowState.archivedSessionIds` is the
    // harness's own visibility rule (its default sidebar filter hides them too).
    const live = sessions.ids
      .map((id) => sessions.byId[id])
      .filter((row): row is MonitorSessionRow =>
        !!row && !row.blank && !isArchived(row.id)
        && (settings.showSubagents || row.origin !== 'subagent'))
    // "Busy" rows are still doing work even though the session itself is not
    // in a turn: it has subagents or background jobs executing. They are
    // treated like running rows — ranked on top and kept visible by the time
    // window. The "busy only" filter keeps both running AND busy rows (hiding
    // only genuinely idle ones), consistent with the busy-status labeling.
    const busyIds = new Set<string>()
    for (const row of live) {
      if (isRunning(row.id)) continue
      // A session pausing for the user's input/confirmation is not idle: it
      // must stay visible (time-window exemption) and rank on top — "your
      // turn" is the row most worth seeing.
      if (row.pendingInteraction !== undefined) { busyIds.add(row.id); continue }
      if ((runningSubagentsByParent.get(row.id) ?? 0) > 0 || (runningJobsBySession.get(row.id) ?? 0) > 0) {
        busyIds.add(row.id)
      }
    }
    const windowMs = settings.timeWindowMin * 60_000
    const inWindow = windowMs > 0
      ? live.filter((row) => {
          // Running and busy sessions are always recent — never hide them.
          if (isRunning(row.id) || busyIds.has(row.id)) return true
          // The current session is always visible too — never hide what the
          // user is actively using, even when its updatedAt is old.
          if (row.id === currentId) return true
          return now - Math.max(row.updatedAt, lastActive[row.id] ?? 0) <= windowMs
        })
      : live
    const visible = settings.runningOnly ? inWindow.filter((row) => isRunning(row.id) || busyIds.has(row.id)) : inWindow
    // The "N older sessions hidden" hint is about the time window only: in
    // busy-only mode the idle rows are hidden by that switch, not by time,
    // so counting them here would mislead.
    const hiddenCount = settings.runningOnly ? 0 : live.length - visible.length
    return { rows: orderRows(visible, doneIds, busyIds), hiddenCount }
  }, [sessions, runningById, archivedIds, settings.runningOnly, settings.timeWindowMin, settings.showSubagents, lastActive, now, doneIds, runningSubagentsByParent, runningJobsBySession])

  /**
   * Whether any visible row has SEVERAL kinds of work in flight at once (a turn
   * + subagents, subagents + background jobs, all three — goal rows excluded,
   * their bar is determinate). Those rows rotate their progress accent/label
   * through the active kinds, so a session running subagents AND background
   * jobs no longer hides one behind the other. One shared interval drives the
   * whole list (kept in step, and only while such a row is on screen).
   */
  const rotatingProgressVisible = !collapsed && rows.some((row) => {
    const goal = goalProjectionOf(row)?.goal
    if (goal !== undefined && goal.phase !== 'complete') return false
    let kinds = 0
    if (isRunning(row.id)) kinds++
    if ((runningSubagentsByParent.get(row.id) ?? 0) > 0) kinds++
    if ((runningJobsBySession.get(row.id) ?? 0) > 0) kinds++
    return kinds > 1
  })

  useEffect(() => {
    if (!rotatingProgressVisible) return
    const id = window.setInterval(() => {
      setProgressPhase((p) => (p + 1) % PROGRESS_ROTATE_STEPS)
    }, PROGRESS_ROTATE_MS)
    return () => window.clearInterval(id)
  }, [rotatingProgressVisible])

  /**
   * Arm the row badge-strip marquee (see .metaTrack). A strip only slides when
   * its badges are wider than the line — the common row fits — and the shift is
   * a layout fact CSS cannot derive (it depends on the chip widths AND on the
   * time + status text beside them), so it is measured from the DOM after render
   * and published as `--marquee-shift` / `--marquee-duration` on the strip. Only
   * changed values are written, so the 1s `now` re-render costs no style work;
   * the measurement itself re-runs every tick because `rows` is rebuilt from
   * `now` (see the visible-rows memo) — so a wider/narrower time label cannot
   * leave a stale shift behind. While collapsed there are no rows and this is a
   * no-op.
   */
  useEffect(() => {
    const root = anchorRef.current
    if (collapsed || root === null) return
    for (const strip of root.querySelectorAll<HTMLElement>('[data-meta-strip]')) {
      const track = strip.firstElementChild
      if (!(track instanceof HTMLElement)) continue
      const shift = track.offsetWidth - strip.clientWidth
      if (shift <= 0) {
        if (strip.hasAttribute('data-marquee')) {
          strip.removeAttribute('data-marquee')
          strip.style.removeProperty('--marquee-shift')
          strip.style.removeProperty('--marquee-duration')
        }
        continue
      }
      // The travel leg is 38% of the cycle (see @keyframes metaMarquee); ~18px/s
      // keeps long and short shifts at a comparable reading speed.
      const duration = Math.min(26, Math.max(8, shift / 6.8))
      const shiftPx = `${shift}px`
      if (strip.style.getPropertyValue('--marquee-shift') !== shiftPx) {
        strip.style.setProperty('--marquee-shift', shiftPx)
        strip.style.setProperty('--marquee-duration', `${duration.toFixed(1)}s`)
      }
      if (!strip.hasAttribute('data-marquee')) strip.setAttribute('data-marquee', '')
    }
  }, [rows, collapsed, width])

  /** Close the live system notification for one session (no-op when none is showing). */
  function closeBrowserNotify(sessionId: string): void {
    const inst = notifyInstRef.current.get(sessionId)
    if (!inst) return
    notifyInstRef.current.delete(sessionId)
    try { inst.close() } catch { /* notification already gone */ }
  }

  /** Send a cross-tab sync message (no-op when the channel is unavailable). */
  function broadcastSync(msg: SyncMessage): void {
    try {
      syncChannelRef.current?.postMessage(msg)
    } catch { /* channel unavailable */ }
  }

  /**
   * Opening a session consumes its inbox records too: the user is looking at it
   * now, so mark that session's unread records read (Host ack) and refresh the
   * red dot — actively clicking a session therefore decrements its own red-dot
   * count without waiting for the next poll. Idempotent (and free when the
   * session has no records: the Host acks nothing).
   */
  function ackOpenedSession(sessionId: string): void {
    // A per-session handle is the user's newest intent: drop any outstanding
    // "mark all read" ack so it cannot silently clear the rest of the inbox.
    pendingAckAllRef.current = false
    pendingAckRef.current.add(sessionId)
    void flushPendingAck()
      .then(() => refreshInbox())
      .catch(() => { /* host absent — the next poll retries */ })
  }

  function handleOpen(sessionId: string): void {
    const next = new Set(doneIdsRef.current)
    next.delete(sessionId)
    setDoneIds(next)
    // Opening a session consumes its completion notice — dismiss any system
    // notification still showing for it too (cross-channel link).
    closeBrowserNotify(sessionId)
    // A round whose Host reason was still pending must not toast after the
    // session is already open — drop the queued alert.
    pendingRef.current.delete(sessionId)
    // A completion acknowledged here is acknowledged everywhere (other tabs).
    broadcastSync({ type: 'opened', sessionId })
    // ...and the same goes for its inbox records (red-dot count). Acked BEFORE
    // the jump so a throwing open() cannot skip the acknowledgment.
    ackOpenedSession(sessionId)
    open(sessionId)
  }

  /** Mark one session's inbox records read (POST ack; resolves when the Host
   *  committed, rejects when it is unreachable). */
  function ackSession(sessionId: string): Promise<void> {
    return fetch(INBOX_ACK_ROUTE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId }),
      cache: 'no-store',
    }).then((res) => {
      if (!res.ok) throw new Error(`ack ${res.status}`)
    })
  }

  /** Mark every inbox record read (POST ack { all: true }); rejects when the
   *  Host is unreachable. */
  function ackAll(): Promise<void> {
    return fetch(INBOX_ACK_ROUTE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ all: true }),
      cache: 'no-store',
    }).then((res) => {
      if (!res.ok) throw new Error(`ack ${res.status}`)
    })
  }

  /** Re-read the inbox snapshot and update the red-dot count + newest turn-end
   *  target (shared by the poll and the post-ack refresh). The red dot counts
   *  only MAIN-session TURN-END records (`RED_DOT_KINDS`: done + the terminal
   *  reasons error/blocked/max-tokens/aborted/interrupted); these are only
   *  pushed for non-subagent sessions (a subagent's finished turn is a
   *  `subagent` record on its parent). Other unread kinds stay in the desktop
   *  inbox list without raising the dot. Counted from the snapshot's `notes`, so
   *  no Host change is needed; the jump target is the newest unread turn-end
   *  record's session. */
  function applyInboxSnapshot(body: any): void {
    const value = body && body.ok ? body.value : undefined
    if (!value || typeof value.unread !== 'number' || !Array.isArray(value.notes)) return
    let redCount = 0
    let newest: string | null = null
    let newestAt = -Infinity
    for (let index = 0; index < value.notes.length; index++) {
      const note = value.notes[index]
      if (!note || typeof note.sessionId !== 'string') continue
      if (note.ackedAt !== undefined || note.resolved === true) continue
      if (!RED_DOT_KINDS.has(note.kind)) continue
      redCount++
      // Newest by EVENT time, not array position: coalesced records (`<sid>:done`)
      // refresh in place, so a later round can sit before an older record in the
      // array.
      if (typeof note.at === 'number' && note.at > newestAt) {
        newestAt = note.at
        newest = note.sessionId
      }
    }
    setInboxUnread((prev) => (prev === redCount ? prev : redCount))
    setInboxAnyUnread((prev) => (prev === value.unread ? prev : value.unread))
    newestUnreadRef.current = newest
  }

  /** Re-read the inbox snapshot and update the badge count + newest-unread
   *  target (shared by the poll and the post-ack refresh). */
  async function refreshInbox(): Promise<void> {
    const res = await fetch(INBOX_ROUTE, { cache: 'no-store' })
    if (!liveRef.current) return
    if (!res.ok) throw new Error(`inbox ${res.status}`)
    const body = await res.json()
    if (!liveRef.current) return
    applyInboxSnapshot(body)
  }

  /** Retry any inbox ack the Host did not commit. A failed ack stays in
   *  {@link pendingAckRef} / {@link pendingAckAllRef} and is retried on the
   *  next poll, so a transient Host outage no longer strands the red dot. A
   *  committed `all` supersedes the session-scoped set. */
  async function flushPendingAck(): Promise<void> {
    const pending = pendingAckRef.current
    if (pending.size > 0) {
      const targets = Array.from(pending)
      const results = await Promise.all(targets.map(async (id) => {
        try { await ackSession(id); return true } catch { return false }
      }))
      results.forEach((ok, index) => { if (ok) pending.delete(targets[index]) })
    }
    if (pendingAckAllRef.current) {
      try {
        await ackAll()
        pendingAckAllRef.current = false
        pending.clear() // `all` is a superset of any session-scoped ack
      } catch { /* keep for the next poll */ }
    }
  }

  /**
   * Unread-badge click = 处理 (handle): jump to the session of the newest unread
   * main-session turn end and mark that session's records read — the web-side
   * equivalent of the desktop inbox's 处理 + ackOnJump, and the ONLY way the red
   * dot can clear from the web widget (done/title/new-session records never
   * auto-resolve). The badge refreshes right AFTER the ack commits server-side,
   * so the red dot drops without waiting for the next 5s poll. If the ack does
   * not commit (Host unreachable), the session stays in pendingAckRef and the
   * poll retries it.
   */
  function handleInboxBadge(): void {
    const target = newestUnreadRef.current
    if (!target) return
    // A per-session handle is the user's newest intent: drop any outstanding
    // "mark all read" ack so it can't silently clear the rest of the inbox.
    pendingAckAllRef.current = false
    try { open(target) } catch { /* unknown session — still ack the records */ }
    pendingAckRef.current.add(target)
    void flushPendingAck()
      .then(() => refreshInbox())
      .catch(() => { /* host absent — the next poll retries */ })
  }

  /** "全部已读" = clear the whole badge without navigating anywhere. Marks every
   *  inbox record read; on a transient Host failure the intent stays in
   *  pendingAckAllRef and the poll retries it, so the red dot can't strand. */
  function handleAckAll(): void {
    pendingAckAllRef.current = true
    void flushPendingAck()
      .then(() => refreshInbox())
      .catch(() => { /* host absent — the next poll retries */ })
  }

  /**
   * Send a browser/system notification for one finished round. Independent of
   * the in-widget toast: only fires when the Notification API exists and the
   * permission is granted. Same-session notifications share a `tag`, so the
   * browser replaces the older one instead of stacking. Clicking the
   * notification focuses the window, jumps to the session, and dismisses the
   * matching in-page toasts — the click acknowledges that finished round.
   */
  function sendBrowserNotify(title: string, body: string, sessionId: string): void {
    try {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
      // A newer round replaces the previous notification for the same session.
      closeBrowserNotify(sessionId)
      const n = new Notification(title, {
        body,
        tag: 'dsh-smon:' + sessionId,
      })
      notifyInstRef.current.set(sessionId, n)
      n.onclose = () => { notifyInstRef.current.delete(sessionId) }
      n.onclick = () => {
        // Clicking the notification: focus the window, jump to the session
        // (which also clears its "round done" mark and closes the notification
        // itself — `close()` runs even if the jump throws), then drop the
        // matching in-page toasts: the click acknowledges that finished round,
        // so the toast's own 跳转/知道了 would be redundant.
        try { window.focus() } catch { /* focus unavailable */ }
        try { handleOpen(sessionId) } finally {
          try { n.close() } catch { /* notification already gone */ }
        }
        dismissSessionToasts(sessionId)
      }
    } catch { /* notification unavailable */ }
  }

  function dismissToast(key: number, sessionId?: string): void {
    setToasts((prev) => prev.filter((toast) => toast.key !== key))
    // An explicit dismissal acknowledges the round — sync it across tabs
    // (auto-dismissals stay local: the other tab's toast may still be unseen).
    if (sessionId !== undefined) broadcastSync({ type: 'toast-dismissed', sessionId })
  }

  /** Dismiss every in-page toast belonging to one session — the finished round
   *  was acknowledged elsewhere (currently: the system notification's click). */
  function dismissSessionToasts(sessionId: string): void {
    setToasts((prev) => prev.filter((toast) => toast.sessionId !== sessionId))
  }

  function clearDone(): void {
    setDoneIds(new Set())
    broadcastSync({ type: 'done-cleared-all' })
  }

  function startDrag(e: ReactPointerEvent<HTMLDivElement>, mode: 'move' | 'resize' | 'width'): void {
    if (e.button !== 0) return
    const target = e.currentTarget
    try { target.setPointerCapture(e.pointerId) } catch { /* jsdom */ }
    const rect = anchorRef.current?.getBoundingClientRect()
    dragRef.current = {
      mode,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originLeft: rect?.left ?? 0,
      originTop: rect?.top ?? 0,
      originRight: rect?.right ?? 0,
      startScale: scale,
      // The rendered width, not the persisted one: the viewport may have capped
      // it (see effectiveWidth), and a width drag must start from what is shown.
      startWidth: rect !== undefined && rect.width > 0 ? rect.width / (scale > 0 ? scale : 1) : widthRef.current,
      startPos: posRef.current ?? pos,
    }
    movedRef.current = false
    setDragging(true)
    e.preventDefault()
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>): void {
    const d = dragRef.current
    if (!d || d.pointerId !== e.pointerId) return
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (d.mode === 'resize') {
      if (Math.abs(dx) + Math.abs(dy) > 2) movedRef.current = true
      const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, d.startScale + (dx + dy) / 180))
      scaleRef.current = nextScale
      setScale(nextScale)
      return
    }
    if (d.mode === 'width') {
      if (Math.abs(dx) > 2) movedRef.current = true
      // Width drag from the BOTTOM-LEFT handle: the panel's right edge stays
      // put and the left edge follows the pointer, so dragging left widens it.
      // The right edge is the anchor's VISUAL right at drag start (captures the
      // zoom scale and any scrollbar; the default right-anchored panel does not
      // need its position shifted, an explicit one does).
      const rightEdge = d.originRight
      const nextWidth = nextPanelWidth({
        startWidth: d.startWidth,
        dx,
        scale: d.startScale,
        rightEdge,
      })
      widthRef.current = nextWidth
      setWidth(nextWidth)
      if (d.startPos !== null) {
        const nextX = Math.max(6, Math.round(rightEdge - nextWidth * d.startScale))
        posRef.current = { x: nextX, y: d.startPos.y }
        setPos(posRef.current)
      }
      return
    }
    if (Math.abs(dx) + Math.abs(dy) > 4) movedRef.current = true
    const rect = anchorRef.current?.getBoundingClientRect()
    // The anchor scales from its top-left corner, so the visual top-left
    // corner sits EXACTLY on the layout corner — a drag tracks the cursor 1:1
    // in visual pixels. No scale division: dividing made the panel drift at
    // zoom ≠ 1 (it ran ahead at < 1×, lagged at > 1×). The clamp uses the
    // visual (scaled) size to keep the whole rendered box inside the viewport.
    const p = clampToViewport(
      d.originLeft + dx,
      d.originTop + dy,
      rect?.width ?? PANEL_W,
      rect?.height ?? 60,
    )
    posRef.current = p
    setPos(p)
  }

  function endDrag(e: ReactPointerEvent<HTMLDivElement>): void {
    const d = dragRef.current
    if (!d || d.pointerId !== e.pointerId) return
    // A tap on the collapsed pill (no movement) re-expands the panel.
    const wasTap = d.mode === 'move' && !movedRef.current
    dragRef.current = null
    setDragging(false)
    // Persist once at drag end instead of on every pointermove: synchronous
    // localStorage writes per event were part of the drag jank.
    if (d.mode === 'resize') {
      saveScale(scaleRef.current)
    } else if (d.mode === 'width') {
      saveWidth(widthRef.current)
      // Only an explicit position moved with the width; the default anchor
      // keeps itself pinned to the right/bottom edge.
      if (posRef.current) savePos(posRef.current)
    } else if (posRef.current) {
      savePos(posRef.current)
    }
    if (wasTap && collapsed) setCollapsed(false)
  }

  const anchorStyle: CSSProperties = {
    position: 'fixed',
    zIndex: 9998,
    pointerEvents: 'auto',
    touchAction: 'none',
    transform: `scale(${scale})`,
    transformOrigin: 'top left',
  }
  if (pos) {
    anchorStyle.left = pos.x
    // Floor the first painted frame too: the mount effect clamps after paint,
    // and an unclamped frame inside the Windows caption's drag strip would let
    // a click there move the window instead of the panel.
    anchorStyle.top = Math.max(pos.y, overlayTopInset(0))
  } else {
    anchorStyle.right = DEFAULT_RIGHT
    anchorStyle.bottom = DEFAULT_BOTTOM
  }

  // Rendered width: the stored width capped to the space actually available
  // (the fixed right edge is at DEFAULT_RIGHT for the default anchor, or at
  // `pos.x` for an explicitly positioned panel). Derived, not persisted: a
  // narrower window only compresses the view, and a wider one restores the
  // user's chosen width without another drag.
  const widthLimit = Math.max(
    0,
    ((pos === null ? viewportW - DEFAULT_RIGHT : viewportW - pos.x) - 6)
      / (scale > 0 ? scale : 1),
  )
  const effectiveWidth = Math.min(Math.max(width, Math.min(MIN_WIDTH, widthLimit)), widthLimit)

  let body
  if (collapsed) {
    body = (
      <div
        className={[css.pill, dragging ? css.dragging : ''].filter(Boolean).join(' ')}
        title={t('expand')}
        onPointerDown={(e) => startDrag(e, 'move')}
      >
        <span className={css.pillIcon}>◫</span>
        <span className={css.pillText}>{t('title')}</span>
        <span className={css.pillCount}>{busyCount}</span>
        {inboxUnread > 0 && (
          <span
            className={css.pillBadge}
            title={t('inboxBadgeTitle', { count: String(inboxUnread) })}
            role="button"
            tabIndex={0}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => handleInboxBadge()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                handleInboxBadge()
              }
            }}
          >
            {inboxUnread}
          </span>
        )}
      </div>
    )
  } else {
    body = (
      <div
        className={[css.panel, dragging ? css.dragging : ''].filter(Boolean).join(' ')}
        style={{ width: effectiveWidth }}
      >
        <div className={css.header} onPointerDown={(e) => startDrag(e, 'move')}>
          <span className={css.titleDot} />
          <span className={css.title}>{t('title')}</span>
          <span className={css.count}>{t('busyCount', { count: String(busyCount) })}</span>
          {inboxUnread > 0 && (
            <button
              className={css.inboxBadge}
              title={t('inboxBadgeTitle', { count: String(inboxUnread) })}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => handleInboxBadge()}
            >
              {inboxUnread}
            </button>
          )}
          {inboxAnyUnread > 0 && (
            <button
              className={css.ackAllBtn}
              title={t('ackAll')}
              aria-label={t('ackAll')}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => handleAckAll()}
            >
              ✓
            </button>
          )}
          {cardContainerReady && (
            <button
              className={css.iconBtn}
              title={t('dockToContainer')}
              aria-label={t('dockToContainer')}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                try {
                  window.dispatchEvent(new CustomEvent('dsh.card-container.dock', { detail: 'session-monitor' }))
                } catch { /* events unavailable */ }
              }}
            >
              ⤢
            </button>
          )}
          <button
            className={css.iconBtn}
            title={t('collapse')}
            aria-label={t('collapse')}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setCollapsed(true)}
          >
            —
          </button>
        </div>
        <div className={css.list}>
          {rows.length === 0
            ? <div className={css.empty}>{settings.runningOnly ? t('noRunning') : t('noSessions')}</div>
            : rows.map((row) => {
              const isCurrent = row.id === currentId
              const done = doneIds.has(row.id)
              // Canonical liveness (see runningById): an abnormally ended turn
              // must not leave the row labelled 运行中 / 子代理执行中.
              const running = isRunning(row.id)
              const subRunning = runningSubagentsByParent.get(row.id) ?? 0
              const jobsRunning = runningJobsBySession.get(row.id) ?? 0
              // 0.2.1: the session's effective working directory (the `cd`
              // tool) is the project the session works in. It rides the TITLE
              // line as a basename chip right after the title (the full path is
              // the tooltip), not the badge strip below: the project is the
              // first context a row can name, and it must not get clipped by a
              // busy meta line.
              const cwd = workingDirectoryOf(row)
              // A path that is only separators (filesystem root) has no basename;
              // rendering an empty chip would read as a layout glitch, so skip it.
              const cwdBase = cwd === undefined ? '' : baseName(cwd)
              // A session that is not in a turn but still has subagents (or
              // background jobs) executing is "busy", not idle: label it so
              // instead of showing 空闲 next to a 子×N / 后×N badge. The busy
              // labels also win over the 本轮完成 text — "still working" is the
              // more current signal (the dot keeps its done color meanwhile).
              const busySub = !running && subRunning > 0
              const busyJobs = !running && subRunning === 0 && jobsRunning > 0
              // Plan mode: the session presented a plan and is waiting for the
              // user's review — a distinct wait worth naming (the client
              // derives `plan-review` from the plan-review-routed question
              // frame), instead of lumping it into the generic 等待输入.
              const planReview = row.pendingInteraction === 'plan-review'
              const statusText = planReview
                ? t('planReviewWait')
                : row.pendingInteraction !== undefined
                  ? t('pendingInput')
                  : running
                    ? t('running')
                    : busySub
                      ? t('subagentsActive')
                      : busyJobs
                        ? t('jobsActive')
                        : done && settings.showDone
                          ? t('roundDone')
                          : t('idle')
              const statusCls = planReview
                ? css.statusPlan
                : busySub ? css.statusSub : busyJobs ? css.statusJobs : undefined
              // ── Task-execution progress ──────────────────────────────────
              // A session with work in flight (a running turn, running
              // subagents, or background jobs) gets a thin animated bar plus a
              // label naming what is executing. Running rows name the current
              // model tool call (Host-tracked) and the in-progress round; busy
              // rows name their subagent/job load.
              //
              // GOAL MODE overrides the generic bar: when the session carries a
              // `goal` projection (a task goal is being processed — the agent
              // loops round after round toward it), the bar becomes DETERMINATE
              // — roundsStarted / maxGoalRounds is a real percentage — and the
              // label reads 「目标 第 X/Y 轮」 (+ the current tool while one is
              // executing). Paused / blocked goals stay visible even on idle
              // rows (「目标已暂停/受阻」 is worth seeing).
              const goalProj = goalProjectionOf(row)
              const goalPhase = goalProj?.goal?.phase
              const goalActive = goalProj?.goal !== undefined && goalPhase !== 'complete'
              const goalPausedOrBlocked = goalActive && (goalPhase === 'paused' || goalPhase === 'blocked')
              const goalPct = goalActive && (goalProj.goal?.maxGoalRounds ?? 0) > 0
                ? Math.min(100, Math.round(((goalProj.roundsStarted ?? 0) / (goalProj.goal?.maxGoalRounds ?? 1)) * 100))
                : undefined
              // Kinds of work in flight on this row, in display precedence.
              // This is the SINGLE source of the busy conditions: `active`
              // derives from it (plus the paused/blocked goal exception), so the
              // non-goal branch below can never run with an empty kind list.
              const progressKinds: ProgressKind[] = []
              if (running) progressKinds.push('turn')
              if (subRunning > 0) progressKinds.push('sub')
              if (jobsRunning > 0) progressKinds.push('jobs')
              const active = progressKinds.length > 0 || goalPausedOrBlocked
              let progressCls: string | undefined
              let progressLabel: string | undefined
              /** What one kind says when it owns the bar. */
              const progressLabelOf = (kind: ProgressKind): string => {
                if (kind === 'sub') return t('progressSub', { n: String(subRunning) })
                if (kind === 'jobs') {
                  // Name the first still-executing job when exactly one is
                  // running; a multi-job session just gets the count.
                  const jobs = jobRows[row.id] ?? []
                  const firstLabel = jobs.find((j) => j.status === 'running' || j.status === 'stopping')?.label
                  return firstLabel !== undefined && jobsRunning === 1
                    ? t('progressJobOne', { label: firstLabel })
                    : t('progressJobs', { n: String(jobsRunning) })
                }
                // Round number of the IN-PROGRESS turn: the Host's cumulative
                // finished-round count + 1 (accurate even for long turns — the
                // count is not TTL-pruned), else the widget's own observed
                // count + 1, else 1.
                const hostCount = roundsHostRef.current[row.id]
                const round = (hostCount ?? roundsRef.current.get(row.id) ?? 0) + 1
                const toolName = tools[row.id]?.name
                return toolName !== undefined
                  ? t('progressTool', { round: String(round), tool: toolName })
                  : t('roundOf', { n: String(round) })
              }
              if (active) {
                if (goalActive) {
                  // Goal progress wins the bar: determinate, round/cap label.
                  const cap = String(goalProj.goal?.maxGoalRounds ?? 0)
                  const started = String(goalProj.roundsStarted ?? 0)
                  if (goalPhase === 'blocked') {
                    progressCls = css.progressGoalBlocked
                    progressLabel = t('goalBlocked', { round: started, cap })
                  } else if (goalPhase === 'paused') {
                    progressCls = css.progressGoalPaused
                    progressLabel = t('goalPaused', { round: started, cap })
                  } else {
                    progressCls = css.progressGoal
                    const toolName = tools[row.id]?.name
                    progressLabel = toolName !== undefined
                      ? t('goalProgressTool', { round: started, cap, tool: toolName })
                      : t('goalProgress', { round: started, cap })
                  }
                } else {
                  // Several kinds at once (a turn with subagents and/or
                  // background jobs): ROTATE the bar through their accents and
                  // labels on the shared phase, so 子代理 (violet) and 后台任务
                  // (cyan) each get a turn instead of the lower-precedence one
                  // staying invisible. A single kind is unchanged.
                  const kind = progressKinds.length > 1
                    ? progressKinds[progressPhase % progressKinds.length]
                    : progressKinds[0]
                  progressCls = kind === 'sub'
                    ? css.progressSub
                    : kind === 'jobs' ? css.progressJobs : css.progressRunning
                  progressLabel = progressLabelOf(kind)
                }
              }
              return (
                <div
                  key={row.id}
                  className={[css.row, isCurrent ? css.current : ''].filter(Boolean).join(' ')}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleOpen(row.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      handleOpen(row.id)
                    }
                  }}
                  title={isCurrent ? undefined : t('jump')}
                >
                  <span
                    className={[
                      css.dot,
                      running ? css.dotRunning : '',
                      done && !running ? css.dotDone : '',
                    ].filter(Boolean).join(' ')}
                  />
                  <div className={css.rowMain}>
                    {/* Title + project chip share the FIRST line, and nothing
                        else: the title grows to fill the line and ellipsises
                        when over-long, so the chip is pinned to the line's RIGHT
                        end (a stable project column, not glued to the title's
                        own end). The activity time moved down to the status
                        line, where it is a sibling of the clipped badge strip and
                        stays put. */}
                    <div className={css.rowHead}>
                      <div className={css.rowTitle}>{row.displayTitle || row.id}</div>
                      {/* Project chip (0.2.1 `workingDirectory` projection): the
                          right end of the title line, after the title. */}
                      {cwdBase !== ''
                        ? <span className={[css.badge, css.cwdBadge].filter(Boolean).join(' ')} title={cwd}>{cwdBase}</span>
                        : null}
                    </div>
                    <div className={css.rowMeta}>
                      {/* One line, never wrapped: the badges sit on a track inside
                          a clipped strip (a marquee carries the overflow, see
                          .metaTrack), while the time and status stay outside it
                          and can never scroll away. A wrap would cost the row a
                          whole extra line. */}
                      <div className={css.metaStrip} data-meta-strip="">
                        <div className={css.metaTrack}>
                          {row.origin === 'subagent' ? <span className={css.badge}>{t('subagent')}</span> : null}
                          {isCurrent ? <span className={css.badge}>{t('current')}</span> : null}
                          {subRunning > 0
                            ? <span className={[css.badge, css.subBadge].filter(Boolean).join(' ')}>{t('subagentsRunning', { n: String(subRunning) })}</span>
                            : null}
                          {jobsRunning > 0
                            ? <span className={[css.badge, css.jobsBadge].filter(Boolean).join(' ')}>{t('jobsRunning', { n: String(jobsRunning) })}</span>
                            : null}
                          {/* Harness 0.2.1 list-row diagnostic: a session whose log
                              format predates the current one opens by migrating on
                              first access. The chip explains the extra open no other
                              row needs; absent `formatStatus` means the row is fine. */}
                          {row.formatStatus === 'migration-required'
                            ? <span className={[css.badge, css.formatBadge].filter(Boolean).join(' ')} title={t('formatMigrationHint')}>{t('formatMigration')}</span>
                            : null}
                        </div>
                      </div>
                      {/* Activity time: the newer of the host's updatedAt (prompt
                          time) and the widget's last-observed activity, so a busy
                          row whose updatedAt is stale still shows "recent". It is
                          a sibling of the strip above (never clipped/scrolled). */}
                      <span className={css.time}>{formatAgo(Math.max(row.updatedAt, lastActive[row.id] ?? 0), now, t)}</span>
                      <span className={[css.status, statusCls ?? ''].filter(Boolean).join(' ')}>
                        {statusText}
                      </span>
                    </div>
                    {active && progressCls !== undefined
                      ? (
                        <div className={css.progress}>
                          <div
                            className={[css.progressBar, progressCls].filter(Boolean).join(' ')}
                            role="progressbar"
                            aria-valuemin={0}
                            aria-valuemax={goalActive ? goalProj.goal?.maxGoalRounds ?? 0 : undefined}
                            aria-valuenow={goalActive ? goalProj.roundsStarted ?? 0 : undefined}
                            aria-label={progressLabel}
                          >
                            {/* Determinate goal fill: rounds-started / round-cap
                                as a real percentage (goal mode only — the
                                generic bars stay indeterminate sweeps). */}
                            {goalPct !== undefined
                              ? <div className={css.progressFill} style={{ width: `${goalPct}%` }} />
                              : null}
                          </div>
                          {progressLabel !== undefined
                            ? <div className={css.progressLabel}>{progressLabel}</div>
                            : null}
                        </div>
                      )
                      : null}
                  </div>
                </div>
              )
            })}
        </div>
        {doneIds.size > 0 && !settings.runningOnly
          ? (
            <div className={css.footer}>
              {hiddenCount > 0
                ? <span className={css.footerHint}>{t('hiddenRecent', { n: String(hiddenCount) })}</span>
                : null}
              <button className={css.clearBtn} onClick={clearDone}>{t('clearDone')}</button>
            </div>
          )
          : hiddenCount > 0
            ? (
              <div className={css.footer}>
                <span className={css.footerHint}>{t('hiddenRecent', { n: String(hiddenCount) })}</span>
              </div>
            )
            : null}
      </div>
    )
  }

  return (
    <>
      <div
        ref={anchorRef}
        className={css.anchor}
        style={anchorStyle}
        data-widget-id="session-monitor"
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {body}
        {collapsed ? null : (
          <>
            {/* Bottom-left width handle: drag horizontally to resize the panel.
                The zoom handle stays the bottom-right corner. */}
            <div
              className={css.widthHandle}
              title={t('widthHint')}
              onPointerDown={(e) => startDrag(e, 'width')}
            />
            <div
              className={css.resize}
              title={t('resizeHint')}
              onPointerDown={(e) => startDrag(e, 'resize')}
            />
          </>
        )}
      </div>
      {toasts.length > 0
        ? (
          <div className={css.toasts}>
            {toasts.map((toast) => {
              const kindCls = toast.kind === 'approval' ? css.toastApproval
                : toast.kind === 'plan-review' ? css.toastPlanReview
                  : toast.kind === 'question' ? css.toastQuestion
                    : toast.kind === 'subagent' ? css.toastSubagent
                      : toast.kind === 'error' ? css.toastError
                        : toast.kind === 'aborted' ? css.toastAborted
                          : toast.kind === 'blocked' ? css.toastBlocked
                            : toast.kind === 'max-tokens' ? css.toastMaxTokens
                              : toast.kind === 'interrupted' ? css.toastInterrupted
                                : css.toastDone
              const copy = toastCopy(t, toast.kind)
              return (
                <div key={toast.key} className={[css.toast, kindCls].filter(Boolean).join(' ')}>
                  <div className={css.toastHead}>
                    <span className={css.toastTitle}>
                      <span className={css.toastIcon} aria-hidden="true">{toastIcon(toast.kind)}</span>
                      {copy.title}
                    </span>
                    <span className={css.toastTime}>{formatAgo(toast.at, now, t)}</span>
                  </div>
                  <div className={css.toastBody}>{copy.body(toast.title, toast.round)}</div>
                  <div className={css.toastActions}>
                    <button
                      className={css.jumpBtn}
                      onClick={() => { handleOpen(toast.sessionId); dismissToast(toast.key) }}
                    >
                      {t('jump')}
                    </button>
                    <button
                      className={css.dismissBtn}
                      onClick={() => { dismissToast(toast.key, toast.sessionId); closeBrowserNotify(toast.sessionId) }}
                    >
                      {t('dismiss')}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
          )
        : null}
    </>
  )
}
