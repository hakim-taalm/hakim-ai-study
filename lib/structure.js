'use strict';

// Turns the AI's chapter/lesson answer into an index we can trust: page ranges
// clamped, sorted, no overlaps, every page covered. Falls back to an even split
// when the AI answer is unusable, and says so instead of pretending.

const { countLetters } = require('./text');
const { unitName, unitMany } = require('./units');

function firstLines(text, max = 150) {
  const clean = String(text || '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 1)
    .join(' ')
    .replace(/\s+/g, ' ');
  return clean.slice(0, max);
}

function buildPageMap(pages, lang, unit = 'page') {
  const label = unitName(unit, lang);
  return pages
    .filter((p) => countLetters(p.text) > 0)
    .map((p) => `${label} ${p.n}${p.title ? ` — ${p.title}` : ''}: ${firstLines(p.text)}`)
    .join('\n');
}

function clamp(n, lo, hi) {
  const v = Math.round(Number(n));
  if (!Number.isFinite(v)) return lo;
  return Math.min(hi, Math.max(lo, v));
}

function fillerTitle(start, end, lang, unit = 'page') {
  if (start === end) return `${unitName(unit, lang)} ${start}`;
  return `${unitMany(unit, lang)} ${start}–${end}`;
}

function finalize(rawChapters, pageCount, lang, { estimated = false, title = '', subject = '', unit = 'page' } = {}) {
  const flat = [];
  let chapterIndex = 0;
  for (const chapter of rawChapters || []) {
    chapterIndex += 1;
    const chapterTitle =
      (chapter && chapter.title && String(chapter.title).trim()) ||
      (lang === 'en' ? `Chapter ${chapterIndex}` : `الفصل ${chapterIndex}`);
    const lessons = Array.isArray(chapter && chapter.lessons) ? chapter.lessons : [];
    for (const lesson of lessons) {
      const start = clamp(lesson && lesson.startPage, 1, pageCount);
      const end = clamp(lesson && lesson.endPage, 1, pageCount);
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      flat.push({
        chapterTitle,
        title: (lesson && lesson.title && String(lesson.title).trim()) || fillerTitle(lo, hi, lang, unit),
        startPage: lo,
        endPage: hi,
      });
    }
  }

  flat.sort((a, b) => a.startPage - b.startPage || a.endPage - b.endPage);

  const out = [];
  let cursor = 1;
  for (const item of flat) {
    if (cursor > pageCount) break;
    const start = Math.max(item.startPage, cursor);
    const end = Math.min(Math.max(item.endPage, start), pageCount);
    if (start > cursor) {
      out.push({
        chapterTitle: item.chapterTitle,
        title: fillerTitle(cursor, start - 1, lang, unit),
        startPage: cursor,
        endPage: start - 1,
      });
    }
    out.push({ ...item, startPage: start, endPage: end });
    cursor = end + 1;
  }
  if (cursor <= pageCount) {
    const chapterTitle = out.length ? out[out.length - 1].chapterTitle : lang === 'en' ? 'Book' : 'الكتاب';
    out.push({
      chapterTitle,
      title: fillerTitle(cursor, pageCount, lang, unit),
      startPage: cursor,
      endPage: pageCount,
    });
  }

  const lessons = out.map((item, i) => ({
    id: `l${i + 1}`,
    title: item.title,
    chapterTitle: item.chapterTitle,
    startPage: item.startPage,
    endPage: item.endPage,
  }));

  const chapters = [];
  for (const lesson of lessons) {
    let chapter = chapters.find((c) => c.title === lesson.chapterTitle);
    if (!chapter) {
      chapter = { id: `c${chapters.length + 1}`, title: lesson.chapterTitle, lessons: [] };
      chapters.push(chapter);
    }
    chapter.lessons.push({ id: lesson.id, title: lesson.title, startPage: lesson.startPage, endPage: lesson.endPage });
  }

  return { title: String(title || '').trim(), subject: String(subject || '').trim(), chapters, lessons, estimated };
}

function heuristicIndex(pages, pageCount, lang, unit = 'page') {
  const size = pageCount <= 24 ? 6 : 8;
  const chapters = [];
  let index = 0;
  for (let start = 1; start <= pageCount; start += size) {
    const end = Math.min(pageCount, start + size - 1);
    index += 1;
    const chapterTitle = lang === 'en' ? `Part ${index}` : `الجزء ${index}`;
    const lessonTitle = fillerTitle(start, end, lang, unit);
    chapters.push({ title: chapterTitle, lessons: [{ title: lessonTitle, startPage: start, endPage: end }] });
  }
  return finalize(chapters, pageCount, lang, { estimated: true, unit });
}

function normalizeAiIndex(parsed, { pageCount, lang, fallbackTitle, subject, unit = 'page' }) {
  if (!parsed || !Array.isArray(parsed.chapters) || !parsed.chapters.length) {
    return heuristicIndex([], pageCount, lang, unit);
  }
  const total = parsed.chapters.reduce(
    (n, c) => n + (Array.isArray(c.lessons) ? c.lessons.length : 0),
    0
  );
  if (!total) return heuristicIndex([], pageCount, lang, unit);
  const result = finalize(parsed.chapters, pageCount, lang, {
    title: parsed.title || fallbackTitle || '',
    subject: parsed.subject || subject || '',
    unit,
  });
  if (!result.lessons.length) return heuristicIndex([], pageCount, lang, unit);
  return result;
}

module.exports = { buildPageMap, normalizeAiIndex, heuristicIndex };
