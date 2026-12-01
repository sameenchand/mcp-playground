/**
 * Shields-style SVG badge showing a server's census grade.
 * Only values from our own data are written into the markup.
 */

import type { Grade } from "@/lib/census";

const GRADE_COLORS: Record<Grade, string> = {
  A: "#2ea043",
  B: "#1f6feb",
  C: "#bf8700",
  D: "#bc4c00",
  F: "#cf222e",
};

const NEUTRAL = "#6e7681";
const LABEL = "MCP quality";
const LABEL_WIDTH = 78;

export function buildGradeBadge(result: { grade: Grade; score: number } | null): string {
  const value = result ? `${result.grade} · ${Math.round(result.score)}/100` : "not graded";
  const color = result ? GRADE_COLORS[result.grade] : NEUTRAL;
  const valueWidth = Math.round(value.length * 6.6) + 14;
  const width = LABEL_WIDTH + valueWidth;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="${LABEL}: ${value}">
  <title>${LABEL}: ${value}</title>
  <linearGradient id="s" x2="0" y2="100%">
    <stop offset="0" stop-color="#bbb" stop-opacity=".1"/>
    <stop offset="1" stop-opacity=".1"/>
  </linearGradient>
  <clipPath id="r">
    <rect width="${width}" height="20" rx="3" fill="#fff"/>
  </clipPath>
  <g clip-path="url(#r)">
    <rect width="${LABEL_WIDTH}" height="20" fill="#555"/>
    <rect x="${LABEL_WIDTH}" width="${valueWidth}" height="20" fill="${color}"/>
    <rect width="${width}" height="20" fill="url(#s)"/>
  </g>
  <g fill="#fff" text-anchor="middle" font-family="DejaVu Sans,Verdana,Geneva,sans-serif" font-size="11">
    <text aria-hidden="true" x="${LABEL_WIDTH / 2}" y="15" fill="#010101" fill-opacity=".3">${LABEL}</text>
    <text x="${LABEL_WIDTH / 2}" y="14">${LABEL}</text>
    <text aria-hidden="true" x="${LABEL_WIDTH + valueWidth / 2}" y="15" fill="#010101" fill-opacity=".3">${value}</text>
    <text x="${LABEL_WIDTH + valueWidth / 2}" y="14">${value}</text>
  </g>
</svg>`;
}
