/**
 * Desktop snapshot builder: folds the session store into the compact JSON rows
 * the standalone desktop widget polls (`/_dsh/session-monitor/sessions`).
 *
 * The row set mirrors what the web widget's `useSessions` list shows, so the
 * two monitors stay consistent: ATTACHED (in-memory) sessions plus COLD
 * persisted sessions. Everything for attached rows is derived from the store
 * and its event logs, with the archive set as the ONE exception —
 * `workspaceRegistry` is read (when composed) so a row can carry the user's
 * archive choice, which no Session fact expresses. No new peer dependencies:
 *
 *  - `running`: the last turn-boundary event wins (`turn/start` opens a turn,
 *    `turn/end` closes it; trailing non-turn events like titles or approval
 *    audit records do not change it). Equivalent to the agent's lifecycle
 *    status for live sessions.
 *  - `title`: the last `session/title` event (the same log the title service
 *    folds).
 *  - `pending`: the last approval audit event (`approval/asked` without a
 *    following `approval/decided`). Question / plan-review pendings are
 *    client-transient states that never hit the log, so they are intentionally
 *    absent from this snapshot.
 *  - `subagents`: count of LIVE child sessions with `origin === 'subagent'`
 *    whose parent is this session AND that are currently running (mirrors the
 *    browser widget's 子×N badge semantics).
 *  - `archived`: the session is in the registry-global archive set; the widget
 *    hides those rows, and the browser half reads the same set from
 *    `ctx.workspaces` directly.
 *
 * Cold rows (persisted but not attached) come from `sessionPersistence` when
 * present — the same source the official `session.list` RPC merges. Their
 * recency/blank come from the persisted projection cache through the decoded
 * read face `sessionProjections.getProjectionsFromCache(header,
 * ['sessionListMetadata'])` (0.3.0 removed the raw
 * `sessionProjectionCache.cachedSnapshot`, whose rows are no longer decoded),
 * and title / last-activity from a per-session `readFrom` probe cached with a
 * TTL so a 2s poll does not re-read every artifact. A missing persistence
 * service simply yields attached-only rows.
 *
 * Type notes: this module runs on the HOST context, where `ctx.sessions` is
 * the `dsh-session` `SessionStore`. The `dsh-api-session-controller/client`
 * module augmentation (pulled in by the browser half of this same package)
 * re-declares `Context.sessions` as the client `ISessions` face, so the store
 * is reached through an explicit cast. Plugin-merged event types
 * (`session/title`, `approval/asked`, `approval/decided`) are declared by peer
 * packages that are intentionally NOT in this package's typecheck graph, so
 * events are viewed through a loose local shape; persistence services are
 * accessed via `get()` with a loose shape for the same reason.
 *
 * @module @dsh-plugins/client-ui-session-monitor/desktop-snapshot
 */

import type { Context } from '@deepseek-ai/cordis'
import type { Session, SessionStore } from '@deepseek-ai/dsh-session'
import { stat } from 'node:fs/promises'

/** One row of the desktop monitor snapshot. */
export interface DesktopSessionRow {
  /** The host session id. */
  readonly sessionId: string
  /** Last accepted title (absent while the session is still untitled). */
  readonly title?: string
  /** Whether a turn is currently open (the agent is mid-loop). */
  readonly running: boolean
  /** No turn has run yet (fresh, list-hidden sessions). */
  readonly blank: boolean
  /** List-parity recency: creation time or the last user prompt, whichever is newer. */
  readonly updatedAt: number
  /** Wall time of the newest event in the log (actual last activity). */
  readonly lastActive: number
  /** Coarse product classification for subagent children. */
  readonly origin?: 'subagent'
  /** The session this one was forked from (seed lineage). */
  readonly parentSessionId?: string
  /** An approval question is currently waiting for a decision. */
  readonly pending?: 'approval'
  /** Live running subagent children count (parent-row 子×N badge). */
  readonly subagents: number
  /** The session's effective working directory: the header's original project,
   *  overridden by the newest `working-directory/change` (the 0.2.1 `cd` tool).
   *  Absent when no directory is recorded. */
  readonly cwd?: string
  /** Durable log-format classification of the stored artifact (0.2.1
   *  `SessionPersistenceSnapshot.formatStatus`): `migration-required` means the
   *  session opens by migrating its log on first access. Present only for cold
   *  rows whose backend reports it; absent for attached sessions (already
   *  current) and for backends without versioned artifact metadata. */
  readonly formatStatus?: 'current' | 'migration-required'
  /** Background-job load for this session, folded from the 0.2.1 durable
   *  `job/registered` / `job/settled` events: `running` = registered but not
   *  settled; `failed` = settled with status `failed` in the current turn.
   *  Absent when the session has neither. */
  readonly jobs?: {
    /** Jobs still executing. */
    readonly running: number
    /** Jobs that failed in the current turn. */
    readonly failed: number
  }
  /** The session's current task goal (folded from `goal/change` log events),
   *  absent when no goal exists (or after a clear tombstone). Drives the
   *  determinate "目标 第 X/Y 轮" progress bar in the desktop list. */
  readonly goal?: {
    /** Durable lifecycle phase: active / paused / blocked / complete. */
    readonly phase: string
    /** Total admitted goal-round cap. */
    readonly maxGoalRounds: number
    /** Highest admitted round for the goal. */
    readonly roundsStarted: number
  }
  /** Whether this row came from persistence (not attached in this process). */
  readonly cold?: boolean
  /** In the registry-global archive set: the user put this Session away, so the
   *  widget hides it (the web half reads the same set from `ctx.workspaces`).
   *  Absent for every unarchived row. */
  readonly archived?: true
}

