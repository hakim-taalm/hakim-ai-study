'use strict';

// YouTube captions as a book.
//
// The video's own caption track is the source: no audio download, no
// transcription, nothing that would tie up the free instance. The watch page is
// fetched once, the caption track is chosen (Arabic, then English, then
// auto-generated), and the cues are grouped into segments so the index is
// usable and every citation is a real timestamp.

const { mmss } = require('./units');

const UA =
  'Mozilla/5.0 (compatible; HakimAIStudy/1.0; +https://hakim-ai-study.onrender.com) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122 Safari/537.36';
const FETCH_TIMEOUT_MS = 20000;

function videoId(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  let u;
  try {
    u = new URL(/^https?:/i.test(s) ? s : `https://${s}`);
  } catch (e) {
    return null;
  }
  const host = u.hostname.replace(/^www\./i, '').toLowerCase();
  if (host === 'youtu.be') {
    const id = u.pathname.replace(/^\//, '').split('/')[0];
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }
  if (/(^|\.)youtube\.com$/.test(host) || /(^|\.)youtube-nocookie\.com$/.test(host)) {
    const v = u.searchParams.get('v');
    if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
    const m = u.pathname.match(/\/(shorts|embed|live|v)\/([A-Za-z0-9_-]{11})/);
    if (m) return m[2];
  }
  return null;
}

function extractJson(html, key) {
  const marker = `"${key}":`;
  const i = html.indexOf(marker);
  if (i === -1) return null;
  let start = i + marker.length;
  while (start < html.length && /\s/.test(html[start])) start++;
  const open = html[start];
  const close = open === '{' ? '}' : open === '[' ? ']' : null;
  if (!close) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let j = start; j < html.length; j++) {
    const ch = html[j];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      continue;
    }
    if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(start, j + 1));
        } catch (e) {
          return null;
        }
      }
    }
  }
  return null;
}

async function get(url, accept) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: { 'user-agent': UA, 'accept-language': 'ar,en;q=0.8', accept: accept || 'text/html,*/*' },
    });
  } finally {
    clearTimeout(timer);
  }
}

function pickTrack(tracks) {
  if (!tracks || !tracks.length) return null;
  const langOf = (t) => String(t.languageCode || '').toLowerCase();
  const manual = tracks.filter((t) => t.kind !== 'asr');
  const auto = tracks.filter((t) => t.kind === 'asr');
  const find = (list, prefix) => list.find((t) => langOf(t).startsWith(prefix));
  return (
    find(manual, 'ar') ||
    find(auto, 'ar') ||
    find(manual, 'en') ||
    find(auto, 'en') ||
    manual[0] ||
    auto[0] ||
    null
  );
}

function parseJson3(payload) {
  const events = (payload && payload.events) || [];
  const cues = [];
  for (const ev of events) {
    if (!ev || !ev.segs) continue;
    const text = ev.segs
      .map((s) => s.utf8 || '')
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;
    cues.push({ t: Number(ev.tStartMs) || 0, text });
  }
  return cues;
}

function cuesToSegments(cues, { maxChars = 1400, maxSeconds = 150 } = {}) {
  const segments = [];
  let cur = null;
  const flush = () => {
    if (!cur || !cur.parts.length) return;
    const label = mmss(cur.start / 1000);
    segments.push({
      n: segments.length + 1,
      label,
      ts: Math.round(cur.start / 1000),
      title: '',
      text: cur.parts.join('\n'),
    });
    cur = null;
  };
  for (const cue of cues) {
    if (!cur) cur = { start: cue.t, parts: [], chars: 0 };
    const overChars = cur.chars + cue.text.length > maxChars;
    const overTime = (cue.t - cur.start) / 1000 > maxSeconds;
    if ((overChars || overTime) && cur.parts.length) {
      flush();
      cur = { start: cue.t, parts: [], chars: 0 };
    }
    cur.parts.push(`[${mmss(cue.t / 1000)}] ${cue.text}`);
    cur.chars += cue.text.length;
  }
  flush();
  return segments;
}

/**
 * Read a video's captions. Returns { title, author, seconds, lang, auto, segments }.
 * Throws Error with .code in: BAD_URL, NOT_FOUND, PRIVATE, NO_CAPTIONS, CAPTIONS_FAILED, NETWORK.
 */
