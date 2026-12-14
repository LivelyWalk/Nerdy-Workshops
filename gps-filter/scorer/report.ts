// Turns scores into the results table (Markdown) and the error-against-lag
// plot (SVG, no dependencies so it renders on GitHub as is).
import type { Aggregate } from './metrics';

export type Row = { label: string; group: string; overall: Aggregate; byScenario: Record<string, Aggregate> };

const f = (v: number | null, digits = 1) => (v === null ? '–' : v.toFixed(digits));

/** True if no other row is at least as good on both lag and p95 error and better on one. */
export function onFrontier(row: Row, rows: Row[]) {
  const lag = row.overall.lag;
  const err = row.overall.p95Error;
  if (lag === null || err === null) return false;
  return !rows.some((r) => {
    const b = r.overall;
    if (r === row || b.lag === null || b.p95Error === null) return false;
    return b.lag <= lag && b.p95Error <= err && (b.lag < lag || b.p95Error < err);
  });
}

export function markdownTable(rows: Row[], dataset: string) {
  const lines = [
    `Dataset: \`${dataset}\` · ★ = no other row beats it on both p95 error and lag`,
    '',
    '| Filter | Group | Median error (m) | p95 error (m) | Lag (s) | Distance error | Stop precision | Stop recall | False jumps | Recovery (s) |',
    '|---|---|--:|--:|--:|--:|--:|--:|--:|--:|',
  ];
  for (const r of rows) {
    const a = r.overall;
    lines.push(
      `| ${onFrontier(r, rows) ? '★ ' : ''}${r.label} | ${r.group} | ${f(a.medianError)} | ${f(a.p95Error)} | ${f(a.lag, 2)}${a.stuckWalks ? ` (${a.stuckWalks} stuck)` : ''} | ${f(a.distanceErrorPct)} % | ${f(a.stopPrecision, 2)} | ${f(a.stopRecall, 2)} | ${a.falseJumps} | ${f(a.recovery)} |`,
    );
  }
  const scenarios = Object.keys(rows[0]?.byScenario ?? {});
  lines.push('', 'p95 error (m) by scenario:', '', `| Filter | ${scenarios.join(' | ')} |`, `|---|${scenarios.map(() => '--:').join('|')}|`);
  for (const r of rows) lines.push(`| ${r.label} | ${scenarios.map((s) => f(r.byScenario[s].p95Error)).join(' | ')} |`);
  return lines.join('\n') + '\n';
}

const COLORS = ['#2a6fdb', '#e07b39', '#3aa676', '#c2446b', '#7b5cd6', '#8a8a3a', '#2fa3b5', '#b5652f'];

export function errorLagSvg(rows: Row[]) {
  const pts = rows.filter((r) => r.overall.lag !== null && r.overall.p95Error !== null);
  const W = 720, H = 440, L = 64, R = 250, T = 30, B = 54;
  const maxX = Math.max(1, ...pts.map((r) => r.overall.lag!)) * 1.15;
  const maxY = Math.max(1, ...pts.map((r) => r.overall.p95Error!)) * 1.15;
  const sx = (x: number) => L + (x / maxX) * (W - L - R);
  const sy = (y: number) => H - B - (y / maxY) * (H - T - B);
  const out: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="system-ui, sans-serif" font-size="12">`,
    `<rect width="${W}" height="${H}" fill="#fff"/>`,
    `<text x="${L}" y="18" font-size="14" font-weight="600">p95 position error against lag (lower left is better)</text>`,
  ];
  for (let i = 0; i <= 5; i += 1) {
    const x = (maxX * i) / 5, y = (maxY * i) / 5;
    out.push(`<line x1="${sx(x)}" y1="${T}" x2="${sx(x)}" y2="${H - B}" stroke="#eee"/>`, `<text x="${sx(x)}" y="${H - B + 16}" text-anchor="middle" fill="#555">${x.toFixed(1)}</text>`);
    out.push(`<line x1="${L}" y1="${sy(y)}" x2="${W - R}" y2="${sy(y)}" stroke="#eee"/>`, `<text x="${L - 8}" y="${sy(y) + 4}" text-anchor="end" fill="#555">${y.toFixed(1)}</text>`);
  }
  out.push(`<line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="#333"/>`, `<line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" stroke="#333"/>`);
  out.push(`<text x="${(L + W - R) / 2}" y="${H - 14}" text-anchor="middle">lag (s)</text>`);
  out.push(`<text transform="translate(18 ${(T + H - B) / 2}) rotate(-90)" text-anchor="middle">p95 error (m)</text>`);
  pts.forEach((r, i) => {
    const c = COLORS[i % COLORS.length];
    const cx = sx(r.overall.lag!), cy = sy(r.overall.p95Error!);
    const shape = r.group === 'ablation'
      ? `<rect x="${cx - 5}" y="${cy - 5}" width="10" height="10" fill="${c}"/>`
      : `<circle cx="${cx}" cy="${cy}" r="6" fill="${c}"/>`;
    out.push(shape);
    const ly = T + 10 + i * 20;
    out.push(r.group === 'ablation' ? `<rect x="${W - R + 16}" y="${ly - 5}" width="10" height="10" fill="${c}"/>` : `<circle cx="${W - R + 21}" cy="${ly}" r="5" fill="${c}"/>`);
    out.push(`<text x="${W - R + 32}" y="${ly + 4}">${escapeXml(r.label)}${onFrontier(r, pts) ? ' ★' : ''}${r.overall.stuckWalks ? ` (lag on ${r.overall.walks - r.overall.stuckWalks} walks)` : ''}</text>`);
  });
  out.push('</svg>');
  return out.join('\n') + '\n';
}

function escapeXml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