/** A snapshot of sessions for the desktop widget. */
export interface DesktopSnapshot {
  /** Snapshot wall time (Unix epoch milliseconds). */
  readonly at: number
  /** Sessions: attached (creation order) + cold persisted, unsorted. */
  readonly sessions: readonly DesktopSessionRow[]
}

/** Loose event view: covers the base event vocabulary plus plugin-merged
 *  types (`session/title`, `approval/asked`, `approval/decided`,
 *  `goal/change`) without pulling those peer packages into the typecheck
 *  graph. */
interface AnyEvent {
  readonly type: string
  readonly time: number
  readonly data: {
    readonly title?: string
    readonly source?: { readonly kind?: string }
    /** goal/change mutation fields (see the goal domain's GoalChangeMeta). */
    readonly operation?: string
    readonly roundsStarted?: number
    readonly goal?: {
      readonly phase?: string
      readonly maxGoalRounds?: number
    }
    /** `working-directory/change` mutation: the session's effective directory. */
    readonly cwd?: string
    /** `job/registered` / `job/settled` identity (0.2.1 durable job events). */
    readonly jobId?: string
    /** Job producer kind (bash / pwsh / terminal / workflow …). */
    readonly kind?: string
    /** Producer-supplied job label. */
    readonly label?: string
    /** `job/settled` terminal outcome: completed / killed / failed. */
    readonly status?: string
    /** Registration time (ms) carried by both job events. */
    readonly startedAt?: number
    /** Settlement time (ms) carried only by `job/settled`. */
    readonly finishedAt?: number
  }
}

/** Loose view of the persisted session header (`dsh-session` SessionHeader). */
interface LooseHeader {
  readonly id: string
  readonly createdAt: number
  readonly cwd?: string
  readonly parentSession?: string
  readonly origin?: 'subagent'
  /** Attached by {@link looseMeta} from a 0.2.1 snapshot entry. */
  readonly formatStatus?: 'current' | 'migration-required'
  /** Physical artifact bytes, attached by {@link looseMeta} (0.2.1 jsonl listing). */
  readonly sizeBytes?: number
  /** 0.3.0 backend-resolved artifact location, attached by {@link looseMeta}. */
  readonly location?: { readonly kind?: string; readonly path?: string }
}

/** Loose view of one 0.2.1 persistence listing entry (`SessionPersistenceSnapshot`). */
interface LooseSnapshot {
  readonly header: LooseHeader
  readonly formatStatus?: 'current' | 'migration-required'
  readonly sizeBytes?: number
  readonly location?: { readonly kind?: string; readonly path?: string }
}

/**
 * Normalize one `list()` entry to a header plus its 0.2.1 artifact facts.
 *
 * 0.2.1 changed `sessionPersistence.list()` from headers to snapshots
 * (`{ header, formatStatus, sizeBytes, ... }`). Older backends still answer
 * bare headers; both shapes are accepted here so a cold listing works across
 * harness versions, and the 0.2.1 classification/size ride along for the
 * blank probe and the format chip.
 * @param entry - one listing entry in either shape.
 * @returns the header fields plus the snapshot extras when present.
 */
