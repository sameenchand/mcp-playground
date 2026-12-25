import Link from "next/link";
import type { Metadata } from "next";
import { CensusExplorer } from "@/components/quality/census-explorer";
import {
  GRADES,
  STATUS_LABELS,
  getCensusSummary,
  queryCensus,
  ruleDocsHref,
  ruleLabel,
  type CensusSummary,
  type Grade,
} from "@/lib/census";
import { getCensusMovers, type Mover } from "@/lib/census-history";
import { SITE_URL } from "@/lib/site";

const num = (n: number) => n.toLocaleString("en-US");

function pct(n: number, total: number): string {
  if (total === 0 || n === 0) return "0%";
  const share = (n / total) * 100;
  if (share < 0.1) return "<0.1%";
  return `${share.toFixed(share < 10 ? 1 : 0)}%`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

const GRADE_BAR: Record<Grade, string> = {
  A: "bg-green-500",
  B: "bg-blue-500",
  C: "bg-yellow-500",
  D: "bg-orange-500",
  F: "bg-red-500",
};

const GRADE_TEXT: Record<Grade, string> = {
  A: "text-green-600 dark:text-green-400",
  B: "text-blue-600 dark:text-blue-400",
  C: "text-yellow-600 dark:text-yellow-400",
  D: "text-orange-600 dark:text-orange-400",
  F: "text-red-600 dark:text-red-400",
};

/** Servers with at least one tool parameter that has no description. */
function undocumentedParams(summary: CensusSummary): number {
  return summary.rules.find((r) => r.rule === "prop-no-description")?.servers ?? 0;
}

export function generateMetadata(): Metadata {
  const summary = getCensusSummary();
  const description = `Quality grades for ${num(summary.graded)} live MCP servers. ${pct(undocumentedParams(summary), summary.graded)} have parameters with no description, and ${pct(summary.over10kTokens, summary.graded)} cost more than 10,000 tokens before the first message.`;
  return {
    title: "State of MCP Server Quality",
    description,
    alternates: { canonical: "/quality" },
    openGraph: { title: "State of MCP Server Quality — MCP Playground", description, url: "/quality" },
  };
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl border border-border/40 bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold text-foreground mt-1 tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground/70 mt-1">{note}</p>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border/40 bg-card p-6">
      <h2 className="text-sm font-semibold text-foreground mb-4">{title}</h2>
      {children}
    </section>
  );
}

function BarRow({
  label,
  value,
  share,
  mono,
  href,
}: {
  label: string;
  value: string;
  share: number;
  mono?: string;
  href?: string | null;
}) {
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-foreground min-w-0">
          {href ? (
            <Link href={href} className="hover:text-primary hover:underline underline-offset-4">
              {label}
            </Link>
          ) : (
            label
          )}
          {mono && <code className="ml-2 text-[11px] text-muted-foreground/70 font-mono">{mono}</code>}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums shrink-0">{value}</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted/40 mt-1.5 overflow-hidden">
        <div className="h-full rounded-full bg-primary/60" style={{ width: `${Math.max(share * 100, 0.5)}%` }} />
      </div>
    </li>
  );
}

