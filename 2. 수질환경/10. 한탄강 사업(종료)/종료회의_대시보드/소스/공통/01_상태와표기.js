// ─── State & Helpers ──────────────────────────────────────────
let curStep = 1;
let baseChoice = "auto";
let showRivers = true;
let s2Item = "TOC", s2Sigun = "전체";
let s3ProfMode = "org", s3TribMode = "tn";
let s4Month = 6, s4SewolMode = "heat", s4Timer = null;
let s5Mode = "all4";
let s6Sigun = "전체", qStation = "한탄강 연4", qItem = "색도", qPer = "all";

const stByName = Object.fromEntries(PRES.stations.map(s => [s.name, s]));
const facByName = Object.fromEntries(PRES.facilities.map(f => [f.name, f]));
const allByName = Object.assign({}, stByName, facByName);

const DEC = { TOC:1, BOD:1, SS:1, "T-N":2, "T-P":3, 색도:0 };
const UNIT = { TOC:"mg/L", BOD:"mg/L", SS:"mg/L", "T-N":"mg/L", "T-P":"mg/L", 색도:"도" };
const LIM2 = { TOC:4.0, BOD:3.0, SS:25.0, "T-P":0.100, 색도:15 };

function fmt(v, it) {
  if (v == null || Number.isNaN(v)) return "-";
  const d = DEC[it] ?? 1;
  return d === 0 ? String(Math.round(v)) : Number(v).toFixed(d);
}

function rampColor(t) {
  // 0 (clean blue) -> 0.5 (amber) -> 1 (red)
  t = Math.max(0, Math.min(1, t));
  const stops = [
    [29, 91, 163],
    [13, 148, 136],
    [234, 179, 8],
    [234, 88, 12],
    [220, 38, 38]
  ];
  const idx = t * (stops.length - 1);
  const i0 = Math.floor(idx), i1 = Math.min(stops.length - 1, i0 + 1), f = idx - i0;
  const c = stops[i0].map((v, k) => Math.round(v + (stops[i1][k] - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function facRamp(t) {
  t = Math.max(0, Math.min(1, t));
  const c0 = [196, 181, 253], c1 = [91, 33, 182];
  const c = c0.map((v, k) => Math.round(v + (c1[k] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

function colorCellBg(v) {
  if (v == null) return { bg: "#f8fafc", fg: "#94a3b8" };
  if (v <= 12) return { bg: "#dcfce7", fg: "#14532d" };
  if (v <= 15) return { bg: "#bbf7d0", fg: "#14532d" };
  if (v <= 20) return { bg: "#fef9c3", fg: "#713f12" };
  if (v <= 30) return { bg: "#fed7aa", fg: "#7c2d12" };
  return { bg: "#fecaca", fg: "#7f1d1d" };
}

function gradeBadgeClass(g) {
  if (!g) return "g-neu";
  if (["Ⅰa","Ⅰb","Ⅱ"].includes(g)) return "g-ok";
  if (g === "Ⅲ") return "g-mid";
  return "g-bad";
}