function looseMeta(entry: LooseHeader | LooseSnapshot): LooseHeader {
  if (!('header' in entry)) return entry
  return {
    ...entry.header,
    ...(entry.formatStatus === undefined ? {} : { formatStatus: entry.formatStatus }),
    ...(entry.sizeBytes === undefined ? {} : { sizeBytes: entry.sizeBytes }),
    ...(entry.location === undefined ? {} : { location: entry.location }),
  }
}

/** Loose view of one 0.2.1 read handle (`SessionHandle`). */
interface LooseSessionHandle {
  read(offset?: number, length?: number): Promise<{ events: readonly AnyEvent[] }>
  close(): Promise<void>
}

/** Loose view of `ctx.sessionPersistence` (dsh-session-persistence). */
interface LoosePersistence {
  list(): Promise<readonly (LooseHeader | LooseSnapshot)[]>
  /** Pre-0.2.1 body read; still answered by older backends. */
  readFrom?(id: string, fromSeq: number): Promise<{ meta: LooseHeader; events: AnyEvent[] }>
  /** 0.2.1 body read: open a read handle, read the prefix, close it. */
  open?(id: string, access: 'read'): Promise<LooseSessionHandle>
  /** Physical per-session artifact (pre-0.2.1 JSONL backends); absent in 0.2.1. */
  locate?(meta: LooseHeader): { kind?: string; path?: string } | undefined
}

/**
 * Loose view of `ctx.sessionProjections` (dsh-session-projection), reduced to
 * the zero-I/O cached read face.
 *
 * 0.3.0 deleted `sessionProjectionCache.cachedSnapshot()` — the cache now
 * serves undecoded checkpoint rows (`checkpointRowsForHeader`) and the decode
 * step moved behind `sessionData`. The registry's `getProjectionsFromCache`
 * is that decoded replacement: it runs each unit's `view` on the stored state
 * and answers `undefined` when no stored state is usable.
 */
interface LooseProjections {
  getProjectionsFromCache(
    header: LooseHeader,
    keys?: readonly string[],
  ): { readonly values?: Record<string, unknown> } | undefined
}

/** Loose view of `ctx.workspaceRegistry` (dsh-workspace). */
interface LooseWorkspaceRegistry {
  /** Complete registry-global archive set, in archive order. */
  readonly archivedSessionIds?: readonly string[]
}

/**
 * The registry-global archived Session ids (empty without the registry).
 *
 * Archive membership lives on the Workspace registry rather than in any Session
 * row, so both Host readers — the snapshot's `archived` flags and the inbox
 * route's record filter — resolve it through this one helper.
 * @param ctx - host context.
 * @returns the archived Session ids as plain strings.
 */
export function archivedSessionIds(ctx: Context): ReadonlySet<string> {
  const registry = ctx.get('workspaceRegistry') as LooseWorkspaceRegistry | undefined
  const ids = registry?.archivedSessionIds
  return ids === undefined || ids.length === 0 ? EMPTY_ARCHIVED : new Set<string>(ids.map(String))
}

/** A stable empty archive set, so the common no-archive path allocates nothing. */
const EMPTY_ARCHIVED: ReadonlySet<string> = new Set<string>()

/** The session's raw event log, viewed through the loose local shape. */
export function eventsOf(session: Session): readonly AnyEvent[] {
  // `snapshotEvents()` materializes the log's cached immutable snapshot (the
  // same reference is reused until the next append), which is what the fold's
  // cheap change detection compares.
  return session.snapshotEvents() as unknown as readonly AnyEvent[]
}

/** Last accepted title from the log, or undefined while untitled. */
export function lastTitle(events: readonly AnyEvent[]): string | undefined {
  for (let index = events.length - 1; index >= 0; index--) {
    const event = events[index]
    if (event.type === 'session/title') return event.data.title
  }
  return undefined
}

/** Every row flag folded from one pass over a session's event log. */
interface FoldedSession {
  /** The last turn-boundary event wins: `turn/start` opens a turn, `turn/end`
   *  closes it, everything else leaves the state unchanged. */
  readonly running: boolean
  /** No `turn/start` has ever been seen (fresh, list-hidden sessions). */
  readonly blank: boolean
  /** The last approval audit event wins: asked without a following decided. */
  readonly pending: boolean
  /** Last accepted title (absent while the session is still untitled). */
  readonly title?: string
  /** Wall time of the newest event in the log (creation time for an empty log). */
  readonly lastActive: number
  /** List-parity recency: creation time or the last user prompt, whichever is newer. */
  readonly updatedAt: number
  /** The latest non-clear `goal/change` state (absent without a goal). */
  readonly goal?: { phase: string; maxGoalRounds: number; roundsStarted: number }
  /** Newest recorded working directory (absent = use the header's `cwd`). */
  readonly cwd?: string
  /** Background-job load (absent when nothing is running or failed). */
  readonly jobs?: { readonly running: number; readonly failed: number }
}

