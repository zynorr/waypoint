import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getDataSource, getReachability, initDataSource } from "./api.ts";

/**
 * The data source is resolved at boot, not at build.
 *
 * What matters for a deployment: with no API configured and no browser to probe
 * from, the UI must land on the recorded snapshot rather than throw. That single
 * property is what lets one bundle serve a static host and a proxied host.
 */
describe("data source resolution", () => {
  it("starts on the snapshot before anything is resolved", () => {
    assert.equal(getDataSource(), "snapshot");
    assert.equal(getReachability(), "unconfigured");
  });

  it("resolves to the snapshot outside a browser instead of throwing", async () => {
    // No `window`, so there is nothing to probe. This is the path a build or a
    // server-side render would take.
    await initDataSource();
    assert.equal(getDataSource(), "snapshot");
    assert.equal(getReachability(), "fallback");
  });
});
