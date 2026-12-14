'use strict';

// A book is a list of segments. What a segment is depends on where the book
// came from: a PDF page, a PowerPoint slide, or a heading section in a Word
// file or pasted text. Citations must name the real unit, never "page" for
// something that has no pages.

const UNITS = {
  page: { ar: 'صفحة', arMany: 'صفحات', arShort: 'ص', en: 'page', enMany: 'pages', enShort: 'p.' },
  slide: { ar: 'شريحة', arMany: 'شرائح', arShort: 'شريحة', en: 'slide', enMany: 'slides', enShort: 'slide' },
  section: { ar: 'قسم', arMany: 'أقسام', arShort: 'قسم', en: 'section', enMany: 'sections', enShort: 'section' },
  // Video captions have no pages: a citation is a timestamp.
  time: { ar: 'مقطع', arMany: 'مقاطع', arShort: '', en: 'segment', enMany: 'segments', enShort: '' },
};

function unitInfo(unit) {
  return UNITS[unit] || UNITS.page;
}

function unitName(unit, lang) {
  const u = unitInfo(unit);
  return lang === 'en' ? u.en : u.ar;
}

function unitMany(unit, lang) {
  const u = unitInfo(unit);
  return lang === 'en' ? u.enMany : u.arMany;
}

// "صفحة 12" / "شريحة 3" / "قسم 2"
function cite(unit, n, lang) {
  return `${unitName(unit, lang)} ${n}`;
}

// The short form used inside the model's parentheses: (ص 12) / (شريحة 3) / (قسم 2)
function citeShort(unit, n, lang) {
  const u = unitInfo(unit);
  const name = lang === 'en' ? u.enShort : u.arShort;
  return `${name} ${n}`;
}

function rangeLabel(unit, from, to, lang) {
  return `${unitMany(unit, lang)} ${from}–${to}`;
}

function countLabel(unit, n, lang) {
  return `${n} ${unitName(unit, lang)}`;
}

function mmss(totalSeconds) {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

function tsToSeconds(ts) {
  const parts = String(ts || '')
    .split(':')
    .map((x) => Number(x));
  if (parts.some((n) => !Number.isFinite(n))) return null;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return null;
}

// The citation example a prompt shows the model.
function citeExample(unit, lang) {
  if (unit === 'time') return '(02:15)';
  return `(${citeShort(unit, 12, lang)})`;
}

module.exports = {
  UNITS,
  unitInfo,
  unitName,
  unitMany,
  cite,
  citeShort,
  citeExample,
  rangeLabel,
  countLabel,
  mmss,
  tsToSeconds,
};