/** Single pass over a session's event log folding every derived flag at once —
 *  the snapshot used to scan the log up to six times per session per poll
 *  (running, blank, title, approval, last activity, updatedAt, goal), which is
 *  real waste for long logs on a 2s polling loop. */
function foldSession(events: readonly AnyEvent[], createdAt: number): FoldedSession {
  let running = false
  let sawTurnStart = false
  let pending = false
  let title: string | undefined
  let lastActive = createdAt
  let lastPromptAt: number | undefined
  let goal: { phase: string; maxGoalRounds: number; roundsStarted: number } | undefined
  /** Newest `working-directory/change` value (the 0.2.1 `cd` tool). */
  let cwd: string | undefined
  /** Start of the newest turn: job failures before it belong to older turns. */
  let lastTurnStartAt = Number.NEGATIVE_INFINITY
  /** Durable background-job states keyed by the 0.2.1 `jobId`. */
  const jobState = new Map<string, { status: string; finishedAt: number }>()
  for (const event of events) {
    if (event.type === 'turn/start') {
      running = true
      sawTurnStart = true
      lastTurnStartAt = event.time
    } else if (event.type === 'turn/end') {
      running = false
    } else if (event.type === 'session/title') {
      if (typeof event.data.title === 'string' && event.data.title.length > 0) title = event.data.title
    } else if (event.type === 'approval/asked') {
      pending = true
    } else if (event.type === 'approval/decided') {
      pending = false
    } else if (event.type === 'goal/change') {
      // The goal domain writes the COMPLETE post-mutation state in every
      // change — last-wins. A clear tombstone removes the goal; any other
      // operation replaces it (create / edit / pause / resume / complete /
      // block all carry the full snapshot).
      if (event.data.operation === 'clear') {
        goal = undefined
      } else if (event.data.goal !== null && typeof event.data.goal === 'object') {
        const snapshot = event.data.goal
        if (typeof snapshot.phase === 'string' && typeof snapshot.maxGoalRounds === 'number') {
          goal = {
            phase: snapshot.phase,
            maxGoalRounds: snapshot.maxGoalRounds,
            roundsStarted: typeof event.data.roundsStarted === 'number' ? event.data.roundsStarted : 0,
          }
        }
      }
    } else if (event.type === 'working-directory/change') {
      // 0.2.1 per-session working directory (the `cd` tool). The header keeps
      // the original project; this event is the effective directory.
      if (typeof event.data.cwd === 'string' && event.data.cwd.length > 0) cwd = event.data.cwd
    } else if (event.type === 'job/registered' || event.type === 'job/settled') {
      // 0.2.1 durable job lifecycle. Pair by the unique jobId; settlement may
      // be missing when the producer never settled (treated as still running —
      // the honest state, see the jobs README's settlement caveat).
      const jobId = event.data.jobId
      if (typeof jobId === 'string' && jobId.length > 0) {
        if (event.type === 'job/registered') {
          jobState.set(jobId, { status: 'running', finishedAt: 0 })
        } else {
          jobState.set(jobId, {
            status: typeof event.data.status === 'string' ? event.data.status : 'completed',
            finishedAt: typeof event.data.finishedAt === 'number' ? event.data.finishedAt : event.time,
          })
        }
      }
    }
    if (typeof event.time === 'number' && event.time > lastActive) lastActive = event.time
    if (event.type === 'user/message' && event.data.source?.kind === 'user') lastPromptAt = event.time
  }
  let jobsRunning = 0
  let jobsFailed = 0
  for (const state of jobState.values()) {
    if (state.status === 'running') jobsRunning++
    // Only failures from the newest turn: older failures are history, not the
    // current row's load (the inbox keeps the durable record instead).
    else if (state.status === 'failed' && state.finishedAt >= lastTurnStartAt) jobsFailed++
  }
  return {
    running,
    blank: !sawTurnStart,
    pending,
    ...(title === undefined ? {} : { title }),
    ...(goal === undefined ? {} : { goal }),
    ...(cwd === undefined ? {} : { cwd }),
    ...(jobsRunning === 0 && jobsFailed === 0 ? {} : { jobs: { running: jobsRunning, failed: jobsFailed } }),
    lastActive,
    updatedAt: Math.max(createdAt, lastPromptAt ?? 0),
  }
}

