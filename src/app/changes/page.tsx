import Link from "next/link";
import type { Metadata } from "next";
import {
  describeChange,
  getChangeSummary,
  type ChangeSummary,
  type ServerChange,
} from "@/lib/census-changes";

const num = (n: number) => n.toLocaleString("en-US");

function day(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

const DESCRIPTION =
  "Which MCP servers changed their tools since the last registry census: new tools that can act, changes shipped without a new version, and servers that stopped asking for credentials.";

export const metadata: Metadata = {
  title: "MCP Server Change Log",
  description: DESCRIPTION,
  alternates: { canonical: "/changes" },
  openGraph: { title: "MCP Server Change Log — MCP Playground", description: DESCRIPTION, url: "/changes" },
};

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-xl border border-border/40 bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold text-foreground mt-1 tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground/70 mt-1">{note}</p>
    </div>
  );
}

function ChangeList({
  title,
  note,
  changes,
  detail,
}: {
  title: string;
  note: string;
  changes: ServerChange[];
  detail: (change: ServerChange) => string;
}) {
  return (
    <section className="rounded-xl border border-border/40 bg-card p-6">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <p className="text-xs text-muted-foreground mt-1 mb-4">{note}</p>
      {changes.length === 0 ? (
        <p className="text-sm text-muted-foreground/70">None in this run.</p>
      ) : (
        <ul className="space-y-3">
          {changes.map((c) => (
            <li key={c.name} className="text-sm">
              <Link
                href={`/server/${encodeURIComponent(c.name)}`}
                className="font-mono text-xs text-foreground hover:text-primary break-all"
              >
                {c.name}
              </Link>
              <p className="text-xs text-muted-foreground mt-0.5 break-words">{detail(c)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function versionNote(change: ServerChange): string {
  const [before, after] = change.version ?? [null, null];
  if (before === null || after === null) return "";
  return before === after ? ` Still reports version ${after}.` : ` Version ${before} → ${after}.`;
}

function Report({ summary }: { summary: ChangeSummary }) {
  const { run } = summary;
  const share = run.compared > 0 ? ((run.changed / run.compared) * 100).toFixed(1) : "0";

  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Stat
          label="Servers that changed tools"
          value={num(run.changed)}
          note={`${share}% of the ${num(run.compared)} graded in both runs`}
        />
        <Stat
          label="Changed without a new version"
          value={num(run.sameVersion)}
          note="tools changed, reported version did not"
        />
        <Stat label="Stopped asking for credentials" value={num(run.opened)} note="now answer anyone" />
        <Stat label="Started asking for credentials" value={num(run.closed)} note="answered anyone last run" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChangeList
          title="New tools that can act"
          note="Servers that added tools whose names suggest an action, such as run, delete, send or pay. Matched on the name only, so check before drawing a conclusion."
          changes={summary.acting}
          detail={(c) => `Added ${c.acts!.join(", ")}${c.acts!.length < c.counts[0] ? ` and ${c.counts[0] - c.acts!.length} more` : ""}.${versionNote(c)}`}
        />
        <ChangeList
          title="Changed without a new version"
          note="A client that approved these tools last week is now sent different ones under the same version number."
          changes={summary.sameVersion}
          detail={(c) => `${describeChange(c).replace(/^./, (x) => x.toUpperCase())}.${versionNote(c)}`}
        />
        <ChangeList
          title="Stopped asking for credentials"
          note="Refused an anonymous client in the last run and lists its tools to anyone now."
          changes={summary.opened}
          detail={() => "Now answers without credentials."}
        />
        <ChangeList
          title="Started asking for credentials"
          note="Answered an anonymous client in the last run and asks for sign-in or a key now."
          changes={summary.closed}
          detail={() => "Now asks for credentials."}
        />
      </div>
    </>
  );
}

export default function ChangesPage() {
  const summary = getChangeSummary();

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-2">
          {summary ? `Registry census · ${day(summary.run.from)} to ${day(summary.run.date)}` : "Registry census"}
        </p>
        <h1 className="text-3xl font-bold text-foreground">MCP Server Change Log</h1>
        <p className="text-muted-foreground mt-2 max-w-3xl">
          Approving an MCP server means approving the tools it showed you that day. Servers can change
          those tools at any time, with or without a new version. Every census run fingerprints each
          tool&apos;s description and input schema, and this page shows what was different from the run
          before.{" "}
          <Link href="/quality" className="text-primary hover:underline underline-offset-4">
            Quality report →
          </Link>
        </p>
      </div>

      {summary ? (
        <Report summary={summary} />
      ) : (
        <div className="rounded-xl border border-border/40 bg-muted/10 px-5 py-6">
          <p className="text-sm text-foreground">The first comparison is on its way.</p>
          <p className="text-xs text-muted-foreground mt-1">
            The census started fingerprinting tools on December 25, 2026. Changes appear here after the
            next weekly run, once there are two runs to compare.
          </p>
        </div>
      )}

      <section className="mt-10 text-sm text-muted-foreground max-w-3xl space-y-2">
        <h2 className="text-sm font-semibold text-foreground">How to read this</h2>
        <p>
          Only servers that answered an anonymous client in both runs are compared, so a server that
          was unreachable one week is not reported as having removed its tools. A change is not a
          verdict: most are ordinary releases. The log exists so that a change you did not expect is
          easy to see.
        </p>
        <p>
          Each server&apos;s own changes are on its page, in the{" "}
          <Link href="/docs/api" className="text-primary hover:underline underline-offset-4">
            API
          </Link>{" "}
          at <code className="font-mono text-xs">/api/v1/census/changes</code>, and available to agents
          through the census MCP server.
        </p>
      </section>
    </div>
  );
}
