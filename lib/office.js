'use strict';

// Word (.docx), PowerPoint (.pptx) and pasted text.
//
// All three end up as the same thing the rest of the app already understands:
// an ordered list of segments, each with text. Only the unit differs, so a
// citation can name what the reader is actually looking at: a heading section,
// a slide, or a paragraph block.

const zlib = require('zlib');

/* --------------------------------- ZIP ---------------------------------- */

// A .docx/.pptx is a ZIP of XML files. Reading it needs no dependency: walk the
// central directory and inflate the entries we want.
function readZip(buf) {
  let eocd = -1;
  const min = Math.max(0, buf.length - 66000);
  for (let i = buf.length - 22; i >= min; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('FILE_NOT_ZIP');
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    if (off + 46 > buf.length || buf.readUInt32LE(off) !== 0x02014b50) break;
    const method = buf.readUInt16LE(off + 10);
    const compSize = buf.readUInt32LE(off + 20);
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    const localOff = buf.readUInt32LE(off + 42);
    const name = buf.toString('utf8', off + 46, off + 46 + nameLen);
    entries.set(name, { method, compSize, localOff });
    off += 46 + nameLen + extraLen + commentLen;
  }
  return {
    names: () => [...entries.keys()],
    has: (name) => entries.has(name),
    read(name) {
      const e = entries.get(name);
      if (!e) return null;
      const nameLen = buf.readUInt16LE(e.localOff + 26);
      const extraLen = buf.readUInt16LE(e.localOff + 28);
      const start = e.localOff + 30 + nameLen + extraLen;
      const data = buf.subarray(start, start + e.compSize);
      if (e.method === 0) return data;
      if (e.method === 8) return zlib.inflateRawSync(data);
      return null;
    },
    text(name) {
      const b = this.read(name);
      return b ? b.toString('utf8') : null;
    },
  };
}

/* --------------------------------- XML ---------------------------------- */