function shortDate(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function MoverList({ title, movers }: { title: string; movers: Mover[] }) {
  return (
    <div>
      <h3 className="text-xs font-medium text-muted-foreground mb-2">{title}</h3>
      {movers.length === 0 ? (
        <p className="text-sm text-muted-foreground/70">None.</p>
      ) : (
        <ul className="space-y-1.5">
          {movers.map((m) => (
            <li key={m.name} className="flex items-baseline justify-between gap-3 text-sm">
              <Link
                href={`/server/${encodeURIComponent(m.name)}`}
                className="min-w-0 truncate font-mono text-xs text-foreground hover:text-primary"
              >
                {m.name}
              </Link>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                <span className={GRADE_TEXT[m.fromGrade]}>{m.fromGrade}</span> {m.from} →{" "}
                <span className={GRADE_TEXT[m.toGrade]}>{m.toGrade}</span> {m.to}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function QualityPage() {
  const summary = getCensusSummary();
  const firstPage = queryCensus({ limit: 25, distinct: true });
  const { graded, registry } = summary;
  const movers = getCensusMovers();

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-2">
          Registry census · {formatDate(summary.generatedAt)}
        </p>
        <h1 className="text-3xl font-bold text-foreground">State of MCP Server Quality</h1>
        <p className="text-muted-foreground mt-2 max-w-3xl">
          We contacted every remote server in the official MCP registry and graded the ones
          that answered with the same rules as the{" "}
          <Link href="/lint" className="text-primary hover:underline underline-offset-4">
            schema linter
          </Link>
          . Only public metadata was read: no tools were called and no credentials were sent.{" "}
          <Link href="/docs/grading" className="text-primary hover:underline underline-offset-4">
            How grades are calculated →
          </Link>{" "}
          <Link
            href="/reports/state-of-mcp-december-2026"
            className="text-primary hover:underline underline-offset-4"
          >
            Read the December 2026 report →
          </Link>{" "}
          <Link href="/changes" className="text-primary hover:underline underline-offset-4">
            What changed this week →
          </Link>
        </p>
      </div>

      {/* Headline numbers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Stat
          label="Servers contacted"
          value={num(registry.scanned)}
          note={`of ${num(registry.activeServers)} active in the registry`}
        />
        <Stat
          label="Answered and graded"
          value={num(graded)}
          note={`${pct(graded, registry.scanned)} of servers contacted, on ${num(summary.sites)} sites`}
        />
        <Stat
          label="Undocumented parameters"
          value={pct(undocumentedParams(summary), graded)}
          note={`${num(undocumentedParams(summary))} servers leave the model guessing`}
        />
        <Stat
          label="Over 10,000 tokens"
          value={pct(summary.over10kTokens, graded)}
          note="spent before the first message"
        />
      </div>

      {/* Grade distribution */}
      <div className="mb-8">
        <Panel title={`Grades for the ${num(graded)} servers that answered`}>
          <div
            className="h-8 w-full rounded-lg overflow-hidden flex mb-5"
            role="img"
            aria-label={GRADES.map((g) => `${g}: ${pct(summary.grades[g], graded)}`).join(", ")}
          >
            {GRADES.map((g) => (
              <div
                key={g}
                className={`${GRADE_BAR[g]} flex items-center justify-center text-white text-xs font-bold`}
                style={{ width: `${(summary.grades[g] / Math.max(graded, 1)) * 100}%` }}
              >
                {summary.grades[g] / Math.max(graded, 1) >= 0.05 ? g : ""}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-5 gap-3">
            {GRADES.map((g) => (
              <div key={g} className="rounded-lg border border-border/40 p-3 text-center">
                <p className={`text-2xl font-bold ${GRADE_TEXT[g]}`}>{g}</p>
                <p className="text-sm font-medium text-foreground mt-0.5 tabular-nums">
                  {pct(summary.grades[g], graded)}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">{num(summary.grades[g])}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid gap-8 lg:grid-cols-2 mb-8">
        {/* Outcomes */}
        <Panel title="What happened when we connected">
          <ul className="space-y-3">
            {summary.outcomes.map((o) => (
              <BarRow
                key={o.status}
                label={STATUS_LABELS[o.status]}
                value={`${num(o.servers)} · ${pct(o.servers, registry.scanned)}`}
                share={o.servers / Math.max(registry.scanned, 1)}
              />
            ))}
          </ul>
        </Panel>

        {/* Context cost */}
        <Panel title="Context cost">
          <p className="text-sm text-muted-foreground mb-4">
            Estimated tokens an agent spends loading a server&apos;s tool definitions, in every
            conversation, before the user types anything.
          </p>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground border-b border-border/30">
                <th className="text-left font-medium py-2">Server</th>
                <th className="text-right font-medium py-2">Tokens</th>
                <th className="text-right font-medium py-2">Tools</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {(
                [
                  ["Typical (median)", summary.tokens.median, summary.tools.median],
                  ["Top 10%", summary.tokens.p90, summary.tools.p90],
                  ["Top 1%", summary.tokens.p99, summary.tools.p99],
                  ["Largest", summary.tokens.max, summary.tools.max],
                ] as const
              ).map(([label, tokens, tools]) => (
                <tr key={label} className="border-b border-border/20 last:border-0">
                  <td className="py-2 text-foreground">{label}</td>
                  <td className="py-2 text-right">~{num(tokens)}</td>
                  <td className="py-2 text-right text-muted-foreground">{num(tools)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-muted-foreground mt-4">
            {num(summary.over10kTokens)} servers cost more than 10,000 tokens each. Measure your
            own setup with{" "}
            <Link href="/docs/ci" className="font-mono text-primary hover:underline underline-offset-4">
              npx @samsec/mcpx scan
            </Link>
            .
          </p>
        </Panel>
      </div>

      {/* Most common problems */}
      <div className="mb-8">
        <Panel title="Most common problems">
          <ul className="grid gap-x-10 gap-y-3 md:grid-cols-2">
            {summary.rules.slice(0, 10).map((r) => (
              <BarRow
                key={r.rule}
                label={ruleLabel(r.rule)}
                mono={r.rule}
                href={ruleDocsHref(r.rule)}
                value={`${num(r.servers)} · ${pct(r.servers, graded)}`}
                share={r.servers / Math.max(graded, 1)}
              />
            ))}
          </ul>
          {summary.security.servers > 0 && (
            <p className="text-xs text-muted-foreground mt-5">
              {num(summary.security.servers)} servers ({pct(summary.security.servers, graded)}) also
              matched a security pattern in their tool metadata, such as text addressed to the
              model or hidden characters. These are pattern matches that need a human look, so
              they are reported here as a total only.
            </p>
          )}
        </Panel>
      </div>

      {/* Changes since the previous run */}
      {movers && (
        <div className="mb-8">
          <Panel title={`Changes since ${shortDate(movers.from)}`}>
            <p className="text-sm text-muted-foreground mb-5">
              {num(movers.gradeUp)} servers moved up a grade and {num(movers.gradeDown)} moved down
              between the runs of {shortDate(movers.from)} and {shortDate(movers.to)}.
            </p>
            <div className="grid gap-8 md:grid-cols-2">
              <MoverList title="Biggest improvements" movers={movers.improved} />
              <MoverList title="Biggest drops" movers={movers.declined} />
            </div>
          </Panel>
        </div>
      )}

      {summary.directory && (
        <div className="mb-8">
          <Panel title="What client directories ask for">
            <p className="text-sm text-muted-foreground mb-3">
              Directory reviews ask for a display title and a read-only or destructive hint on every tool. Of the{" "}
              {num(summary.directory.servers)} graded servers with tools that were checked:
            </p>
            <ul className="space-y-1.5 text-sm text-muted-foreground list-disc pl-5">
              <li>
                {num(summary.directory.titled)} ({pct(summary.directory.titled, summary.directory.servers)}) give
                every tool a title
              </li>
              <li>
                {num(summary.directory.behaviour)} ({pct(summary.directory.behaviour, summary.directory.servers)})
                put a read-only or destructive hint on every tool
              </li>
              <li>
                {num(summary.directory.output)} ({pct(summary.directory.output, summary.directory.servers)}) declare
                an output schema on every tool
              </li>
            </ul>
            <p className="text-xs text-muted-foreground mt-3">These do not change a server&apos;s grade.</p>
          </Panel>
        </div>
      )}

      {/* Leaderboard */}
      <div className="mb-8">
        <h2 className="text-lg font-semibold text-foreground mb-1">Every graded server</h2>
        <p className="text-sm text-muted-foreground mb-4">
          Search, filter by grade, or sort by context cost. Open a server to re-scan it live.
        </p>
        <CensusExplorer initial={firstPage} gradeCounts={summary.grades} />
      </div>

      {/* Method */}
      <Panel title="Method and limits">
        <ul className="space-y-1.5 text-sm text-muted-foreground list-disc pl-5">
          <li>
            The {num(graded)} graded servers are hosted on {num(summary.sites)} distinct sites, and{" "}
            {num(summary.onLargeSites)} of them ({pct(summary.onLargeSites, graded)}) come from sites that each
            publish more than 100. The leaderboard shows one server per site unless you turn that off.
          </li>
          <li>One connection attempt per server from a single location. A server that was down at that moment counts as unreachable.</li>
          <li>Servers that need sign-in could not be graded, so the grades describe open servers only.</li>
          <li>Servers distributed only as packages (npm, PyPI, Docker) are not in this run.</li>
          <li>Token counts are estimates (characters ÷ 3.5).</li>
          <li>
            The census is open source. Reproduce it with <code className="font-mono text-xs">pnpm census</code> in the{" "}
            <a
              href="https://github.com/sameenchand/mcpx"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline underline-offset-4"
            >
              mcpx repository
            </a>
            , or read the data from the{" "}
            <Link href="/docs/api" className="text-primary hover:underline underline-offset-4">
              public API
            </Link>
            .
          </li>
          <li>
            Agents can query the census directly through its MCP server at{" "}
            <code className="font-mono text-xs">{SITE_URL}/mcp</code>, for example to check a server&apos;s
            grade before installing it.
          </li>
        </ul>
      </Panel>
    </div>
  );
}
