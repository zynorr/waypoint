import type { DatabaseSync } from "node:sqlite";

/**
 * Liveness of the writer processes.
 *
 * The API can serve happily from a database nobody is updating. That is the
 * failure this module exists to make visible: each writer records when it last
 * ran, and `/health` reports how stale that is. A healthy read with no beats is
 * an honest "no writers are running", not a green light.
 */

export type WorkerName = "supervisor" | "probe" | "ingest";

/** A writer is considered running if it beat within this multiple of its interval. */
const STALE_FACTOR = 2.5;

export function beat(db: DatabaseSync, name: WorkerName): void {
  db.prepare(
    `INSERT INTO runtime_heartbeat (name, beat_at) VALUES (?, ?)
     ON CONFLICT(name) DO UPDATE SET beat_at = excluded.beat_at`,
  ).run(name, new Date().toISOString());
}

export interface WorkerStatus {
  /** ISO timestamp of the last beat, or null if this worker has never run. */
  lastBeatAt: string | null;
  /** Seconds since that beat, or null. */
  ageSeconds: number | null;
  /**
   * Whether it looks alive. `null` means "never ran", which is different from
   * "ran a while ago" and is reported as such.
   */
  running: boolean | null;
}

export interface WorkersReport {
  workers: Record<WorkerName, WorkerStatus>;
  /** True when at least the supervisor and probe have beaten recently. */
  workersRunning: boolean;
}

export function readWorkers(
  db: DatabaseSync,
  now: number,
  expectations: Partial<Record<WorkerName, number>> = {},
): WorkersReport {
  const rows = db.prepare("SELECT name, beat_at FROM runtime_heartbeat").all() as unknown as Array<{
    name: string;
    beat_at: string;
  }>;
  const beats = new Map<string, string>(rows.map((row) => [row.name, row.beat_at] as const));

  const status = (name: WorkerName): WorkerStatus => {
    const beatAt = beats.get(name) ?? null;
    if (beatAt === null) return { lastBeatAt: null, ageSeconds: null, running: null };

    const parsed = Date.parse(beatAt);
    if (Number.isNaN(parsed)) return { lastBeatAt: beatAt, ageSeconds: null, running: null };

    const ageSeconds = Math.max(0, Math.round((now - parsed) / 1000));
    const expected = expectations[name];
    // No declared interval: report fresh if it beat within five minutes.
    const limit = expected === undefined ? 300 : expected * STALE_FACTOR;
    return { lastBeatAt: beatAt, ageSeconds, running: ageSeconds <= limit };
  };

  const workers: Record<WorkerName, WorkerStatus> = {
    supervisor: status("supervisor"),
    probe: status("probe"),
    ingest: status("ingest"),
  };

  return {
    workers,
    workersRunning: workers.supervisor.running === true && workers.probe.running === true,
  };
}