// ── cold (persisted) session merging ────────────────────────────────
/** Re-list persisted session metadata at most this often. */
const COLD_LIST_TTL_MS = 8_000
/** Per-cycle cap on cold artifact probes. Probing reads a session's WHOLE
 *  event log from disk; without a budget, a first fill or refresh burst would
 *  stall the snapshot far past the widget's fetch timeout (measured: ~12s for
 *  ~72 cold sessions). Cached rows keep the list populated meanwhile. */
const COLD_PROBE_BUDGET = 8
/** Hard time cap for one enumeration's probing (defends against single huge
 *  logs); leftover sessions are probed in later cycles. */
const COLD_PROBE_TIME_BUDGET_MS = 1500

interface ColdProbe {
  readonly row: DesktopSessionRow
  readonly at: number
}

const coldProbes = new Map<string, ColdProbe>()
let coldListAt = 0

/** Fold-cache for ATTACHED sessions: the snapshot route re-folds every attached
 *  session's whole event log on each poll, but a session log is append-only and
 *  the SAME array object lives while the session is attached — so a reference
 *  compare plus a length check is a zero-cost "unchanged" test, and an
 *  unchanged log is re-emitted from cache instead of re-scanned. A replaced
 *  array (or a same-id reused session) simply falls through to a fresh fold, so
 *  the cache can never serve stale data. At the end of each build the entries
 *  for sessions no longer attached are pruned so the cache cannot leak across a
 *  long-lived process. (Cold sessions go through probeColdSession, not here.) */
const foldCache = new Map<string, { events: readonly AnyEvent[]; len: number; folded: FoldedSession }>()

/** Mirror the gateway's `coldBlankProbeMaxBytes` default: cold-session BLANK
 *  is only derived from the log when the physical artifact is this small.
 *  Larger (or location-less / unreadable) artifacts stay VISIBLE — the same
 *  conservative degradation the web's `session.list` applies, so the desktop
 *  and web lists agree on which never-ran sessions count as blank. */
const COLD_BLANK_PROBE_MAX_BYTES = 1024

/**
 * Read one cold session's event log through whichever persistence body-read API
 * the harness answers: 0.2.1 replaced the service-level `readFrom` with
 * `open(id, 'read').read(0)` handles, while older backends still expose
 * `readFrom`. The handle is always closed (a read handle never holds write
 * ownership, but leaking one pins backend resources).
 * @param persistence - the persistence service (loose shape).
 * @param id - stored session id.
 * @returns the stored events from seq 0.
 */
async function readColdEvents(persistence: LoosePersistence, id: string): Promise<readonly AnyEvent[]> {
  if (typeof persistence.readFrom === 'function') {
    const read = await persistence.readFrom(id, 0)
    return read.events
  }
  if (typeof persistence.open === 'function') {
    const handle = await persistence.open(id, 'read')
    try {
      const read = await handle.read(0)
      return read.events
    } finally {
      await handle.close().catch(() => undefined)
    }
  }
  throw new Error('sessionPersistence offers no cold body read')
}

/** Whether the gateway would probe this cold session's log for blankness
 *  (a physical artifact at most the eligibility threshold). */
async function coldBlankEligible(persistence: LoosePersistence, meta: LooseHeader): Promise<boolean> {
  try {
    // 0.2.1 listings carry the artifact size directly; prefer it and fall back
    // to the backend-resolved path (0.3.0 `location`) or `locate` (older
    // backends) and stat the physical file.
    if (typeof meta.sizeBytes === 'number') return meta.sizeBytes <= COLD_BLANK_PROBE_MAX_BYTES
    const located = persistence.locate?.(meta) ?? meta.location
    if (!located || typeof located.path !== 'string' || located.path.length === 0) return false
    const info = await stat(located.path)
    return info.size <= COLD_BLANK_PROBE_MAX_BYTES
  } catch {
    return false
  }
}

