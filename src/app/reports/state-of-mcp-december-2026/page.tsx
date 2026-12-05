import Link from "next/link";
import type { Metadata } from "next";
import { GRADES, STATUS_LABELS, ruleDocsHref, ruleLabel } from "@/lib/census";
import { REPORT } from "@/lib/reports/state-of-mcp-2026-12";

const num = (n: number) => n.toLocaleString("en-US");

function pct(n: number, total: number, digits?: number): string {
  const share = (n / total) * 100;
  return `${share.toFixed(digits ?? (share < 10 ? 1 : 0))}%`;
}

const PATH = `/reports/${REPORT.slug}`;
const DESCRIPTION = `We contacted all ${num(REPORT.registry.withRemote)} remote servers in the official MCP registry and graded the ${num(REPORT.graded)} that answered. Small servers mostly do well; big ones pay for it in context, and ${pct(REPORT.outcomes[1].servers, REPORT.registry.withRemote)} won't list a tool without credentials.`;

export const metadata: Metadata = {
  title: REPORT.title,
  description: DESCRIPTION,
  alternates: { canonical: PATH },
  openGraph: { title: REPORT.title, description: DESCRIPTION, url: PATH, type: "article" },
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

/** One horizontal bar per row, a single series, labelled directly. */
function Bars({ rows, caption }: { rows: Array<{ label: React.ReactNode; key: string; value: number; display: string; tip: string }>; caption: string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <figure className="my-6">
      <ul className="space-y-3" aria-label={caption}>
        {rows.map((r) => (
          <li key={r.key} title={r.tip} className="group">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-foreground min-w-0">{r.label}</span>
              <span className="text-xs text-muted-foreground tabular-nums shrink-0">{r.display}</span>
            </div>
            <div className="h-2 rounded-full bg-muted/40 mt-1.5 overflow-hidden">
              <div
                className="h-full rounded-full bg-primary/70 group-hover:bg-primary transition-colors"
                style={{ width: `${Math.max((r.value / max) * 100, 0.5)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
      <figcaption className="text-xs text-muted-foreground mt-3">{caption}</figcaption>
    </figure>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="text-xl font-semibold text-foreground mb-3">{title}</h2>
      <div className="space-y-4 text-[15px] leading-relaxed text-muted-foreground">{children}</div>
    </section>
  );
}

const Strong = ({ children }: { children: React.ReactNode }) => (
  <strong className="font-semibold text-foreground">{children}</strong>
);

const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <Link href={href} className="text-primary hover:underline underline-offset-4">
    {children}
  </Link>
);

export default function StateOfMcpDecember2026() {
  const { registry, graded, outcomes, grades, tokens, big } = REPORT;
  const contacted = registry.withRemote;
  const authRequired = outcomes.find((o) => o.status === "auth-required")!.servers;
  const date = new Date(`${REPORT.censusDate}T00:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });

  return (
    <article className="mx-auto max-w-3xl px-4 sm:px-6 py-10">
      <header>
        <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-2">
          Report · Registry census of {date}
        </p>
        <h1 className="text-3xl font-bold text-foreground">{REPORT.title}</h1>
        <p className="text-muted-foreground mt-3 text-[15px] leading-relaxed">
          The official MCP registry lists {num(registry.active)} active servers, and {num(contacted)} of
          them publish a remote endpoint. We connected to every one of those endpoints, read the tools,
          resources and prompts they advertise, and graded the {num(graded)} that answered. No tools were
          called and no credentials were sent. The live numbers, updated weekly, are on the{" "}
          <A href="/quality">quality report</A>.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-4 mt-8">
        <Stat label="Servers contacted" value={num(contacted)} note={`of ${num(registry.active)} active in the registry`} />
        <Stat label="Answered and graded" value={num(graded)} note={`${pct(graded, contacted)} of servers contacted`} />
        <Stat label="Graded A" value={pct(grades.A, graded)} note={`only ${pct(REPORT.clean, graded)} have no findings at all`} />
        <Stat label="Median context cost" value={`~${num(tokens.p50)}`} note="tokens of tool definitions" />
      </div>

      <Section title="1. Half the remote servers don't answer an anonymous client">
        <p>
          Only {pct(graded, contacted)} of the endpoints we contacted answered an anonymous{" "}
          <code className="font-mono text-xs">tools/list</code>. The biggest group of the rest,{" "}
          <Strong>{num(authRequired)} servers ({pct(authRequired, contacted)})</Strong>, asked for
          sign-in or an API key before showing anything. That is a reasonable choice for a server that acts
          on a user&apos;s account, but it also means an agent, or a person, can&apos;t see what a server
          does before handing it credentials.
        </p>
        <Bars
          caption={`Outcome of connecting to each of the ${num(contacted)} remote servers, December 2, 2026.`}
          rows={outcomes.map((o) => ({
            key: o.status,
            label: STATUS_LABELS[o.status],
            value: o.servers,
            display: `${num(o.servers)} · ${pct(o.servers, contacted)}`,
            tip: `${STATUS_LABELS[o.status]}: ${num(o.servers)} servers`,
          }))}
        />
        <p>
          Another {num(outcomes[2].servers)} need configuration before anyone can connect: a URL placeholder
          such as a region or account ID, or a required header such as an API key.{" "}
          {num(outcomes[4].servers)} refused us with a rate limit, most of them from one host that serves
          thousands of registry entries; the census now retries those slowly.
        </p>
      </Section>

      <Section title="2. Most servers are small and mostly fine">
        <p>
          The median graded server has <Strong>{REPORT.toolsMedian} tools</Strong>, and{" "}
          {pct(grades.A, graded)} earn an A. Grades are averaged per tool, resource and prompt, so a server
          is judged on how good its typical tool is, not on how many it has. Up to 40 tools, the share of A
          grades barely changes with size.
        </p>
        <Bars
          caption="Share of servers graded A, by number of tools. 38 servers with no tools at all are left out."
          rows={REPORT.bySize.map((b) => ({
            key: b.tools,
            label: `${b.tools} tools`,
            value: b.A,
            display: `${b.A.toFixed(1)}% A · ${num(b.servers)} servers`,
            tip: `${b.tools} tools: A ${b.A}%, B ${b.B}%, C ${b.C}%, D ${b.D}%, F ${b.F}%`,
          }))}
        />
        <details className="rounded-lg border border-border/40 bg-card px-4 py-3 text-sm">
          <summary className="cursor-pointer text-foreground">Full grade distribution by size</summary>
          <div className="overflow-x-auto mt-3">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="text-muted-foreground border-b border-border/30">
                  <th className="text-left font-medium py-1.5">Tools</th>
                  <th className="text-right font-medium py-1.5">Servers</th>
                  {GRADES.map((g) => (
                    <th key={g} className="text-right font-medium py-1.5">
                      {g}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {REPORT.bySize.map((b) => (
                  <tr key={b.tools} className="border-b border-border/20 text-foreground">
                    <td className="py-1.5">{b.tools}</td>
                    <td className="py-1.5 text-right">{num(b.servers)}</td>
                    {GRADES.map((g) => (
                      <td key={g} className="py-1.5 text-right">
                        {b[g].toFixed(1)}%
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Section>

      <Section title="3. Big servers pay in context">
        <p>
          Past 40 tools the picture changes: only <Strong>10% of the {num(big.servers)} largest servers
          get an A</Strong>. Mostly that is cost, not quality: the median server
          with more than 40 tools spends <Strong>~{num(big.medianTokens)} tokens</Strong> on tool
          definitions, and {num(big.over10k)} of them ({pct(big.over10k, big.servers)}) cost more than
          10,000. A client loads those definitions into every conversation before the user types anything,
          so the grade is capped once a server crosses 10,000 tokens. {num(big.atCap)} of those{" "}
          {num(big.over10k)} sit exactly at a cap, and large servers that stay under 10,000 tokens get an A{" "}
          {big.underCapA}% of the time.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Stat label="Median" value={`~${num(tokens.p50)}`} note="tokens" />
          <Stat label="90th percentile" value={`~${num(tokens.p90)}`} note="tokens" />
          <Stat label="99th percentile" value={`~${num(tokens.p99)}`} note="tokens" />
          <Stat label="Largest" value={`~${num(tokens.max)}`} note={`${num(REPORT.toolsMax)} tools`} />
        </div>
        <p>
          {num(tokens.over10k)} servers ({pct(tokens.over10k, graded)}) cost more than 10,000 tokens. Two
          or three of them in one client can take a meaningful slice of a model&apos;s context window. If you
          run a large server, splitting it by task or trimming descriptions moves the grade more than any
          other fix. You can measure your own client setup with{" "}
          <A href="/docs/ci">npx @samsec/mcpx scan</A>.
        </p>
      </Section>

      <Section title="4. The common problems are about guidance, not breakage">
        <p>
          Hard errors are rare: almost every server returns valid schemas with descriptions. What&apos;s
          missing is guidance for the model. {pct(REPORT.problems[0].servers, graded)} of servers have tools
          that mark no parameter as required, so the model can&apos;t tell which arguments it must supply,
          and <Strong>{pct(REPORT.problems[2].servers, graded)} leave at least one parameter undescribed</Strong>.
        </p>
        <Bars
          caption={`Share of the ${num(graded)} graded servers with each problem. Each rule links to how to fix it.`}
          rows={REPORT.problems.map((p) => {
            const href = ruleDocsHref(p.rule);
            return {
              key: p.rule,
              label: href ? <A href={href}>{ruleLabel(p.rule)}</A> : ruleLabel(p.rule),
              value: p.servers,
              display: `${num(p.servers)} · ${pct(p.servers, graded)}`,
              tip: `${ruleLabel(p.rule)}: ${num(p.servers)} servers`,
            };
          })}
        />
        <p>
          Long descriptions ({pct(REPORT.problems[1].servers, graded)} of servers have a tool description
          over 300 characters) are only an info-level finding. They aren&apos;t wrong, but every character
          is paid for in context on every request.
        </p>
      </Section>

      <Section title="5. A small number of servers carry patterns worth a look">
        <p>
          We also check every string a client shows the model for known tool-poisoning patterns: text that
          tells the model to ignore its instructions or hide something from the user, invisible Unicode,
          long runs of padding, and references to credential files. <Strong>{num(REPORT.security.servers)}{" "}
          servers ({pct(REPORT.security.servers, graded, 1)})</Strong> matched at least one.
        </p>
        <Bars
          caption="Graded servers matching each security pattern. Pattern matches, not confirmed attacks."
          rows={REPORT.security.rules.map((r) => ({
            key: r.rule,
            label: <A href={ruleDocsHref(r.rule) ?? "/docs/grading"}>{ruleLabel(r.rule)}</A>,
            value: r.servers,
            display: num(r.servers),
            tip: `${ruleLabel(r.rule)}: ${num(r.servers)} servers`,
          }))}
        />
        <p>
          A match is often benign: a file tool that mentions <code className="font-mono text-xs">.env</code>,
          or a security scanner quoting the phrases it detects. Because a match is a reason to look rather
          than a verdict, we publish these as totals and never name servers.
        </p>
      </Section>

      <Section title="6. Other things we noticed">
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <Strong>Streamable HTTP has won.</Strong> {num(REPORT.transport.streamableHttp)} of{" "}
            {num(graded)} graded servers answered over Streamable HTTP; only {REPORT.transport.sse} still
            needed the older SSE transport.
          </li>
          <li>
            <Strong>MCP servers are mostly tools.</Strong> Only {pct(REPORT.withResources, graded)} expose
            resources and {pct(REPORT.withPrompts, graded)} expose prompts.
          </li>
          <li>
            <Strong>The registry is new and moving fast.</Strong> {pct(REPORT.publishedOctNov, contacted)} of
            the servers we contacted published their current version in October or November 2026.
          </li>
          <li>
            <Strong>Hosting is spread thin, with a few big exceptions.</Strong> The {num(graded)} graded
            servers sit on {num(REPORT.hosts)} different hostnames, but a single hostname serves{" "}
            {num(REPORT.largestHostServers)} registry entries.
          </li>
          <li>
            <Strong>Connecting is quick.</Strong> The median server finished connecting in{" "}
            {num(REPORT.connectMs.p50)} ms; one in ten took more than {num(REPORT.connectMs.p90)} ms.
          </li>
        </ul>
      </Section>

      <Section title="Method">
        <p>
          The census reads the official registry&apos;s v0.1 API, keeps each active server&apos;s latest
          version that declares a remote endpoint, and connects once with a 15-second limit, trying
          Streamable HTTP and then SSE. It records only what the server advertises. Grades use the rules on
          the <A href="/docs/grading">grading page</A>: each tool, resource and prompt starts at 100 and loses
          points per finding, the server&apos;s score is the average, and large context costs cap the grade.
          The census code is open source in{" "}
          <a href="https://github.com/sameenchand/mcpx" className="text-primary hover:underline underline-offset-4">
            mcpx
          </a>
          , and the data is available from the <A href="/docs/api">census API</A> and the{" "}
          census MCP server at <code className="font-mono text-xs">/mcp</code>, described in the{" "}
          <A href="/llms.txt">llms.txt</A>.
        </p>
        <p>
          Run it on your own server: <A href="/lint">grade a URL</A> in the browser, or add{" "}
          <A href="/docs/ci">mcpx to CI</A> to fail a build when the grade drops.
        </p>
      </Section>
    </article>
  );
}