function decodeEntities(s) {
  return String(s || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => safeChar(parseInt(d, 10)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function safeChar(code) {
  try {
    return String.fromCodePoint(code);
  } catch (e) {
    return '';
  }
}

function tidy(s) {
  return String(s || '')
    .replace(/\u0000/g, '')
    .replace(/[\u00a0\u2007\u202f]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/* --------------------------------- DOCX --------------------------------- */

function docxParagraphs(xml) {
  const out = [];
  const paras = xml.match(/<w:p\b[\s\S]*?<\/w:p>/g) || [];
  for (const p of paras) {
    const styleMatch = p.match(/<w:pStyle\b[^>]*w:val="([^"]+)"/);
    const style = styleMatch ? styleMatch[1] : '';
    const outline = p.match(/<w:outlineLvl\b[^>]*w:val="(\d+)"/);
    let text = '';
    const tokens = p.match(/<w:t\b[^>]*>[\s\S]*?<\/w:t>|<w:tab\b[^>]*\/>|<w:br\b[^>]*\/>/g) || [];
    for (const t of tokens) {
      if (/^<w:t\b/.test(t)) text += decodeEntities(t.replace(/<[^>]+>/g, ''));
      else if (/^<w:tab\b/.test(t)) text += ' ';
      else text += '\n';
    }
    text = tidy(text);
    if (!text) continue;
    const headingLevel = /heading\s*([1-9])/i.test(style)
      ? Number(RegExp.$1)
      : /^title$/i.test(style)
      ? 1
      : outline
      ? Number(outline[1]) + 1
      : 0;
    out.push({ text, headingLevel });
  }
  return out;
}

// Word files often carry no heading styles at all. A short standalone line that
// ends without a full stop is the next best signal for a section start.
function looksLikeHeadingLine(text) {
  const t = text.trim();
  if (t.length < 3 || t.length > 80) return false;
  if (/[.؟!]$/.test(t)) return false;
  if (t.split(/\s+/).length > 9) return false;
  return true;
}

function groupIntoSections(paragraphs, fallbackTitle) {
  const sections = [];
  let current = null;
  const start = (title) => {
    current = { title: title || '', parts: [] };
    sections.push(current);
  };
  for (const p of paragraphs) {
    const isHeading = p.headingLevel > 0 && p.headingLevel <= 3;
    if (isHeading) {
      start(p.text);
      continue;
    }
    if (!current) start('');
    current.parts.push(p.text);
  }
  // A short untitled block before the first heading is the book's own title
  // block: fold it into the first section instead of losing it.
  if (sections.length > 1 && sections[0].parts.join(' ').length < 300) {
    const stub = sections.shift();
    if (sections[0]) sections[0].parts.unshift(...stub.parts);
  }
  const built = sections
    .map((s) => ({
      title: s.title,
      text: tidy([s.title, ...s.parts].filter(Boolean).join('\n')),
    }))
    .filter((s) => s.text.length > 0);
  if (built.length >= 2) return built;
  return chunkBlocks(paragraphs.map((p) => p.text), fallbackTitle, 2200);
}

/* -------------------------------- PPTX ---------------------------------- */

function slideText(xml) {
  const lines = [];
  const nodes = xml.match(/<a:t>[\s\S]*?<\/a:t>/g) || [];
  for (const n of nodes) {
    const t = tidy(decodeEntities(n.replace(/<[^>]+>/g, '')));
    if (t) lines.push(t);
  }
  return lines;
}

function notesForSlide(zip, slideNumber) {
  const rels = zip.text(`ppt/slides/_rels/slide${slideNumber}.xml.rels`);
  if (!rels) return '';
  const m = rels.match(/Target="([^"]*notesSlide[^"]*\.xml)"/);
  if (!m) return '';
  let target = m[1];
  if (target.startsWith('/')) target = target.slice(1);
  else target = `ppt/slides/${target}`;
  target = target.replace(/ppt\/slides\/\.\.\//g, 'ppt/');
  const xml = zip.text(target);
  if (!xml) return '';
  return slideText(xml).join('\n');
}

function pptxSections(buf) {
  const zip = readZip(buf);
  const slideNames = zip
    .names()
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/(\d+)\.xml$/)[1]) - Number(b.match(/(\d+)\.xml$/)[1]));
  if (!slideNames.length) throw new Error('PPTX_NO_SLIDES');
  const sections = [];
  for (const name of slideNames) {
    const number = Number(name.match(/(\d+)\.xml$/)[1]);
    const lines = slideText(zip.text(name) || '');
    const notes = notesForSlide(zip, number);
    const title = lines.length ? lines[0].slice(0, 120) : '';
    const body = lines.slice(1).join('\n');
    const text = tidy([title, body, notes ? `ملاحظات: ${notes}` : ''].filter(Boolean).join('\n'));
    sections.push({ title, text: text || `(شريحة ${number})` });
  }
  return sections;
}

/* ------------------------------ Plain text ------------------------------ */

function chunkBlocks(blocks, fallbackTitle, targetChars = 2000) {
  const sections = [];
  let current = { title: '', parts: [] };
  let size = 0;
  const flush = () => {
    const text = tidy(current.parts.join('\n\n'));
    if (!text) return;
    // Only a real heading becomes a title. Anything else is left for the AI
    // index to name from the content itself.
    const title = current.title || '';
    sections.push({ title, text: tidy([title && !text.startsWith(title) ? title : '', text].filter(Boolean).join('\n')) });
    current = { title: '', parts: [] };
    size = 0;
  };
  for (const block of blocks) {
    const b = tidy(block);
    if (!b) continue;
    // A markdown heading starts a section even when the paragraph follows it
    // directly, which is how pasted notes usually arrive.
    const lines = b.split('\n');
    const headMatch = lines[0].match(/^#{1,6}\s+(.*)$/);
    if (headMatch) {
      if (size > 120) flush();
      const title = headMatch[1].trim();
      if (!current.title && !current.parts.length) current.title = title;
      current.parts.push(title);
      size += title.length;
      const rest = tidy(lines.slice(1).join('\n'));
      if (rest) {
        current.parts.push(rest);
        size += rest.length;
      }
      continue;
    }
    if (size + b.length > targetChars && current.parts.length) flush();
    current.parts.push(b);
    size += b.length;
  }
  flush();
  // A trailing scrap is not a section of its own.
  if (sections.length > 1) {
    const last = sections[sections.length - 1];
    if (last.text.length < 140) {
      const prev = sections[sections.length - 2];
      prev.text = tidy(`${prev.text}\n\n${last.text}`);
      sections.pop();
    }
  }
  return sections;
}

function textSections(rawText, fallbackTitle) {
  const text = String(rawText || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[\u200b\u200c\u200d\ufeff]/g, '');
  const blocks = text.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  if (!blocks.length) return [];
  return chunkBlocks(blocks, fallbackTitle, 2000);
}

/* -------------------------------- Entry --------------------------------- */

function toSegments(sections) {
  return sections
    .map((s, i) => ({ n: i + 1, text: tidy(s.text), title: tidy(s.title || '') }))
    .filter((s) => s.text.length > 0);
}

async function extractOffice(filePath, ext, { fallbackTitle } = {}) {
  const fs = require('fs/promises');
  const buf = await fs.readFile(filePath);
  if (ext === 'docx') {
    const zip = readZip(buf);
    const xml = zip.text('word/document.xml');
    if (!xml) throw new Error('DOCX_NO_BODY');
    const sections = groupIntoSections(docxParagraphs(xml), fallbackTitle);
    if (!sections.length) throw new Error('DOCX_EMPTY');
    return { unit: 'section', segments: toSegments(sections) };
  }
  if (ext === 'pptx') {
    const sections = pptxSections(buf);
    return { unit: 'slide', segments: toSegments(sections) };
  }
  throw new Error('UNSUPPORTED_OFFICE');
}

module.exports = { readZip, extractOffice, textSections, toSegments, docxParagraphs, pptxSections };
