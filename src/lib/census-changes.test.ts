import { describe, expect, it } from "vitest";
import { changesFor, describeChange, keptVersion, summarize, type ChangeLog } from "@/lib/census-changes";

const run = (date: string, from: string) => ({ date, from, compared: 10, changed: 3, sameVersion: 2, opened: 1, closed: 1 });

const log: ChangeLog = {
  runs: [run("2026-12-28", "2026-12-25"), run("2027-01-04", "2026-12-28")],
  changes: {
    "2026-12-28": [{ name: "a/quiet", counts: [0, 0, 1, 0], reworded: ["x"], version: ["1", "2"] }],
    "2027-01-04": [
      { name: "a/quiet", counts: [1, 0, 0, 0], added: ["list_things"], version: ["2", "2"] },
      { name: "b/acts", counts: [3, 1, 0, 2], added: ["delete_user", "run_sql", "get"], acts: ["delete_user", "run_sql"], version: ["1.0", "1.0"] },
      { name: "c/bumped", counts: [1, 0, 0, 0], added: ["send_mail"], acts: ["send_mail"], version: ["1.0", "1.1"] },
      { name: "d/open", counts: [0, 0, 0, 0], access: "opened" },
      { name: "e/shut", counts: [0, 0, 0, 0], access: "closed" },
    ],
  },
};

describe("summarize", () => {
  it("returns null before there is a comparison", () => {
    expect(summarize({ runs: [], changes: {} })).toBeNull();
  });

  it("groups the latest run's changes", () => {
    const summary = summarize(log)!;
    expect(summary.run.date).toBe("2027-01-04");
    expect(summary.acting.map((c) => c.name)).toEqual(["b/acts", "c/bumped"]);
    expect(summary.sameVersion.map((c) => c.name)).toEqual(["b/acts", "a/quiet"]);
    expect(summary.opened.map((c) => c.name)).toEqual(["d/open"]);
    expect(summary.closed.map((c) => c.name)).toEqual(["e/shut"]);
    expect(summarize(log, 1)!.acting).toHaveLength(1);
  });
});

describe("changesFor", () => {
  it("lists one server's changes newest first", () => {
    expect(changesFor(log, "a/quiet").map((c) => [c.date, c.from])).toEqual([
      ["2027-01-04", "2026-12-28"],
      ["2026-12-28", "2026-12-25"],
    ]);
    expect(changesFor(log, "nobody/here")).toEqual([]);
  });
});

describe("describeChange and keptVersion", () => {
  it("writes a short sentence", () => {
    expect(describeChange({ name: "x", counts: [2, 1, 1, 3] })).toBe(
      "added 2 tools, removed 1, changed 1 description, changed 3 input schemas",
    );
    expect(describeChange({ name: "x", counts: [0, 0, 0, 0], access: "opened" })).toBe("stopped asking for credentials");
  });

  it("only counts a kept version when both versions are known and equal", () => {
    expect(keptVersion({ name: "x", counts: [1, 0, 0, 0], version: ["1", "1"] })).toBe(true);
    expect(keptVersion({ name: "x", counts: [1, 0, 0, 0], version: [null, null] })).toBe(false);
    expect(keptVersion({ name: "x", counts: [1, 0, 0, 0], version: ["1", "2"] })).toBe(false);
    expect(keptVersion({ name: "x", counts: [0, 0, 0, 0], access: "opened" })).toBe(false);
  });
});
