'use strict';

// Fetching a web page for the reader.
//
// This endpoint takes a URL from a stranger, so it must never be able to reach
// anything inside the network: loopback, private ranges, link-local and cloud
// metadata are all refused, on the first hop and on every redirect hop. The
// fetch happens here on the server; the browser never talks to the target.

const dns = require('dns').promises;
const net = require('net');

const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 4;
const FETCH_TIMEOUT_MS = 20000;
const UA =
  'Mozilla/5.0 (compatible; HakimAIStudy/1.0; +https://hakim-ai-study.onrender.com) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122 Safari/537.36';

function isPrivateIp(ip) {
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local + cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a === 192 && b === 0) return true;
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  const v = ip.toLowerCase().replace(/^\[|\]$/g, '');
  if (v === '::1' || v === '::' || v === '::0') return true;
  if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7));
  if (v.startsWith('fc') || v.startsWith('fd')) return true; // unique local
  if (v.startsWith('fe80')) return true; // link-local
  if (v.startsWith('ff')) return true; // multicast
  return false;
}

async function assertPublicUrl(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch (e) {
    throw new Error('BAD_URL');
  }
  if (!/^https?:$/.test(u.protocol)) throw new Error('BAD_URL');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (!host) throw new Error('BAD_URL');
  if (/^(localhost|.*\.localhost|.*\.local|.*\.internal|.*\.home|metadata)$/i.test(host)) {
    throw new Error('PRIVATE_HOST');
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('PRIVATE_HOST');
    return u;
  }
  let addrs;
  try {
    addrs = await dns.lookup(host, { all: true });
  } catch (e) {
    throw new Error('DNS_FAILED');
  }
  if (!addrs.length) throw new Error('DNS_FAILED');
  for (const a of addrs) {
    if (isPrivateIp(a.address)) throw new Error('PRIVATE_HOST');
  }
  return u;
}

async function fetchOnce(url, accept) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'user-agent': UA,
        accept,
        'accept-language': 'ar,en;q=0.8',
      },
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function readLimited(res) {
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_BYTES) return buf.subarray(0, MAX_BYTES);
  return buf;
}

function decodeEntities(s) {
  return String(s || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      try {
        return String.fromCodePoint(parseInt(h, 16));
      } catch (e) {
        return '';
      }
    })
    .replace(/&#(\d+);/g, (_, d) => {
      try {
        return String.fromCodePoint(parseInt(d, 10));
      } catch (e) {
        return '';
      }
    })
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&amp;/g, '&');
}

function stripTags(s) {
  return decodeEntities(String(s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function pickMain(html) {
  const article = html.match(/<article\b[\s\S]*?<\/article>/i);
  if (article && stripTags(article[0]).length > 400) return article[0];
  const main = html.match(/<main\b[\s\S]*?<\/main>/i);
  if (main && stripTags(main[0]).length > 400) return main[0];
  const body = html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i);
  return body ? body[1] : html;
}

function pageTitle(html) {
  const og = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const candidate = (og && og[1]) || (h1 && stripTags(h1[1])) || (title && stripTags(title[1])) || '';
  return decodeEntities(String(candidate)).replace(/\s+/g, ' ').trim().slice(0, 200);
}

function htmlToText(html) {
  let s = pickMain(html);
  s = s
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<template\b[\s\S]*?<\/template>/gi, ' ')
    .replace(/<(nav|header|footer|aside|form|figure|iframe)\b[\s\S]*?<\/\1>/gi, ' ');

  // Headings become the section markers the rest of the app already uses.
  s = s.replace(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (m, d, inner) => `\n\n# ${stripTags(inner)}\n\n`);
  s = s.replace(/<h([4-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (m, d, inner) => `\n\n# ${stripTags(inner)}\n\n`);
  s = s.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (m, inner) => `\n- ${stripTags(inner)}`);
  s = s.replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<\/(p|div|section|article|tr|td|ul|ol|blockquote|table)\s*>/gi, '\n\n');
  s = s.replace(/<[^>]+>/g, ' ');
  s = decodeEntities(s);
  s = s
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  // Boilerplate lines: menus, cookie notes, "share", single words.
  const junk =
    /^(cookie|cookies|accept all|accept|reject|subscribe|sign in|log in|login|menu|home|share|share this|advertisement|skip to content|اقبل|رفض|تسجيل الدخول|القائمة|الرئيسية|مشاركة|إعلان)/i;
  const lines = s.split('\n');
  const kept = [];
  for (const line of lines) {
    const t = line.trim();
    if (!t) {
      kept.push('');
      continue;
    }
    if (t.length < 3) continue;
    if (t.startsWith('#') || t.startsWith('-')) {
      kept.push(t);
      continue;
    }
    if (junk.test(t) && t.length < 60) continue;
    if (!/[\p{L}\p{N}]/u.test(t)) continue;
    kept.push(t);
  }
  return kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Fetch a public page. Returns { kind:'html', title, text, finalUrl } or
 * { kind:'pdf', buffer, finalUrl } when the address serves a PDF.
 */
async function fetchPage(rawUrl) {
  let url = String(rawUrl || '').trim();
  if (url && !/^https?:\/\//i.test(url)) url = `https://${url}`;
  let current = await assertPublicUrl(url);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let res;
    try {
      res = await fetchOnce(current.href, 'text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.5');
    } catch (e) {
      throw new Error(e.name === 'AbortError' ? 'TIMEOUT' : 'FETCH_FAILED');
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) throw new Error('FETCH_FAILED');
      current = await assertPublicUrl(new URL(loc, current).href);
      continue;
    }
    if (res.status === 401 || res.status === 403) throw new Error('LOGIN_REQUIRED');
    if (res.status === 404 || res.status === 410) throw new Error('NOT_FOUND');
    if (!res.ok) throw new Error('HTTP_' + res.status);

    const type = (res.headers.get('content-type') || '').toLowerCase();
    const buf = await readLimited(res);
    if (type.includes('application/pdf') || /\.pdf($|\?)/i.test(current.pathname)) {
      return { kind: 'pdf', buffer: buf, finalUrl: current.href };
    }
    if (type.includes('application/json')) {
      // Some article APIs answer JSON: take the longest string field as the body.
      try {
        const obj = JSON.parse(buf.toString('utf8'));
        const text = longestString(obj);
        if (text && text.length > 200) {
          return { kind: 'html', title: '', text: htmlToText(text), finalUrl: current.href };
        }
      } catch (e) {}
      throw new Error('NO_TEXT');
    }
    const html = buf.toString('utf8');
    const text = htmlToText(html);
    if (text.replace(/[^\p{L}\p{N}]/gu, '').length < 200) throw new Error('NO_TEXT');
    return { kind: 'html', title: pageTitle(html), text, finalUrl: current.href };
  }
  throw new Error('TOO_MANY_REDIRECTS');
}

function longestString(obj, depth = 0) {
  if (depth > 6 || obj === null || obj === undefined) return '';
  if (typeof obj === 'string') return obj;
  if (Array.isArray(obj)) {
    return obj.map((v) => longestString(v, depth + 1)).sort((a, b) => b.length - a.length)[0] || '';
  }
  if (typeof obj === 'object') {
    return (
      Object.values(obj)
        .map((v) => longestString(v, depth + 1))
        .sort((a, b) => b.length - a.length)[0] || ''
    );
  }
  return '';
}

module.exports = { fetchPage, htmlToText, assertPublicUrl, isPrivateIp, pageTitle };
