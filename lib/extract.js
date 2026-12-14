'use strict';

// PDF text extraction + OCR fallback.
// Text layer: poppler `pdftotext` (fast, lossless).
// Scanned pages: render one page with `pdftoppm`, then `tesseract` with Arabic + English.

const { execFile } = require('child_process');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { looksEmpty, countLetters } = require('./text');

const CMD_TIMEOUT_MS = 120000;

// Arabic PDFs exported from browsers often carry bidi control marks and
// per-glyph diacritics that land between letters with stray spaces around them.
// Cleaning keeps the words readable for the model and for the reader.
function cleanPdfText(input) {
  let s = String(input || '');
  s = s.replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069\u061C]/g, '');
  // Fold Arabic presentation forms (U+FE70-FEFF) to base letters so the text
  // stays searchable and readable when the PDF stores shaped glyphs.
  try {
    s = s.normalize('NFKC');
  } catch (e) {}

  s = s.replace(/\s*[\u064B-\u0652\u0670\u0640]/g, '');
  s = s.replace(/\s*[\u064B-\u0652]/g, '');
  s = s.replace(/[ \t]{2,}/g, ' ');
  s = s.replace(/\n{3,}/g, '\n\n');
  return s.trim();
}

function run(cmd, args, { timeout = CMD_TIMEOUT_MS, maxBuffer = 64 * 1024 * 1024, env } = {}) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout, maxBuffer, encoding: 'utf8', env: env || process.env }, (err, stdout, stderr) => {
      if (err) {
        err.stdout = stdout;
        err.stderr = stderr;
        return reject(err);
      }
      resolve({ stdout, stderr });
    });
  });
}

async function pdfInfo(file) {
  const { stdout } = await run('pdfinfo', ['-enc', 'UTF-8', file]);
  const info = {};
  for (const line of stdout.split('\n')) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    info[key] = value;
  }
  const pages = parseInt(info.pages, 10) || 0;
  return {
    pages,
    title: info.title || '',
    encrypted: /yes/i.test(info.encrypted || ''),
  };
}

async function textLayer(file, pageCount) {
  const { stdout } = await run('pdftotext', ['-layout', '-enc', 'UTF-8', file, '-']);
  const raw = stdout.split('\f');
  const pages = [];
  for (let i = 0; i < pageCount; i++) {
    pages.push({ n: i + 1, text: cleanPdfText((raw[i] || '').replace(/\r/g, '')), ocr: false });
  }
  return pages;
}

async function ocrPage(file, pageNumber, tmpDir, lang) {
  const prefix = path.join(tmpDir, `p${pageNumber}`);
  await run('pdftoppm', [
    '-r', '150',
    '-gray',
    '-png',
    '-f', String(pageNumber),
    '-l', String(pageNumber),
    file,
    prefix,
  ]);
  const entries = await fs.readdir(tmpDir);
  const image = entries.find((f) => f.startsWith(`p${pageNumber}`) && f.endsWith('.png'));
  if (!image) throw new Error(`تعذر تحويل الصفحة ${pageNumber} إلى صورة`);
  const imagePath = path.join(tmpDir, image);
  // One thread: the free instance has a fraction of a CPU, and tesseract's
  // default thread pool makes single-page OCR slower, not faster.
  const tesseractLang = lang === 'en' ? 'eng' : 'ara+eng';
  const { stdout } = await run('tesseract', [imagePath, 'stdout', '-l', tesseractLang, '--psm', '6'], {
    timeout: 90000,
    env: { ...process.env, OMP_THREAD_LIMIT: '1' },
  });
  await fs.unlink(imagePath).catch(() => {});
  return cleanPdfText(stdout.replace(/\r/g, ''));
}

/**
 * Extract every page's text, falling back to OCR for pages without a text layer.
 * onProgress({stage, progress, message}) is called as work advances.
 */
async function extractBook(file, opts = {}) {
  const {
    maxPages = 400,
    maxOcrPages = 25,
    lang = 'ar',
    onProgress = () => {},
  } = opts;

  const info = await pdfInfo(file);
  if (!info.pages) throw new Error('تعذر قراءة عدد صفحات الملف. تأكد أن الملف PDF سليم.');
  const pageCount = Math.min(info.pages, maxPages);
  const warnings = [];

  onProgress({ stage: 'extract', progress: 8, message: 'قراءة نص الكتاب…' });
  let pages = await textLayer(file, pageCount);

  const emptyPages = pages.filter((p) => looksEmpty(p.text)).map((p) => p.n);
  const ocrDone = [];
  const ocrSkipped = [];

  if (emptyPages.length) {
    const budget = Math.min(maxOcrPages, emptyPages.length);
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'hakim-ocr-'));
    try {
      for (let i = 0; i < emptyPages.length; i++) {
        const pageNumber = emptyPages[i];
        if (i >= budget) {
          ocrSkipped.push(pageNumber);
          continue;
        }
        onProgress({
          stage: 'ocr',
          progress: 10 + Math.round((i / budget) * 55),
          message: `تحويل الصفحات المصورة إلى نص (${i + 1} من ${budget})…`,
        });
        try {
          const text = await ocrPage(file, pageNumber, tmpDir, lang);
          if (countLetters(text) > 15) {
            pages[pageNumber - 1].text = text;
            pages[pageNumber - 1].ocr = true;
            ocrDone.push(pageNumber);
          } else {
            ocrSkipped.push(pageNumber);
          }
        } catch (err) {
          ocrSkipped.push(pageNumber);
        }
      }
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
    if (ocrDone.length) {
      warnings.push({
        type: 'ocr',
        text: `تم تحويل ${ocrDone.length} صفحة مصورة إلى نص باستخدام OCR.`,
        pages: ocrDone.slice(0, 200),
      });
    }
    if (ocrSkipped.length) {
      warnings.push({
        type: 'ocr-skipped',
        text: `تعذر تحويل ${ocrSkipped.length} صفحة إلى نص (صفحات مصورة بلا نص واضح). ستظهر فارغة في الشرح.`,
        pages: ocrSkipped.slice(0, 200),
      });
    }
  }

  if (info.pages > maxPages) {
    warnings.push({
      type: 'page-limit',
      text: `الكتاب ${info.pages} صفحة، وتمت معالجة أول ${maxPages} صفحة فقط.`,
    });
  }

  const textPages = pages.filter((p) => countLetters(p.text) >= 40).length;
  if (!textPages) {
    throw new Error(
      'لم نستطع قراءة أي نص من هذا الملف. تأكد أن الملف PDF وليس صورة فقط، أو ارفع نسخة أوضح.'
    );
  }

  onProgress({ stage: 'extract-done', progress: 68, message: 'تم استخراج النص.' });
  return { pages, pageCount, pdfPages: info.pages, ocrDone, ocrSkipped, warnings, title: info.title };
}

module.exports = { extractBook, pdfInfo, cleanPdfText };