/** Read title / last activity / updatedAt for one cold session (cached). */
async function probeColdSession(
  persistence: LoosePersistence,
  meta: LooseHeader,
  cachedMetadata: { blank?: boolean; lastPromptAt?: number } | undefined,
): Promise<DesktopSessionRow | null> {
  try {
    const events = await readColdEvents(persistence, meta.id)
    // Blank parity with the web: cached `blank: false` is trusted (a prefix
    // with a turn stays non-blank); otherwise the log decides ONLY when the
    // artifact is small enough for the web's bounded probe — larger artifacts
    // are reported non-blank there, so they must be non-blank here too.
    const blank = cachedMetadata?.blank === false
      ? false
      : (await coldBlankEligible(persistence, meta))
        ? !events.some((event) => event.type === 'turn/start')
        : false
    const title = lastTitle(events)
    let lastActive = meta.createdAt
    let cwd: string | undefined
    for (const event of events) {
      if (typeof event.time === 'number' && event.time > lastActive) lastActive = event.time
      if (event.type === 'working-directory/change'
        && typeof event.data.cwd === 'string' && event.data.cwd.length > 0) cwd = event.data.cwd
    }
    const updatedAt = Math.max(meta.createdAt, cachedMetadata?.lastPromptAt ?? 0)
    const effectiveCwd = cwd ?? meta.cwd
    return {
      sessionId: meta.id,
      ...(title === undefined ? {} : { title }),
      running: false,
      blank,
      updatedAt,
      lastActive,
      // 0.3.0 widened `SessionOrigin` to 'subagent' | 'side' | 'rewind'; the
      // row only carries the subagent badge, so other origins are dropped.
      ...(meta.origin === 'subagent' ? { origin: 'subagent' as const } : {}),
      ...(meta.parentSession === undefined ? {} : { parentSessionId: meta.parentSession }),
      ...(effectiveCwd === undefined ? {} : { cwd: effectiveCwd }),
      ...(meta.formatStatus === undefined ? {} : { formatStatus: meta.formatStatus }),
      subagents: 0,
      cold: true,
    }
  } catch {
    return null
  }
}

/** Merge cold persisted sessions into the row set (same source as the web
 *  `session.list` RPC), using the projection cache when available and a
 *  budgeted artifact probe otherwise.
 *
 *  Visibility rule: a cold row is IMMUTABLE while cold — a session only
 *  appends events while attached, and attached sessions are excluded from the
 *  merge — so once a row is cached it is always re-emitted, and re-probing
 *  happens only for sessions that were never probed (first fill). This keeps
 *  the list stable: a probe TTL expiry must never make a cold row vanish
 *  (that produced periodic disappearances every ~30s), and a failed re-probe
 *  must never blank a row that is already known. */
async function mergeColdSessions(
  ctx: Context,
  attachedIds: ReadonlySet<string>,
  rows: DesktopSessionRow[],
): Promise<void> {
  const persistence = ctx.get('sessionPersistence') as LoosePersistence | undefined
  if (persistence === undefined) return
  // Re-list the metadata at most every few seconds.
  const now = Date.now()
  if (coldListAt !== 0 && now - coldListAt < COLD_LIST_TTL_MS) {
    // Reuse every cached probe (no TTL filter — see the visibility rule).
    for (const probe of coldProbes.values()) {
      if (attachedIds.has(probe.row.sessionId)) {
        // Went live again: drop the stale probe; it is re-probed fresh the
        // next time the session is cold again.
        coldProbes.delete(probe.row.sessionId)
        continue
      }
      rows.push(probe.row)
    }
    return
  }
  coldListAt = now

  const projections = ctx.get('sessionProjections') as unknown as LooseProjections | undefined

  let metas: LooseHeader[]
  try {
    metas = (await persistence.list()).map(looseMeta)
  } catch {
    return
  }
  // A cached row whose session is gone from persistence must not linger: the
  // within-TTL branch below re-emits EVERY cached probe, so a stale entry
  // would resurrect the deleted session for 8s out of every 16s forever.
  // Prune the cache to the current listing on every fresh cycle.
  const metasById = new Set<string>()
  for (const meta of metas) metasById.add(meta.id)
  for (const id of coldProbes.keys()) {
    if (!metasById.has(id)) coldProbes.delete(id)
  }
  const cycleStart = Date.now()
  let probed = 0
  for (const meta of metas) {
    if (attachedIds.has(meta.id) || meta.cwd === undefined) continue
    const cached = coldProbes.get(meta.id)
    if (cached !== undefined) {
      if (attachedIds.has(cached.row.sessionId)) coldProbes.delete(meta.id)
      else rows.push(cached.row)
      continue
    }
    // First fill only — and only within the probe budget / time cap.
    if (probed >= COLD_PROBE_BUDGET || Date.now() - cycleStart > COLD_PROBE_TIME_BUDGET_MS) continue
    const metadata = projections?.getProjectionsFromCache(meta, ['sessionListMetadata'])?.values
      ?.sessionListMetadata as
      | { blank?: boolean; lastPromptAt?: number }
      | undefined
    const row = await probeColdSession(persistence, meta, metadata)
    if (row !== null) {
      coldProbes.set(meta.id, { row, at: now })
      rows.push(row)
      probed++
    }
  }
}

