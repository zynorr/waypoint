import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DEFAULT_THRESHOLDS, deriveStatus, ratioToUptime } from "../src/status.ts";

const NOW = Date.UTC(2026, 11, 12, 18, 0, 0);
const iso = (offsetMs: number) => new Date(NOW - offsetMs).toISOString();
const MIN = 60_000;

describe("deriveStatus", () => {
  it("keeps a recently probed seller verified", () => {
    assert.equal(
      deriveStatus({ lastOkAt: iso(5 * MIN), latestReached: true, everOk: true, now: NOW }),
      "verified",
    );
  });

  it("decays to stale once the verified window lapses", () => {
    const just = DEFAULT_THRESHOLDS.verifiedWithinMs + MIN;
    assert.equal(
      deriveStatus({ lastOkAt: iso(just), latestReached: true, everOk: true, now: NOW }),
      "stale",
    );
    // A successful probe long ago but still inside the stale window stays stale
    // even though the latest attempt failed — the history is what matters.
    assert.equal(
      deriveStatus({ lastOkAt: iso(60 * MIN), latestReached: false, everOk: true, now: NOW }),
      "stale",
    );
  });

  it("decays to unreachable once the stale window lapses", () => {
    const beyond = DEFAULT_THRESHOLDS.staleWithinMs + MIN;
    assert.equal(
      deriveStatus({ lastOkAt: iso(beyond), latestReached: true, everOk: true, now: NOW }),
      "unreachable",
    );
  });

  it("calls a never-good seller unreachable when it cannot be reached", () => {
    assert.equal(
      deriveStatus({ lastOkAt: null, latestReached: false, everOk: false, now: NOW }),
      "unreachable",
    );
  });

  it("calls a never-good seller pending when it answers but terms are unusable", () => {
    assert.equal(
      deriveStatus({ lastOkAt: null, latestReached: true, everOk: false, now: NOW }),
      "pending",
    );
  });

  it("treats an unparseable timestamp as unreachable rather than guessing", () => {
    assert.equal(
      deriveStatus({ lastOkAt: "not-a-date", latestReached: true, everOk: true, now: NOW }),
      "unreachable",
    );
  });

  it("honours custom thresholds", () => {
    const tight = { verifiedWithinMs: MIN, staleWithinMs: 2 * MIN };
    assert.equal(
      deriveStatus({ lastOkAt: iso(1.5 * MIN), latestReached: true, everOk: true, now: NOW }, tight),
      "stale",
    );
    assert.equal(
      deriveStatus({ lastOkAt: iso(3 * MIN), latestReached: true, everOk: true, now: NOW }, tight),
      "unreachable",
    );
  });
});

describe("ratioToUptime", () => {
  it("returns null with no observations rather than a fake 100%", () => {
    assert.equal(ratioToUptime(null, "7d"), null);
    assert.equal(ratioToUptime({ probes: 0, ok: 0, ratio: 0 }, "7d"), null);
  });

  it("reports the observed ratio", () => {
    assert.deepEqual(ratioToUptime({ probes: 4, ok: 3, ratio: 0.75 }, "7d"), {
      window: "7d",
      probes: 4,
      ok: 3,
      ratio: 0.75,
    });
  });
});