async function readVideo(rawUrl) {
  const id = videoId(rawUrl);
  if (!id) {
    const err = new Error('BAD_URL');
    err.code = 'BAD_URL';
    throw err;
  }
  // The watch page is the public endpoint for captions. If one host refuses
  // this server address, try the mobile host before giving up.
  const pageUrls = [
    `https://www.youtube.com/watch?v=${id}&hl=ar&has_verified=1&bpctr=9999999999`,
    `https://m.youtube.com/watch?v=${id}&hl=ar`,
    `https://www.youtube.com/watch?v=${id}&hl=en`,
  ];
  let html = '';
  let blocked = false;
  let notFound = false;
  for (const pageUrl of pageUrls) {
    try {
      const res = await get(pageUrl, 'text/html');
      if (res.status === 404) {
        notFound = true;
        continue;
      }
      if (res.status === 403 || res.status === 429 || res.status === 401) {
        blocked = true;
        continue;
      }
      if (!res.ok) continue;
      const body = await res.text();
      if (body && body.includes('ytInitialPlayerResponse')) {
        html = body;
        break;
      }
    } catch (e) {
      /* try the next host */
    }
  }
  if (!html) {
    // YouTube refused this server address: use a public Invidious instance,
    // which fetches the captions from its own IP.
    try {
      return await viaInvidious(id);
    } catch (e) {
      const err = new Error(notFound ? 'NOT_FOUND' : blocked ? 'BLOCKED' : 'NETWORK');
      err.code = notFound ? 'NOT_FOUND' : blocked ? 'BLOCKED' : 'NETWORK';
      err.tried = e.tried;
      throw err;
    }
  }

  const player = extractJson(html, 'ytInitialPlayerResponse') || {};
  const details = player.videoDetails || {};
  const status = (player.playabilityStatus && player.playabilityStatus.status) || '';
  if (/PRIVATE|AGE/.test(status)) {
    const e = new Error('PRIVATE');
    e.code = 'PRIVATE';
    throw e;
  }
  // YouTube answers datacenter IPs with "sign in to confirm you're not a bot".
  // That is a refusal, not a video without captions, and the message must say so.
  if (/LOGIN_REQUIRED|ERROR/.test(status)) {
    const e = new Error('BLOCKED');
    e.code = 'BLOCKED';
    throw e;
  }
  const title = String(details.title || '').slice(0, 200);
  const author = String(details.author || '').slice(0, 120);
  const seconds = Number(details.lengthSeconds) || 0;

  let tracks =
    (player.captions &&
      player.captions.playerCaptionsTracklistRenderer &&
      player.captions.playerCaptionsTracklistRenderer.captionTracks) ||
    null;
  if (!tracks) {
    const captions = extractJson(html, 'captionTracks');
    if (captions) tracks = captions;
  }

  const track = pickTrack(tracks);
  if (!track || !track.baseUrl) {
    const e = new Error('NO_CAPTIONS');
    e.code = 'NO_CAPTIONS';
    e.videoTitle = title;
    e.seconds = seconds;
    throw e;
  }

  let cues = [];
  try {
    const url = track.baseUrl.includes('fmt=') ? track.baseUrl : `${track.baseUrl}&fmt=json3`;
    const res = await get(url, 'application/json');
    if (!res.ok) throw new Error('bad status');
    const body = await res.text();
    try {
      cues = parseJson3(JSON.parse(body));
    } catch (e) {
      // Older timedtext XML: <text start="12.3" dur="2">…</text>
      const xml = body;
      const re = /<text[^>]*start="([\d.]+)"[^>]*>([\s\S]*?)<\/text>/g;
      let m;
      while ((m = re.exec(xml))) {
        const text = m[2]
          .replace(/<[^>]+>/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&#39;/g, "'")
          .replace(/&quot;/g, '"')
          .replace(/\s+/g, ' ')
          .trim();
        if (text) cues.push({ t: Math.round(Number(m[1]) * 1000), text });
      }
    }
  } catch (e) {
    const err = new Error('CAPTIONS_FAILED');
    err.code = 'CAPTIONS_FAILED';
    throw err;
  }

  if (!cues.length) {
    const e = new Error('NO_CAPTIONS');
    e.code = 'NO_CAPTIONS';
    e.videoTitle = title;
    e.seconds = seconds;
    throw e;
  }

  return {
    id,
    title,
    author,
    seconds,
    lang: String(track.languageCode || ''),
    auto: track.kind === 'asr',
    segments: cuesToSegments(cues),
  };
}

module.exports = { readVideo, videoId, cuesToSegments, probeVideo, viaInvidious, parseVtt };

// Diagnostic: which caption routes this host can actually reach, for one video.
// Each route is tried once, no retries, and the answer is the raw status plus a
// short reason, so a blocked host is reported as blocked instead of guessed at.
async function probeVideo(rawUrl) {
  const id = videoId(rawUrl);
  const out = { videoId: id, routes: [] };
  if (!id) {
    out.error = 'BAD_URL';
    return out;
  }
  const push = (route, status, detail) => out.routes.push({ route, status, detail: String(detail || '').slice(0, 160) });

  const page = async (route, url) => {
    try {
      const res = await get(url, 'text/html');
      const body = res.ok ? await res.text() : '';
      const player = body ? extractJson(body, 'ytInitialPlayerResponse') : null;
      const st = player && player.playabilityStatus ? player.playabilityStatus.status : '';
      const tracks =
        player && player.captions && player.captions.playerCaptionsTracklistRenderer
          ? (player.captions.playerCaptionsTracklistRenderer.captionTracks || []).length
          : 0;
      push(route, res.status, `player=${player ? 'yes' : 'no'} status=${st || '-'} tracks=${tracks}`);
      return { tracks, body };
    } catch (e) {
      push(route, 'ERR', e.name === 'AbortError' ? 'timeout' : e.message);
      return {};
    }
  };

  await page('watch-www', `https://www.youtube.com/watch?v=${id}&hl=ar`);
  await page('watch-mobile', `https://m.youtube.com/watch?v=${id}&hl=ar`);

  const inner = async (route, client, ua) => {
    try {
      const res = await fetch('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'user-agent': ua, 'accept-language': 'ar,en;q=0.8' },
        body: JSON.stringify({ context: { client }, videoId: id, contentCheckOk: true, racyCheckOk: true }),
        signal: AbortSignal.timeout(15000),
      });
      const body = await res.text();
      let j = {};
      try {
        j = JSON.parse(body);
      } catch (e) {}
      const st = j.playabilityStatus ? j.playabilityStatus.status : '';
      const tracks =
        j.captions && j.captions.playerCaptionsTracklistRenderer
          ? (j.captions.playerCaptionsTracklistRenderer.captionTracks || []).length
          : 0;
      push(route, res.status, `status=${st || '-'} tracks=${tracks} reason=${(j.playabilityStatus && j.playabilityStatus.reason) || '-'}`);
    } catch (e) {
      push(route, 'ERR', e.name === 'TimeoutError' ? 'timeout' : e.message);
    }
  };
  await inner('innertube-android', { clientName: 'ANDROID', clientVersion: '19.09.37', androidSdkVersion: 30, hl: 'ar' }, 'com.google.android.youtube/19.09.37 (Linux; U; Android 11) gzip');
  await inner('innertube-tv', { clientName: 'TVHTML5_SIMPLY_EMBEDDED_PLAYER', clientVersion: '2.0', hl: 'ar' }, UA);
  await inner('innertube-web', { clientName: 'WEB', clientVersion: '2.20240101.00.00', hl: 'ar' }, UA);

  try {
    const res = await get(`https://www.youtube.com/api/timedtext?v=${id}&lang=ar`, 'text/plain');
    const body = await res.text();
    push('timedtext-direct', res.status, `bytes=${body.length}`);
  } catch (e) {
    push('timedtext-direct', 'ERR', e.message);
  }
  return out;
}

