"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { CensusEntry, CensusPage, CensusSortKey, Grade } from "@/lib/census";

const GRADES: Grade[] = ["A", "B", "C", "D", "F"];
const PAGE_SIZE = 25;

const GRADE_BG: Record<Grade, string> = {
  A: "bg-green-500/15 text-green-600 dark:text-green-400",
  B: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  C: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
  D: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  F: "bg-red-500/15 text-red-600 dark:text-red-400",
};

const COLUMNS: Array<{ key: CensusSortKey; label: string; align: "left" | "right"; hide?: string }> = [
  { key: "name", label: "Server", align: "left" },
  { key: "score", label: "Score", align: "right" },
  { key: "tools", label: "Tools", align: "right", hide: "hidden sm:table-cell" },
  { key: "tokens", label: "Context cost", align: "right" },
  { key: "connectMs", label: "Connect", align: "right", hide: "hidden lg:table-cell" },
];

const DEFAULT_DIR: Record<CensusSortKey, "asc" | "desc"> = {
  name: "asc",
  score: "desc",
  tools: "desc",
  tokens: "desc",
  connectMs: "asc",
};

const num = (n: number | undefined) => (n ?? 0).toLocaleString("en-US");

interface ApiPage {
  ok: boolean;
  servers?: CensusEntry[];
  pagination?: { total: number; limit: number; offset: number; hasMore: boolean };
  error?: string;
}

export function CensusExplorer({
  initial,
  gradeCounts,
}: {
  initial: CensusPage;
  gradeCounts: Record<Grade, number>;
}) {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [grade, setGrade] = useState<Grade | null>(null);
  const [sort, setSort] = useState<CensusSortKey>("score");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  const [offset, setOffset] = useState(0);
  // On by default: a few sites publish thousands of near-identical servers
  const [distinct, setDistinct] = useState(true);

  const [servers, setServers] = useState<CensusEntry[]>(initial.servers);
  const [total, setTotal] = useState(initial.total);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const firstRender = useRef(true);

  // Debounce typing so the API is not called on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setOffset(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    // The first page is rendered on the server
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams({
      sort,
      dir,
      limit: String(PAGE_SIZE),
      offset: String(offset),
    });
    if (query) params.set("q", query);
    if (grade) params.set("grade", grade);
    if (distinct) params.set("distinct", "site");

    const run = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/v1/census?${params.toString()}`, { signal: controller.signal });
        const data = (await res.json()) as ApiPage;
        if (!res.ok || !data.servers || !data.pagination) {
          setError(
            res.status === 429
              ? "Too many requests. Wait a moment and try again."
              : "Could not load results. Try again.",
          );
          return;
        }
        setServers(data.servers);
        setTotal(data.pagination.total);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError("Could not load results. Check your connection and try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void run();

    return () => controller.abort();
  }, [query, grade, sort, dir, offset, distinct]);

  const changeSort = (key: CensusSortKey) => {
    if (key === sort) {
      setDir(dir === "asc" ? "desc" : "asc");
    } else {
      setSort(key);
      setDir(DEFAULT_DIR[key]);
    }
    setOffset(0);
  };

  const changeGrade = (next: Grade | null) => {
    setGrade(next);
    setOffset(0);
  };

  const page = Math.floor(offset / PAGE_SIZE) + 1;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="rounded-xl border border-border/40 bg-card overflow-hidden">
      {/* Controls */}
      <div className="flex flex-col gap-3 p-4 border-b border-border/30 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or host"
            aria-label="Search servers"
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Filter by grade">
          <button
            onClick={() => changeGrade(null)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
              grade === null
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border/50 text-muted-foreground hover:text-foreground hover:bg-muted/50"
            }`}
          >
            All
          </button>
          {GRADES.map((g) => (
            <button
              key={g}
              onClick={() => changeGrade(grade === g ? null : g)}
              aria-pressed={grade === g}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                grade === g
                  ? `border-current ${GRADE_BG[g]}`
                  : "border-border/50 text-muted-foreground hover:text-foreground hover:bg-muted/50"
              }`}
            >
              {g}
              <span className="ml-1.5 tabular-nums opacity-60">{num(gradeCounts[g])}</span>
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center gap-2 px-4 py-2.5 border-b border-border/30 text-xs text-muted-foreground cursor-pointer">
        <input
          type="checkbox"
          checked={distinct}
          onChange={(e) => {
            setDistinct(e.target.checked);
            setOffset(0);
          }}
          className="h-3.5 w-3.5 accent-current"
        />
        Show one server per site
        <span className="text-muted-foreground/60">
          · a few sites publish thousands of near-identical servers
        </span>
      </label>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/30 bg-muted/20 text-xs text-muted-foreground">
              <th className="px-4 py-3 text-left font-medium w-14">Grade</th>
              {COLUMNS.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-3 font-medium ${col.align === "right" ? "text-right" : "text-left"} ${col.hide ?? ""}`}
                  aria-sort={sort === col.key ? (dir === "asc" ? "ascending" : "descending") : "none"}
                >
                  <button
                    onClick={() => changeSort(col.key)}
                    className={`inline-flex items-center gap-1 hover:text-foreground transition-colors ${
                      sort === col.key ? "text-foreground" : ""
                    }`}
                  >
                    {col.label}
                    {sort === col.key &&
                      (dir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={loading ? "opacity-50 transition-opacity" : "transition-opacity"}>
            {servers.map((server) => {
              const g = server.grade ?? "F";
              return (
                <tr key={server.name} className="border-b border-border/20 hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center justify-center w-8 h-8 rounded-lg text-sm font-bold ${GRADE_BG[g]}`}
                    >
                      {g}
                    </span>
                  </td>
                  <td className="px-4 py-3 max-w-[16rem] sm:max-w-md">
                    <Link
                      href={`/server/${encodeURIComponent(server.name)}`}
                      className="font-medium text-foreground hover:text-primary transition-colors break-all"
                    >
                      {server.name}
                    </Link>
                    <p className="text-xs text-muted-foreground truncate">{server.host}</p>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{server.score ?? 0}</td>
                  <td className="px-4 py-3 text-right tabular-nums hidden sm:table-cell">{num(server.tools)}</td>
                  <td className="px-4 py-3 text-right tabular-nums whitespace-nowrap">
                    ~{num(server.tokens)}
                    <span className="text-xs text-muted-foreground"> tokens</span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-xs text-muted-foreground hidden lg:table-cell">
                    {server.connectMs !== undefined ? `${num(server.connectMs)} ms` : "—"}
                  </td>
                </tr>
              );
            })}
            {servers.length === 0 && !loading && (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-muted-foreground">
                  No graded servers match that search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-border/30">
        <p className="text-xs text-muted-foreground flex items-center gap-2" aria-live="polite">
          {loading && <Loader2 className="h-3 w-3 animate-spin" />}
          {error ? (
            <span className="text-red-500">{error}</span>
          ) : (
            <>
              {num(total)} servers · page {num(page)} of {num(totalPages)}
            </>
          )}
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
            disabled={offset === 0 || loading}
            className="px-3 py-1.5 rounded-md text-xs font-medium border border-border/50 text-muted-foreground hover:text-foreground hover:bg-muted/50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            Previous
          </button>
          <button
            onClick={() => setOffset(offset + PAGE_SIZE)}
            disabled={offset + PAGE_SIZE >= total || loading}
            className="px-3 py-1.5 rounded-md text-xs font-medium border border-border/50 text-muted-foreground hover:text-foreground hover:bg-muted/50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
