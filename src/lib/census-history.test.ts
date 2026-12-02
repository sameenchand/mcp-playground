import { describe, expect, it } from "vitest";
import { buildMovers, getCensusMovers, getServerHistory, seriesFor, type CensusHistory } from "@/lib/census-history";

const history: CensusHistory = {
  runs: ["2026-12-02", "2026-12-07"],
  scores: {
    "a/up": [70, 92],
    "b/down": [95, 80],
    "c/small": [90, 92],
    "d/new": [null, 60],
    "e/gone": [50, null],
    "f/same": [88, 88],
  },
};

describe("seriesFor", () => {
  it("returns a grade for each run and nothing for unknown servers", () => {
    expect(seriesFor(history, "d/new")).toEqual([
      { date: "2026-12-02", score: null, grade: null },
      { date: "2026-12-07", score: 60, grade: "C" },
    ]);
    expect(seriesFor(history, "nope/nope")).toEqual([]);
  });
});

describe("buildMovers", () => {
  it("needs two runs", () => {
    expect(buildMovers({ runs: ["2026-12-02"], scores: { a: [90] } })).toBeNull();
  });

  it("lists changes of at least five points and counts grade moves", () => {
    const movers = buildMovers(history)!;
    expect(movers).toMatchObject({ from: "2026-12-02", to: "2026-12-07", gradeUp: 1, gradeDown: 1 });
    expect(movers.improved.map((m) => m.name)).toEqual(["a/up"]);
    expect(movers.improved[0]).toMatchObject({ fromGrade: "C", toGrade: "A" });
    expect(movers.declined.map((m) => m.name)).toEqual(["b/down"]);
  });

  it("orders by size of change and respects the limit", () => {
    const many: CensusHistory = {
      runs: ["x", "y"],
      scores: { small: [50, 60], big: [10, 90], mid: [40, 70] },
    };
    expect(buildMovers(many, 2)!.improved.map((m) => m.name)).toEqual(["big", "mid"]);
  });
});

describe("bundled history", () => {
  it("loads and lines up with the snapshot", () => {
    expect(() => getCensusMovers()).not.toThrow();
    expect(Array.isArray(getServerHistory("does/not-exist"))).toBe(true);
  });
});