// ---- Invidious fallback -------------------------------------------------
// YouTube refuses this host's IP on its own endpoints (429/403). Invidious is a
// free, public front-end that fetches captions from its own address, so it
// works where the direct route is blocked. No key, no account, no payment.

const INVIDIOUS_INSTANCES = [
  'yt.chocolatemoo53.com',
  'yewtu.be',
  'invidious.nerdvpn.de',
  'inv.nadeko.net',
];

function parseVtt(body) {
  const cues = [];
  const lines = String(body || '').replace(/\r/g, '').split('\n');
  let i = 0;
  const toMs = (ts) => {
    const m = ts.match(/(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/);
    if (!m) return null;
    return ((Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000) + Number(m[4].padEnd(3, '0'));
  };
  while (i < lines.length) {
    const line = lines[i];
    const m = line && line.match(/(\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3})\s*-->/);
    if (m) {
      const start = toMs(line);
      const text = [];
      i += 1;
      while (i < lines.length && lines[i].trim() && !/-->/.test(lines[i])) {
        const t = lines[i].replace(/<[^>]+>/g, '').trim();
        if (t) text.push(t);
        i += 1;
      }
      const joined = text.join(' ').replace(/\s+/g, ' ').trim();
      if (start !== null && joined) cues.push({ t: start, text: joined });
      continue;
    }
    i += 1;
  }
  return cues;
}

function pickInvidiousTrack(list) {
  const by = (fn) => list.find(fn);
  return (
    by((c) => String(c.languageCode || '').toLowerCase().startsWith('ar')) ||
    by((c) => String(c.languageCode || '').toLowerCase().startsWith('en')) ||
    list[0] ||
    null
  );
}

const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));

