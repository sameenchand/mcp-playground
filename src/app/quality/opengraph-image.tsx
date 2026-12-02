import { ImageResponse } from "next/og";
import { getCensusSummary } from "@/lib/census";

export const alt = "State of MCP Server Quality — MCP Playground";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OGImage() {
  const summary = getCensusSummary();
  const num = (n: number) => n.toLocaleString("en-US");
  const share = (n: number) => `${Math.round((n / Math.max(summary.graded, 1)) * 100)}%`;

  return new ImageResponse(
    (
      <div
        style={{
          background: "#0a0a0a",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "28px",
          padding: "80px",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: "700px",
            height: "400px",
            background: "radial-gradient(ellipse at center, rgba(255,255,255,0.04) 0%, transparent 70%)",
            borderRadius: "50%",
          }}
        />

        {/* Breadcrumb */}
        <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "rgba(255,255,255,0.35)", fontSize: "18px" }}>
          <span>MCP Playground</span>
          <span>→</span>
          <span style={{ color: "rgba(255,255,255,0.6)" }}>Registry Census</span>
        </div>

        {/* Headline */}
        <div style={{ fontSize: "68px", fontWeight: 700, color: "white", letterSpacing: "-2px", lineHeight: 1.1, textAlign: "center" }}>
          State of MCP Server Quality
        </div>

        {/* Sub */}
        <div style={{ fontSize: "26px", color: "rgba(255,255,255,0.45)", textAlign: "center", maxWidth: "800px", lineHeight: 1.5 }}>
          Every remote server in the official MCP registry, contacted and graded A to F on descriptions, schemas and context cost.
        </div>

        {/* Stats row */}
        <div style={{ display: "flex", gap: "24px", marginTop: "8px" }}>
          {[
            { label: "Servers contacted", value: num(summary.registry.scanned) },
            { label: "Graded", value: num(summary.graded) },
            {
              label: "Undocumented params",
              value: share(summary.rules.find((r) => r.rule === "prop-no-description")?.servers ?? 0),
            },
            { label: "Over 10k tokens", value: share(summary.over10kTokens) },
          ].map(({ label, value }) => (
            <div
              key={label}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "4px",
                padding: "16px 28px",
                borderRadius: "12px",
                border: "1px solid rgba(255,255,255,0.08)",
                background: "rgba(255,255,255,0.04)",
              }}
            >
              <span style={{ fontSize: "28px", fontWeight: 700, color: "white" }}>{value}</span>
              <span style={{ fontSize: "14px", color: "rgba(255,255,255,0.35)" }}>{label}</span>
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