/** Fold the session store (attached) + persistence (cold) into the snapshot. */
export async function buildDesktopSnapshot(ctx: Context): Promise<DesktopSnapshot> {
  // Host context: `ctx.sessions` is the dsh-session SessionStore (the client
  // ISessions face only exists in the browser context).
  const store = ctx.sessions as unknown as SessionStore
  const sessions = store.list()

  // One pass over each attached session's log — every derived flag at once
  // (running / blank / pending / title / updatedAt / lastActive), re-using the
  // cached fold while the log is unchanged (see foldCache): a 2s poll of many
  // long logs would otherwise re-scan every log on every tick.
  const folded = new Map<string, FoldedSession>()
  for (const session of sessions) {
    const events = eventsOf(session)
    const cached = foldCache.get(session.id)
    if (cached !== undefined && cached.events === events && cached.len === events.length) {
      folded.set(session.id, cached.folded)
      continue
    }
    const value = foldSession(events, session.header.createdAt)
    foldCache.set(session.id, { events, len: events.length, folded: value })
    folded.set(session.id, value)
  }

  // Pass 1: count live running subagent children per parent (子×N badge).
  const runningSubagents = new Map<string, number>()
  for (const session of sessions) {
    const parent = session.header.parentSession
    const info = folded.get(session.id)
    if (session.header.origin === 'subagent' && parent !== undefined && info?.running === true) {
      runningSubagents.set(parent, (runningSubagents.get(parent) ?? 0) + 1)
    }
  }

  // Pass 2: project attached sessions into their wire rows.
  const rows: DesktopSessionRow[] = []
  const attachedIds = new Set<string>()
  for (const session of sessions) {
    const header = session.header
    attachedIds.add(session.id)
    const info = folded.get(session.id)
    rows.push({
      sessionId: session.id,
      ...(info?.title === undefined ? {} : { title: info.title }),
      running: info?.running ?? false,
      blank: info?.blank ?? true,
      updatedAt: info?.updatedAt ?? header.createdAt,
      lastActive: info?.lastActive ?? header.createdAt,
      ...(header.origin === 'subagent' ? { origin: 'subagent' as const } : {}),
      ...(header.parentSession === undefined ? {} : { parentSessionId: header.parentSession }),
      ...(info?.pending === true ? { pending: 'approval' as const } : {}),
      ...(info?.goal === undefined ? {} : { goal: info.goal }),
      ...((info?.cwd ?? header.cwd) === undefined ? {} : { cwd: (info?.cwd ?? header.cwd) as string }),
      ...(info?.jobs === undefined ? {} : { jobs: info.jobs }),
      subagents: runningSubagents.get(session.id) ?? 0,
    })
  }

  // Prune fold-cache entries for sessions that dropped out of the attached set
  // (disposed / closed) so the cache cannot retain them for the process life.
  for (const id of foldCache.keys()) {
    if (!attachedIds.has(id)) foldCache.delete(id)
  }

  // Pass 3: merge cold persisted sessions (same list the web widget sees).
  await mergeColdSessions(ctx, attachedIds, rows)

  // Pass 4: mark the user's archive choice. Archive membership is registry-global
  // state rather than a Session fact, so it is stamped on the finished rows (both
  // attached and cold) instead of being threaded through every fold above. The
  // standalone widget hides these rows; the browser half reads the same set from
  // `ctx.workspaces` directly, and the Host stops the work when archiving.
  const archived = archivedSessionIds(ctx)
  if (archived.size > 0) {
    for (let index = 0; index < rows.length; index++) {
      const row = rows[index]
      if (archived.has(row.sessionId)) rows[index] = { ...row, archived: true }
    }
  }

  return { at: Date.now(), sessions: rows }
}
