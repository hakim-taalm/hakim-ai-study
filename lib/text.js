'use strict';

// Text helpers: Arabic-aware normalisation, tokenising and a small BM25 index
// used to ground "Ask Hakim" answers in the book's own pages.

const AR_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

const AR_STOPWORDS = new Set([
  'في', 'من', 'على', 'عن', 'الى', 'إلى', 'مع', 'هذا', 'هذه', 'ذلك', 'تلك',
  'التي', 'الذي', 'الذين', 'هو', 'هي', 'هم', 'كان', 'كانت', 'يكون', 'تكون',
  'ما', 'لا', 'لم', 'لن', 'قد', 'كل', 'بعض', 'أو', 'او', 'ثم', 'بل', 'حتى',
  'بين', 'عند', 'عندما', 'كذلك', 'أي', 'اي', 'أن', 'ان', 'إن', 'اذا', 'إذا',
  'له', 'لها', 'لهم', 'به', 'بها', 'فيه', 'فيها', 'منه', 'منها', 'و', 'ف',
  'the', 'a', 'an', 'of', 'to', 'in', 'on', 'and', 'or', 'is', 'are', 'was',
  'were', 'be', 'been', 'it', 'this', 'that', 'these', 'those', 'for', 'with',
  'as', 'at', 'by', 'from', 'we', 'you', 'they', 'he', 'she', 'his', 'her'
]);

function normalize(input) {
  if (!input) return '';
  let s = String(input);
  // NFKC folds Arabic presentation forms (U+FE70-FEFF) back to base letters,
  // which many Arabic PDFs use instead of the normal code points.
  try {
    s = s.normalize('NFKC');
  } catch (e) {}
  s = s.replace(AR_DIACRITICS, '');
  s = s.replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627'); // alef forms -> alef
  s = s.replace(/\u0649/g, '\u064A'); // alef maqsura -> ya
  s = s.replace(/\u0629/g, '\u0647'); // ta marbuta -> ha
  s = s.replace(/[\u200E\u200F\u202A-\u202E]/g, '');
  s = s.replace(/[^\p{L}\p{N}\s]/gu, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  return s.toLowerCase();
}

function tokenize(input) {
  const norm = normalize(input);
  if (!norm) return [];
  return norm
    .split(' ')
    .filter((t) => t.length >= 2 && !AR_STOPWORDS.has(t));
}

function countLetters(text) {
  const m = String(text || '').match(/[\u0621-\u064A\u0660-\u0669a-zA-Z]/g);
  return m ? m.length : 0;
}

// A page is treated as "needs OCR" when the PDF text layer gives us almost nothing.
function looksEmpty(text) {
  const letters = countLetters(text);
  if (letters < 40) return true;
  const replacement = (String(text).match(/\uFFFD/g) || []).length;
  return replacement > letters * 0.2;
}

function chunkPages(pages) {
  // One chunk per page keeps page references exact. Very long pages are split
  // but keep the same page number.
  const chunks = [];
  for (const page of pages) {
    const text = (page.text || '').trim();
    if (!text) continue;
    if (text.length <= 2200) {
      chunks.push({ page: page.n, text, tokens: tokenize(text) });
    } else {
      const parts = Math.ceil(text.length / 1800);
      const size = Math.ceil(text.length / parts);
      for (let i = 0; i < parts; i++) {
        const slice = text.slice(i * size, (i + 1) * size);
        chunks.push({ page: page.n, text: slice, tokens: tokenize(slice) });
      }
    }
  }
  return chunks;
}

class BookIndex {
  constructor(pages) {
    this.chunks = chunkPages(pages);
    this.df = new Map();
    let totalLen = 0;
    for (const c of this.chunks) {
      totalLen += c.tokens.length;
      const seen = new Set(c.tokens);
      for (const t of seen) this.df.set(t, (this.df.get(t) || 0) + 1);
    }
    this.avgLen = this.chunks.length ? totalLen / this.chunks.length : 0;
    this.N = this.chunks.length;
  }

  search(query, { k = 6, boostPages = [] } = {}) {
    const qTokens = tokenize(query);
    if (!qTokens.length || !this.N) return [];
    const k1 = 1.4;
    const b = 0.75;
    const boost = new Set(boostPages);
    const scored = [];
    for (const chunk of this.chunks) {
      const tf = new Map();
      for (const t of chunk.tokens) tf.set(t, (tf.get(t) || 0) + 1);
      let score = 0;
      for (const q of qTokens) {
        const f = tf.get(q);
        if (!f) continue;
        const df = this.df.get(q) || 0;
        const idf = Math.log(1 + (this.N - df + 0.5) / (df + 0.5));
        const denom = f + k1 * (1 - b + (b * chunk.tokens.length) / (this.avgLen || 1));
        score += idf * ((f * (k1 + 1)) / denom);
      }
      if (score > 0) {
        if (boost.has(chunk.page)) score *= 1.35;
        scored.push({ ...chunk, score });
      }
    }
    scored.sort((a, b2) => b2.score - a.score);
    const out = [];
    const usedPages = new Map();
    for (const hit of scored) {
      const seen = usedPages.get(hit.page) || 0;
      if (seen >= 2) continue;
      usedPages.set(hit.page, seen + 1);
      out.push(hit);
      if (out.length >= k) break;
    }
    return out;
  }
}

module.exports = { normalize, tokenize, countLetters, looksEmpty, BookIndex };