async function viaInvidious(id) {
  const tried = [];
  // Public instances rate-limit bursts: a short pause between attempts is what
  // turns a 429 into a transcript.
  const order = [...INVIDIOUS_INSTANCES, ...INVIDIOUS_INSTANCES.slice(0, 2)];
  for (let i = 0; i < order.length; i++) {
    const host = order[i];
    if (i > 0) await sleepMs(1500);
    if (i === order.length - 1) await sleepMs(4000);
    try {
      const base = `https://${host}`;
      const res = await fetch(`${base}/api/v1/captions/${id}`, {
        headers: { accept: 'application/json', 'user-agent': UA },
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) {
        tried.push(`${host}:${res.status}`);
        continue;
      }
      const data = await res.json();
      const list = Array.isArray(data && data.captions) ? data.captions : [];
      const track = pickInvidiousTrack(list);
      if (!track || !track.url) {
        tried.push(`${host}:no-tracks`);
        continue;
      }
      const capRes = await fetch(track.url.startsWith('http') ? track.url : `${base}${track.url}`, {
        headers: { 'user-agent': UA },
        signal: AbortSignal.timeout(15000),
      });
      if (!capRes.ok) {
        tried.push(`${host}:cap-${capRes.status}`);
        continue;
      }
      const cues = parseVtt(await capRes.text());
      if (!cues.length) {
        tried.push(`${host}:empty`);
        continue;
      }
      let title = '';
      let author = '';
      let seconds = 0;
      try {
        const info = await fetch(`${base}/api/v1/videos/${id}?fields=title,author,lengthSeconds`, {
          headers: { accept: 'application/json', 'user-agent': UA },
          signal: AbortSignal.timeout(10000),
        });
        if (info.ok) {
          const j = await info.json();
          title = String(j.title || '').slice(0, 200);
          author = String(j.author || '').slice(0, 120);
          seconds = Number(j.lengthSeconds) || 0;
        }
      } catch (e) {}
      // The info call can time out on a busy instance; it is worth one retry
      // because the video title is what the book is called.
      for (let attempt = 0; attempt < 2 && !title; attempt++) {
        try {
          const info = await fetch(`${base}/api/v1/videos/${id}`, {
            headers: { accept: 'application/json', 'user-agent': UA },
            signal: AbortSignal.timeout(15000),
          });
          if (info.ok) {
            const j = await info.json();
            title = String(j.title || '').slice(0, 200);
            author = String(j.author || '').slice(0, 120);
            seconds = Number(j.lengthSeconds) || 0;
          }
        } catch (e) {
          await sleepMs(800);
        }
      }
      return {
        id,
        title,
        author,
        seconds,
        lang: String(track.languageCode || ''),
        auto: true,
        via: host,
        tried,
        segments: cuesToSegments(cues),
      };
    } catch (e) {
      tried.push(`${host}:${e.name === 'TimeoutError' ? 'timeout' : 'err'}`);
    }
  }
  const err = new Error('BLOCKED');
  err.code = 'BLOCKED';
  err.tried = tried;
  throw err;
}
