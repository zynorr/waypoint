import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { collapseByPayout } from "../src/registry.ts";

/**
 * One payout address is one seller.
 *
 * The case that produced this rule: a public catalog listed the same Rail402
 * endpoint twice — once bare, once with an example query string. Both answered
 * 402 with the identical `payTo`, so the registry showed two cards for one
 * seller and counted three sellers where there were two.
 */

const listing = (id: string, payTo: string, settlements: number) => ({
  id,
  payTo,
  settlements: { txCount: settlements },
});

const collapse = (items: ReturnType<typeof listing>[]) =>
  collapseByPayout(
    items,
    (item) => item.payTo,
    (item) => item.settlements.txCount,
  );

describe("collapseByPayout", () => {
  it("keeps one listing per payout address", () => {
    const out = collapse([
      listing("rail402-weather", "GBSVTVRQ", 7),
      listing("demo-rail402-dev-weather", "GBSVTVRQ", 0),
      listing("reflector-xlm-price", "GBGDV5QF", 0),
    ]);
    assert.deepEqual(
      out.map((s) => s.id),
      ["rail402-weather", "reflector-xlm-price"],
    );
  });

  it("keeps the listing that has attracted settlements, not the first seen", () => {
    const out = collapse([
      listing("duplicate-first", "GSAME", 0),
      listing("the-real-one", "GSAME", 12),
    ]);
    assert.deepEqual(
      out.map((s) => s.id),
      ["the-real-one"],
    );
  });

  it("leaves distinct payout addresses alone", () => {
    const out = collapse([listing("a", "GA", 1), listing("b", "GB", 2)]);
    assert.equal(out.length, 2);
  });

  it("is stable when weights tie, so ordering does not flap between reads", () => {
    const first = collapse([listing("first", "GSAME", 3), listing("second", "GSAME", 3)]);
    const second = collapse([listing("first", "GSAME", 3), listing("second", "GSAME", 3)]);
    assert.deepEqual(first.map((s) => s.id), second.map((s) => s.id));
    assert.equal(first.length, 1);
  });

  it("returns nothing for nothing", () => {
    assert.deepEqual(collapse([]), []);
  });
});
