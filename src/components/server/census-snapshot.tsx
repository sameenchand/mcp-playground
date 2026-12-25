import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { CopyButton } from "@/components/ui/copy-button";
import { AUTH_GAP_LABELS, AUTH_LABELS, STATUS_LABELS, ruleDocsHref, ruleLabel, type CensusEntry, type Grade } from "@/lib/census";
import { describeChange, keptVersion, type DatedChange } from "@/lib/census-changes";
import type { HistoryPoint } from "@/lib/census-history";
import { SITE_URL } from "@/lib/site";

const BASE = SITE_URL;

const GRADE_BG: Record<Grade, string> = {
  A: "bg-green-500/15 text-green-600 dark:text-green-400",
  B: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  C: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400",
  D: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  F: "bg-red-500/15 text-red-600 dark:text-red-400",
};

const num = (n: number | undefined) => (n ?? 0).toLocaleString("en-US");

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

function shortDate(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function RuleName({ rule }: { rule: string }) {
  const href = ruleDocsHref(rule);
  if (!href) return <span className="text-muted-foreground">{ruleLabel(rule)}</span>;
  return (
    <Link
      href={href}
      className="text-muted-foreground hover:text-primary hover:underline underline-offset-4"
      title="How to fix this"
    >
      {ruleLabel(rule)}
    </Link>
  );
}

/** The server's grade in each census run, with the change since the run before. */
function GradeHistory({ history }: { history: HistoryPoint[] }) {
  // Show the last twelve runs; one run on its own is not a trend
  const points = history.slice(-12);
  if (points.filter((p) => p.score !== null).length < 2) return null;

  const [before, latest] = points.slice(-2);
  const change =
    before?.score != null && latest?.score != null ? latest.score - before.score : null;

  return (
    <div className="mt-5 border-t border-border/30 pt-4">
      <div className="flex items-baseline justify-between gap-3 mb-2">
        <p className="text-xs font-medium text-foreground">Grade by census run</p>
        {change !== null && change !== 0 && (
          <p
            className={`text-xs tabular-nums ${change > 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}
          >
            {change > 0 ? "+" : "−"}
            {Math.abs(change)} since {shortDate(before!.date)}
          </p>
        )}
      </div>
      <ol className="flex flex-wrap gap-1.5">
        {points.map((p) => (
          <li
            key={p.date}
            title={p.score === null ? `${shortDate(p.date)}: not graded` : `${shortDate(p.date)}: ${p.score}/100`}
            className="flex flex-col items-center gap-0.5"
          >
            <span
              className={`inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-bold ${p.grade ? GRADE_BG[p.grade] : "bg-muted/30 text-muted-foreground"}`}
            >
              {p.grade ?? "–"}
            </span>
            <span className="text-[10px] text-muted-foreground/70">{shortDate(p.date)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** What the server changed between census runs, newest first. */
function ChangeHistory({ changes }: { changes: DatedChange[] }) {
  if (changes.length === 0) return null;
  return (
    <div className="mt-5 border-t border-border/30 pt-4">
      <p className="text-xs font-medium text-foreground mb-2">
        Changes between census runs{" "}
        <Link href="/changes" className="font-normal text-primary hover:underline underline-offset-4">
          all servers →
        </Link>
      </p>
      <ul className="space-y-2">
        {changes.slice(0, 6).map(({ date, change }) => {
          const names = [...(change.added ?? []).map((n) => `+${n}`), ...(change.removed ?? []).map((n) => `−${n}`)];
          return (
            <li key={date} className="text-sm">
              <span className="text-xs text-muted-foreground/70 tabular-nums mr-2">{shortDate(date)}</span>
              <span className="text-muted-foreground">
                {describeChange(change).replace(/^./, (x) => x.toUpperCase())}
                {keptVersion(change) && `, still reporting version ${change.version![1]}`}.
              </span>
              {names.length > 0 && (
                <p className="font-mono text-[11px] text-muted-foreground/70 mt-0.5 break-all">{names.join("  ")}</p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** What client directory reviews ask of each tool, and how many of this server's tools have it. */
function DirectoryReadiness({ entry }: { entry: CensusEntry }) {
  const total = entry.tools ?? 0;
  if (!entry.hints || total === 0) return null;
  const rows: Array<[string, number]> = [
    ["A display title", entry.hints.titled],
    ["A read-only or destructive hint", entry.hints.behaviour],
    ["An output schema", entry.hints.output],
  ];
  return (
    <div className="mt-5 border-t border-border/30 pt-4">
      <p className="text-xs font-medium text-foreground mb-2">What client directories ask for</p>
      <ul className="space-y-1.5">
        {rows.map(([label, count]) => (
          <li key={label} className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-muted-foreground">{label}</span>
            <span className="text-xs text-muted-foreground/70 tabular-nums shrink-0">
              {count >= total ? "every tool" : `${num(count)} of ${num(total)} tools`}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground mt-2">Recorded for information. These do not change the grade.</p>
    </div>
  );
}

/** The server's result from the last registry census, rendered on the server. */
export function CensusSnapshot({
  entry,
  generatedAt,
  history = [],
  changes = [],
}: {
  entry: CensusEntry;
  generatedAt: string;
  history?: HistoryPoint[];
  changes?: DatedChange[];
}) {
  const date = formatDate(generatedAt);

  if (entry.status !== "ok" || !entry.grade) {
    return (
      <section className="mb-8">
        <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5 text-primary" />
          Registry Census
        </h2>
        <div className="rounded-xl border border-border/40 bg-muted/10 px-5 py-4">
          <p className="text-sm text-foreground">Not graded: {STATUS_LABELS[entry.status].toLowerCase()}.</p>
          {entry.auth && (
            <div className="mt-3">
              <p className="text-sm text-foreground">Signing in: {AUTH_LABELS[entry.auth].toLowerCase()}.</p>
              {(entry.authGaps?.length ?? 0) > 0 && (
                <ul className="mt-1.5 list-disc pl-5 text-xs text-muted-foreground space-y-0.5">
                  {entry.authGaps!.map((gap) => (
                    <li key={gap}>{AUTH_GAP_LABELS[gap] ?? gap}</li>
                  ))}
                </ul>
              )}
              <p className="text-xs text-muted-foreground mt-1.5">
                Read from the server&apos;s public OAuth discovery documents. No sign-in was attempted.
              </p>
            </div>
          )}
          <ChangeHistory changes={changes} />
          <p className="text-xs text-muted-foreground mt-1">
            Result from the{" "}
            <Link href="/quality" className="text-primary hover:underline underline-offset-4">
              registry census
            </Link>{" "}
            on {date}.
          </p>
        </div>
      </section>
    );
  }

  const rules = Object.entries(entry.rules ?? {}).sort((a, b) => b[1] - a[1]);
  const badgeUrl = `${BASE}/api/v1/badge?server=${encodeURIComponent(entry.name)}`;
  const pageUrl = `${BASE}/server/${encodeURIComponent(entry.name)}`;
  const badgeMarkdown = `[![MCP quality](${badgeUrl})](${pageUrl})`;

  return (
    <section className="mb-8">
      <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
        <ClipboardCheck className="h-5 w-5 text-primary" />
        Registry Census
      </h2>

      <div className="rounded-xl border border-border/40 bg-card p-5">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center justify-center w-12 h-12 rounded-xl text-2xl font-bold ${GRADE_BG[entry.grade]}`}
            >
              {entry.grade}
            </span>
            <div>
              <p className="text-sm font-medium text-foreground tabular-nums">{entry.score}/100</p>
              <p className="text-xs text-muted-foreground">Quality score</p>
            </div>
          </div>
          <div>
            <p className="text-sm font-medium text-foreground tabular-nums">~{num(entry.tokens)} tokens</p>
            <p className="text-xs text-muted-foreground">Context cost</p>
          </div>
          <div>
            <p className="text-sm font-medium text-foreground tabular-nums">{num(entry.tools)}</p>
            <p className="text-xs text-muted-foreground">Tools</p>
          </div>
          {entry.connectMs !== undefined && (
            <div>
              <p className="text-sm font-medium text-foreground tabular-nums">{num(entry.connectMs)} ms</p>
              <p className="text-xs text-muted-foreground">Connect time</p>
            </div>
          )}
        </div>

        <GradeHistory history={history} />
        <ChangeHistory changes={changes} />

        {rules.length > 0 ? (
          <ul className="mt-5 space-y-1.5 border-t border-border/30 pt-4">
            {rules.map(([rule, count]) => (
              <li key={rule} className="flex items-baseline justify-between gap-3 text-sm">
                <RuleName rule={rule} />
                <span className="text-xs text-muted-foreground/70 tabular-nums shrink-0">×{num(count)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 border-t border-border/30 pt-4 text-sm text-muted-foreground">
            No problems found.
          </p>
        )}

        <DirectoryReadiness entry={entry} />

        <p className="text-xs text-muted-foreground mt-4">
          Measured in the{" "}
          <Link href="/quality" className="text-primary hover:underline underline-offset-4">
            registry census
          </Link>{" "}
          on {date}. Scan it again below for the full list of findings.
        </p>
      </div>

      <div className="mt-4">
        <p className="text-xs text-muted-foreground mb-1.5">Show this grade in your README</p>
        <div className="flex items-center gap-2 rounded-lg bg-muted/30 border border-border/50 px-4 py-2.5">
          <code className="flex-1 text-xs font-mono text-foreground break-all">{badgeMarkdown}</code>
          <CopyButton value={badgeMarkdown} />
        </div>
      </div>
    </section>
  );
}
