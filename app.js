/* Room9rock Stamp Cam — 방구석 타임스탬프 카메라 */
(function () {
  'use strict';

  // ──────────────────────────── constants ────────────────────────────
  const K_SET = 'r9sc.settings';
  const K_CHAR = 'r9sc.character';

  const POSITIONS = ['tl', 'tr', 'bl', 'br', 'bc', 'cc'];
  const SIZES = ['sm', 'md', 'lg'];
  const COLORS = ['white', 'cream', 'orange', 'black'];
  const MINIS = ['star', 'moon', 'paw', 'heart', 'clover', 'none'];
  const VARIANTS = ['modern', 'film'];
  const RATIOS = {
    '3:4': { rw: 3, rh: 4, w: 1440, h: 1920 },
    '1:1': { rw: 1, rh: 1, w: 1440, h: 1440 },
    '9:16': { rw: 9, rh: 16, w: 1080, h: 1920 }
  };
  const PERSIST_KEYS = ['style', 'variant', 'position', 'size', 'color', 'colorTouched', 'shadow', 'badge', 'seconds', 'ratio', 'mini'];

  const POSITION_LABEL = { tl: '좌상', tr: '우상', bl: '좌하', br: '우하', bc: '중앙하', cc: '정가운데' };
  const SIZE_LABEL = { sm: '작게', md: '중간', lg: '크게' };
  const COLOR_LABEL = { white: '화이트', cream: '크림', orange: '필름 오렌지', black: '블랙' };

  const WEEK_EN = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const WEEK_KO = ['일', '월', '화', '수', '목', '금', '토'];

  const PALETTE = {
    white: { fg: '#ffffff', sub: 'rgba(255,255,255,0.86)', badge: 'rgba(16,18,14,0.46)', face: 'rgba(32,34,28,0.84)' },
    cream: { fg: '#ffefd2', sub: 'rgba(255,239,210,0.85)', badge: 'rgba(44,34,20,0.48)', face: 'rgba(58,42,22,0.86)' },
    orange: { fg: '#ff9b42', sub: 'rgba(255,205,142,0.92)', badge: 'rgba(22,16,8,0.54)', face: 'rgba(54,28,6,0.88)' },
    black: { fg: '#1b1c18', sub: 'rgba(27,28,24,0.72)', badge: 'rgba(252,246,232,0.88)', face: 'rgba(252,246,232,0.95)' }
  };

  // ──────────────────────────── state ────────────────────────────
  const state = {
    mode: 'camera',
    camera: 'idle',
    hasPhoto: false,
    style: 'basic',
    variant: 'modern',
    position: 'bl',
    size: 'md',
    color: 'white',
    colorTouched: false,
    shadow: true,
    badge: true,
    seconds: false,
    ratio: '3:4',
    mini: 'star',
    facing: 'environment',
    mirror: true,
    customOn: false,
    customDate: '',
    customTime: '',
    character: null // { name, dataUrl, img }
  };

  let photoImg = null;
  let photoUrl = '';
  let streamRef = null;
  let camToken = 0;
  let busy = false;
  let result = null;
  let toastTimer = 0;
  let lastTickKey = '';
  let rafId = 0;

  // ──────────────────────────── DOM ────────────────────────────
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  const appEl = $('#app');
  const video = $('#video');
  const photo = $('#photo');
  const overlay = $('#overlay');
  const stage = $('#stage');
  const liveBadge = $('#liveBadge');
  const camLoading = $('#camLoading');
  const camError = $('#camError');
  const camErrorTitle = $('#camErrorTitle');
  const camErrorDesc = $('#camErrorDesc');
  const retryCamBtn = $('#retryCamBtn');
  const fallbackPhotoBtn = $('#fallbackPhotoBtn');
  const uploadEmpty = $('#uploadEmpty');
  const pickBigBtn = $('#pickBigBtn');
  const photoInput = $('#photoInput');

  const modeTabs = $('#modeTabs');
  const styleSwitch = $('#styleSwitch');
  const basicVariants = $('#basicVariants');
  const cozyMinis = $('#cozyMinis');

  const pickBtn = $('#pickBtn');
  const shutterBtn = $('#shutterBtn');
  const flipBtn = $('#flipBtn');
  const optionsOpenBtn = $('#optionsOpenBtn');
  const optionsSummary = $('#optionsSummary');

  const panel = $('#optionsPanel');
  const panelBackdrop = $('#panelBackdrop');
  const panelCloseBtn = $('#panelCloseBtn');

  const positionGroup = $('#positionGroup');
  const sizeGroup = $('#sizeGroup');
  const colorGroup = $('#colorGroup');
  const ratioGroup = $('#ratioGroup');
  const facingGroup = $('#facingGroup');

  const shadowToggle = $('#shadowToggle');
  const badgeToggle = $('#badgeToggle');
  const secondsToggle = $('#secondsToggle');
  const customDateToggle = $('#customDateToggle');
  const dateInput = $('#dateInput');
  const timeInput = $('#timeInput');
  const nowBtn = $('#nowBtn');
  const mirrorToggle = $('#mirrorToggle');

  const charInput = $('#charInput');
  const charPickBtn = $('#charPickBtn');
  const charRemoveBtn = $('#charRemoveBtn');
  const charPreview = $('#charPreview');
  const charEmpty = $('#charEmpty');
  const charName = $('#charName');

  const resultOverlay = $('#resultOverlay');
  const resultImg = $('#resultImg');
  const resultMeta = $('#resultMeta');
  const resultHint = $('#resultHint');
  const resultCloseBtn = $('#resultCloseBtn');
  const shareBtn = $('#shareBtn');
  const savePngBtn = $('#savePngBtn');
  const saveJpgBtn = $('#saveJpgBtn');

  const helpBtn = $('#helpBtn');
  const helpOverlay = $('#helpOverlay');
  const helpCloseBtn = $('#helpCloseBtn');
  const toastEl = $('#toast');

  // ──────────────────────────── utils ────────────────────────────
  const pad2 = (n) => String(n).padStart(2, '0');

  function isoDate(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function hhmm(d) {
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function toast(msg, ms) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms || 2600);
  }

  function getStampDate() {
    if (state.customOn) {
      const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(state.customDate || '');
      const tm = /^(\d{2}):(\d{2})/.exec(state.customTime || '');
      if (dm && tm) {
        const dt = new Date(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), Number(tm[1]), Number(tm[2]), 0, 0);
        if (!isNaN(dt.getTime())) return dt;
      }
    }
    return new Date();
  }

  function dateParts(dt, showSec) {
    return {
      y: String(dt.getFullYear()),
      yy: pad2(dt.getFullYear() % 100),
      mo: pad2(dt.getMonth() + 1),
      da: pad2(dt.getDate()),
      hh: pad2(dt.getHours()),
      mi: pad2(dt.getMinutes()),
      ss: pad2(dt.getSeconds()),
      wdEn: WEEK_EN[dt.getDay()],
      wdKo: WEEK_KO[dt.getDay()],
      showSec: !!showSec
    };
  }

  // ──────────────────────────── settings persistence ────────────────────────────
  function loadSettings() {
    let raw = null;
    try {
      raw = JSON.parse(localStorage.getItem(K_SET) || 'null');
    } catch (e) {
      raw = null;
    }
    if (!raw || typeof raw !== 'object') return;
    if (raw.style === 'basic' || raw.style === 'cozy') state.style = raw.style;
    if (VARIANTS.indexOf(raw.variant) >= 0) state.variant = raw.variant;
    if (POSITIONS.indexOf(raw.position) >= 0) state.position = raw.position;
    if (SIZES.indexOf(raw.size) >= 0) state.size = raw.size;
    if (COLORS.indexOf(raw.color) >= 0) state.color = raw.color;
    if (typeof raw.colorTouched === 'boolean') state.colorTouched = raw.colorTouched;
    if (typeof raw.shadow === 'boolean') state.shadow = raw.shadow;
    if (typeof raw.badge === 'boolean') state.badge = raw.badge;
    if (typeof raw.seconds === 'boolean') state.seconds = raw.seconds;
    if (raw.ratio === '3:4' || raw.ratio === '1:1' || raw.ratio === '9:16') state.ratio = raw.ratio;
    if (MINIS.indexOf(raw.mini) >= 0) state.mini = raw.mini;
  }

  function saveSettings() {
    const out = {};
    for (const k of PERSIST_KEYS) out[k] = state[k];
    try {
      localStorage.setItem(K_SET, JSON.stringify(out));
    } catch (e) {
      // storage full / private mode — settings stay in memory
    }
  }

  function loadStoredCharacter() {
    let raw = null;
    try {
      raw = JSON.parse(localStorage.getItem(K_CHAR) || 'null');
    } catch (e) {
      raw = null;
    }
    if (!raw || typeof raw.dataUrl !== 'string') return;
    if (raw.dataUrl.indexOf('data:image/') !== 0 || raw.dataUrl.length > 900000) return;
    const img = new Image();
    img.onload = () => {
      state.character = {
        name: typeof raw.name === 'string' && raw.name ? raw.name.slice(0, 48) : 'sticker.png',
        dataUrl: raw.dataUrl,
        img: img
      };
      syncCharUI();
      redraw();
    };
    img.src = raw.dataUrl; // on error → stays ignored, no write
  }

  function persistCharacter() {
    if (!state.character) {
      try { localStorage.removeItem(K_CHAR); } catch (e) { /* ignore */ }
      return;
    }
    try {
      localStorage.setItem(K_CHAR, JSON.stringify({ name: state.character.name, dataUrl: state.character.dataUrl }));
    } catch (e) {
      toast('스티커를 저장하지 못했어요 — 저장 공간이 부족해요');
    }
  }

  // ──────────────────────────── stamp drawing ────────────────────────────
  function clearShadow(ctx) {
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  }

  function applyContentShadow(ctx, s, S) {
    if (!s.shadow || s.badge) {
      clearShadow(ctx);
      return;
    }
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = S * 0.014;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = S * 0.005;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.arcTo(x + w, y, x + w, y + rr, rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
    ctx.lineTo(x + rr, y + h);
    ctx.arcTo(x, y + h, x, y + h - rr, rr);
    ctx.lineTo(x, y + rr);
    ctx.arcTo(x, y, x + rr, y, rr);
    ctx.closePath();
  }

  function circleIntersections(c1, r1, c2, r2) {
    const dx = c2.x - c1.x;
    const dy = c2.y - c1.y;
    const d = Math.hypot(dx, dy) || 1e-6;
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
    const mx = c1.x + (a * dx) / d;
    const my = c1.y + (a * dy) / d;
    return [
      { x: mx + (h * dy) / d, y: my - (h * dx) / d },
      { x: mx - (h * dy) / d, y: my + (h * dx) / d }
    ];
  }

  function faceEyesAndSmile(ctx, cx, cy, r, pal) {
    ctx.fillStyle = pal.face;
    ctx.beginPath();
    ctx.arc(cx - r * 0.19, cy + r * 0.02, r * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + r * 0.19, cy + r * 0.02, r * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.face;
    ctx.lineWidth = r * 0.06;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.14, r * 0.13, 0.16 * Math.PI, 0.84 * Math.PI);
    ctx.stroke();
  }

  function drawMiniStamp(ctx, kind, cx, cy, r, pal, shadowOn, S) {
    ctx.save();
    if (shadowOn) {
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = S * 0.012;
      ctx.shadowOffsetY = S * 0.004;
    }
    ctx.fillStyle = pal.fg;
    ctx.strokeStyle = pal.fg;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (kind === 'star') {
      ctx.lineWidth = r * 0.22;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        const rad = i % 2 === 0 ? r : r * 0.52;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      clearShadow(ctx);
      faceEyesAndSmile(ctx, cx, cy + r * 0.02, r, pal);
    } else if (kind === 'moon') {
      const c1 = { x: cx, y: cy };
      const c2 = { x: cx + r * 0.42, y: cy - r * 0.12 };
      const R1 = r;
      const R2 = r * 0.86;
      const pts = circleIntersections(c1, R1, c2, R2);
      const p1 = pts[0].y < pts[1].y ? pts[0] : pts[1];
      const p2 = pts[0].y < pts[1].y ? pts[1] : pts[0];
      const a1 = Math.atan2(p1.y - c1.y, p1.x - c1.x);
      const a2 = Math.atan2(p2.y - c1.y, p2.x - c1.x);
      const b2 = Math.atan2(p2.y - c2.y, p2.x - c2.x);
      const b1 = Math.atan2(p1.y - c2.y, p1.x - c2.x);
      ctx.beginPath();
      ctx.arc(c1.x, c1.y, R1, a1, a2, true);
      ctx.arc(c2.x, c2.y, R2, b2, b1 + Math.PI * 2, false);
      ctx.closePath();
      ctx.fill();
      clearShadow(ctx);
      // sleepy eye + tiny smile on the fat side of the crescent
      ctx.strokeStyle = pal.face;
      ctx.lineWidth = r * 0.07;
      ctx.beginPath();
      ctx.arc(cx - r * 0.34, cy - r * 0.02, r * 0.13, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = pal.face;
      ctx.beginPath();
      ctx.arc(cx - r * 0.30, cy + r * 0.30, r * 0.055, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'paw') {
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.24, r * 0.44, r * 0.37, 0, 0, Math.PI * 2);
      ctx.fill();
      const toes = [
        [-0.54, -0.10, 0.20, 0.26, -0.5],
        [-0.20, -0.46, 0.21, 0.27, -0.15],
        [0.20, -0.46, 0.21, 0.27, 0.15],
        [0.54, -0.10, 0.20, 0.26, 0.5]
      ];
      for (const t of toes) {
        ctx.beginPath();
        ctx.ellipse(cx + t[0] * r, cy + t[1] * r, t[2] * r, t[3] * r, t[4], 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'heart') {
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.72);
      ctx.bezierCurveTo(cx - r * 1.22, cy + r * 0.06, cx - r * 0.88, cy - r * 0.86, cx, cy - r * 0.26);
      ctx.bezierCurveTo(cx + r * 0.88, cy - r * 0.86, cx + r * 1.22, cy + r * 0.06, cx, cy + r * 0.72);
      ctx.closePath();
      ctx.fill();
      clearShadow(ctx);
      faceEyesAndSmile(ctx, cx, cy + r * 0.02, r * 0.9, pal);
    } else if (kind === 'clover') {
      // stem
      ctx.lineWidth = r * 0.13;
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 0.2);
      ctx.quadraticCurveTo(cx + r * 0.10, cy + r * 0.62, cx + r * 0.34, cy + r * 0.86);
      ctx.stroke();
      const leafR = r * 0.40;
      const off = r * 0.33;
      const cyL = cy - r * 0.06;
      const leaves = [
        [cx - off, cyL - off * 0.85],
        [cx + off, cyL - off * 0.85],
        [cx - off, cyL + off * 0.85],
        [cx + off, cyL + off * 0.85]
      ];
      for (const l of leaves) {
        ctx.beginPath();
        ctx.arc(l[0], l[1], leafR, 0, Math.PI * 2);
        ctx.fill();
      }
      clearShadow(ctx);
      ctx.fillStyle = pal.face;
      ctx.beginPath();
      ctx.arc(cx - r * 0.10, cyL, r * 0.055, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + r * 0.10, cyL, r * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ── layout: modern clean (basic) ──
  function layoutModern(ctx, S, k, d, pal) {
    const sans = 'ui-sans-serif, -apple-system, BlinkMacSystemFont, "Helvetica Neue", "Apple SD Gothic Neo", Arial, sans-serif';
    const datePx = S * 0.044 * k;
    const timePx = S * 0.098 * k;
    const secPx = timePx * 0.46;
    const wdPx = datePx * 0.72;
    const dateFont = '600 ' + datePx + 'px ' + sans;
    const wdFont = '600 ' + wdPx + 'px ' + sans;
    const timeFont = '800 ' + timePx + 'px ' + sans;
    const secFont = '700 ' + secPx + 'px ' + sans;

    const dateStr = d.y + '.' + d.mo + '.' + d.da;
    const wdStr = d.wdEn;
    const wdGap = datePx * 0.42;
    ctx.font = dateFont;
    const wDate = ctx.measureText(dateStr).width;
    ctx.font = wdFont;
    const wWd = ctx.measureText(wdStr).width;
    const dateLineW = wDate + wdGap + wWd;

    const timeStr = d.hh + ':' + d.mi;
    const secStr = ':' + d.ss;
    ctx.font = timeFont;
    const wTime = ctx.measureText(timeStr).width;
    ctx.font = secFont;
    const wSec = ctx.measureText(secStr).width;
    const timeLineW = wTime + (d.showSec ? wSec : 0);

    const w = Math.max(dateLineW, timeLineW);
    const dateAsc = datePx * 0.80;
    const dateLineH = datePx * 1.02;
    const gap1 = datePx * 0.34;
    const timeAsc = timePx * 0.76;
    const timeLineH = timePx * 1.0;
    const h = dateLineH + gap1 + timeLineH;

    return {
      w: w,
      h: h,
      draw: function (c, x, y, align) {
        c.textBaseline = 'alphabetic';
        // date line
        const dx = align === 'left' ? x : align === 'right' ? x + w - dateLineW : x + (w - dateLineW) / 2;
        c.textAlign = 'left';
        c.font = dateFont;
        c.fillStyle = pal.fg;
        c.fillText(dateStr, dx, y + dateAsc);
        c.font = wdFont;
        c.fillStyle = pal.sub;
        c.fillText(wdStr, dx + wDate + wdGap, y + dateAsc);
        // time line
        const tx = align === 'left' ? x : align === 'right' ? x + w - timeLineW : x + (w - timeLineW) / 2;
        const ty = y + dateLineH + gap1 + timeAsc;
        c.font = timeFont;
        c.fillStyle = pal.fg;
        c.fillText(timeStr, tx, ty);
        if (d.showSec) {
          c.font = secFont;
          c.fillStyle = pal.sub;
          c.fillText(secStr, tx + wTime, ty);
        }
        c.textAlign = 'left';
      }
    };
  }

  // ── layout: retro film (basic) ──
  function layoutFilm(ctx, S, k, d, pal) {
    const mono = '"Courier New", "Liberation Mono", Menlo, Consolas, monospace';
    const px = S * 0.060 * k;
    const font = '700 ' + px + 'px ' + mono;
    const str = d.showSec
      ? "'" + d.yy + ' ' + d.mo + ' ' + d.da + '  ' + d.hh + ':' + d.mi + ':' + d.ss
      : "'" + d.yy + ' ' + d.mo + ' ' + d.da + '  ' + d.hh + ':' + d.mi;
    ctx.font = font;
    const w = ctx.measureText(str).width;
    const h = px * 0.96;
    return {
      w: w,
      h: h,
      draw: function (c, x, y, align) {
        c.textBaseline = 'alphabetic';
        c.font = font;
        c.fillStyle = pal.fg;
        c.textAlign = align === 'left' ? 'left' : align === 'right' ? 'right' : 'center';
        const tx = align === 'left' ? x : align === 'right' ? x + w : x + w / 2;
        c.fillText(str, tx, y + px * 0.76);
        c.textAlign = 'left';
      }
    };
  }

  // ── layout: cozy handwriting + mini vector stamp ──
  function layoutCozy(ctx, S, k, d, s, pal) {
    const gaegu = 'Gaegu, "Apple SD Gothic Neo", "AppleGothic", "Noto Sans KR", "Malgun Gothic", cursive';
    const datePx = S * 0.050 * k;
    const timePx = S * 0.108 * k;
    const secPx = timePx * 0.46;
    const dateFont = '700 ' + datePx + 'px ' + gaegu;
    const timeFont = '700 ' + timePx + 'px ' + gaegu;
    const secFont = '700 ' + secPx + 'px ' + gaegu;

    const hasMini = s.mini !== 'none';
    const miniSize = datePx * 1.34;
    const miniGap = hasMini ? datePx * 0.32 : 0;

    const dateStr = d.y + '.' + d.mo + '.' + d.da + ' ' + d.wdKo;
    ctx.font = dateFont;
    const wDate = ctx.measureText(dateStr).width;
    const dateLineW = (hasMini ? miniSize + miniGap : 0) + wDate;

    const timeStr = d.hh + ':' + d.mi;
    const secStr = ':' + d.ss;
    ctx.font = timeFont;
    const wTime = ctx.measureText(timeStr).width;
    ctx.font = secFont;
    const wSec = ctx.measureText(secStr).width;
    const timeLineW = wTime + (d.showSec ? wSec : 0);

    const w = Math.max(dateLineW, timeLineW);
    const dateLineH = datePx * 1.22;
    const gap1 = datePx * 0.08;
    const timeLineH = timePx * 0.96;
    const h = dateLineH + gap1 + timeLineH;
    const shadowOn = s.shadow && !s.badge;

    return {
      w: w,
      h: h,
      draw: function (c, x, y, align) {
        c.textBaseline = 'alphabetic';
        const row1X = align === 'left' ? x : align === 'right' ? x + w - dateLineW : x + (w - dateLineW) / 2;
        if (hasMini) {
          drawMiniStamp(c, s.mini, row1X + miniSize / 2, y + dateLineH * 0.50, miniSize * 0.5, pal, shadowOn, S);
        }
        c.font = dateFont;
        c.fillStyle = pal.fg;
        c.textAlign = 'left';
        c.fillText(dateStr, row1X + miniSize + miniGap, y + dateLineH * 0.80);

        const ty = y + dateLineH + gap1 + timeLineH * 0.82;
        const tx = align === 'left' ? x : align === 'right' ? x + w - timeLineW : x + (w - timeLineW) / 2;
        c.font = timeFont;
        c.fillStyle = pal.fg;
        c.fillText(timeStr, tx, ty);
        if (d.showSec) {
          c.font = secFont;
          c.fillStyle = pal.sub;
          c.fillText(secStr, tx + wTime, ty);
        }
        c.textAlign = 'left';
      }
    };
  }

  function drawStamp(ctx, W, H, s, dt, charImg) {
    const S = Math.min(W, H);
    const k = s.size === 'sm' ? 0.84 : s.size === 'lg' ? 1.22 : 1;
    const pal = PALETTE[s.color] || PALETTE.white;
    const margin = S * 0.042;
    const d = dateParts(dt, s.seconds);
    const align = (s.position === 'tl' || s.position === 'bl') ? 'left'
      : (s.position === 'tr' || s.position === 'br') ? 'right' : 'center';

    ctx.save();
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';

    let block;
    if (s.style === 'cozy') block = layoutCozy(ctx, S, k, d, s, pal);
    else if (s.variant === 'film') block = layoutFilm(ctx, S, k, d, pal);
    else block = layoutModern(ctx, S, k, d, pal);

    let charBox = null;
    if (s.style === 'cozy' && charImg && charImg.naturalWidth > 0 && charImg.naturalHeight > 0) {
      const targetH = block.h * 1.08;
      let ch = targetH;
      let cw = targetH * (charImg.naturalWidth / charImg.naturalHeight);
      const maxW = W * 0.30;
      if (cw > maxW) {
        cw = maxW;
        ch = cw * (charImg.naturalHeight / charImg.naturalWidth);
      }
      charBox = { w: cw, h: ch, gap: S * 0.020 };
    }

    const groupW = block.w + (charBox ? charBox.w + charBox.gap : 0);
    const groupH = Math.max(block.h, charBox ? charBox.h : 0);
    const maxW = W - margin * 2;
    const maxH = H - margin * 2;
    const factor = Math.min(1, maxW / groupW, maxH / groupH);
    const gw = groupW * factor;
    const gh = groupH * factor;

    let gx;
    let gy;
    if (s.position === 'tl') { gx = margin; gy = margin; }
    else if (s.position === 'tr') { gx = W - margin - gw; gy = margin; }
    else if (s.position === 'bl') { gx = margin; gy = H - margin - gh; }
    else if (s.position === 'br') { gx = W - margin - gw; gy = H - margin - gh; }
    else if (s.position === 'cc') { gx = (W - gw) / 2; gy = (H - gh) / 2; }
    else { gx = (W - gw) / 2; gy = H - margin - gh; }

    ctx.save();
    ctx.translate(gx, gy);
    ctx.scale(factor, factor);

    // translucent badge behind the whole group
    const padX = S * 0.024;
    const padY = S * 0.019;
    if (s.badge) {
      ctx.save();
      if (s.shadow) {
        ctx.shadowColor = 'rgba(0,0,0,0.34)';
        ctx.shadowBlur = S * 0.018;
        ctx.shadowOffsetY = S * 0.006;
      } else {
        clearShadow(ctx);
      }
      ctx.fillStyle = pal.badge;
      roundRectPath(ctx, -padX, -padY, groupW + padX * 2, groupH + padY * 2, Math.min(groupH * 0.32, S * 0.034) + Math.min(padX, padY) * 0.45);
      ctx.fill();
      ctx.restore();
    }

    const blockX = charBox ? charBox.w + charBox.gap : 0;
    const blockY = (groupH - block.h) / 2;

    // character sticker (cozy only) sits beside the timestamp
    if (charBox) {
      ctx.save();
      applyContentShadow(ctx, s, S);
      const cy = (groupH - charBox.h) / 2;
      ctx.drawImage(charImg, 0, cy, charBox.w, charBox.h);
      ctx.restore();
    }

    // text / vector block
    ctx.save();
    applyContentShadow(ctx, s, S);
    block.draw(ctx, blockX, blockY, align);
    ctx.restore();

    ctx.restore();
    ctx.restore();
  }

  // ──────────────────────────── preview overlay ────────────────────────────
  function drawPreviewNow() {
    const W = overlay.width;
    const H = overlay.height;
    if (!W || !H) return;
    const ctx = overlay.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    if (overlay.hidden) return;
    const charImg = state.character && state.character.img ? state.character.img : null;
    drawStamp(ctx, W, H, state, getStampDate(), state.style === 'cozy' ? charImg : null);
  }

  function redraw() {
    if (rafId) return;
    rafId = requestAnimationFrame(function () {
      rafId = 0;
      drawPreviewNow();
    });
  }

  function sizeOverlay() {
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (overlay.width !== w || overlay.height !== h) {
      overlay.width = w;
      overlay.height = h;
    }
    drawPreviewNow();
  }

  // ──────────────────────────── camera ────────────────────────────
  function stopTracks(stream) {
    if (!stream) return;
    try {
      stream.getTracks().forEach(function (t) { t.stop(); });
    } catch (e) { /* ignore */ }
  }

  function stopStreamOnly() {
    if (streamRef) {
      stopTracks(streamRef);
      streamRef = null;
    }
    try { video.pause(); } catch (e) { /* ignore */ }
    if (video.srcObject) video.srcObject = null;
  }

  function stopCamera() {
    camToken++;
    stopStreamOnly();
    state.camera = 'idle';
  }

  function waitForVideo(token) {
    return new Promise(function (resolve, reject) {
      let settled = false;
      function finish(err) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        video.removeEventListener('loadedmetadata', check);
        video.removeEventListener('loadeddata', check);
        video.removeEventListener('canplay', check);
        video.removeEventListener('error', onErr);
        if (err) reject(err); else resolve();
      }
      function check() {
        if (video.videoWidth > 0 && video.readyState >= 2) finish();
      }
      function onErr() { finish(new Error('video error')); }
      const timer = setTimeout(function () { finish(new Error('video timeout')); }, 5000);
      video.addEventListener('loadedmetadata', check);
      video.addEventListener('loadeddata', check);
      video.addEventListener('canplay', check);
      video.addEventListener('error', onErr);
      check();
    });
  }

  const CAM_ERRORS = {
    NotAllowedError: ['카메라 권한이 꺼져 있어요', '브라우저 설정에서 카메라를 허용해 주세요. 지금 찍은 사진을 불러와 스탬프를 찍을 수도 있어요.'],
    PermissionDeniedError: ['카메라 권한이 꺼져 있어요', '브라우저 설정에서 카메라를 허용해 주세요. 지금 찍은 사진을 불러와 스탬프를 찍을 수도 있어요.'],
    SecurityError: ['카메라 권한이 꺼져 있어요', '브라우저 설정에서 카메라를 허용해 주세요. 지금 찍은 사진을 불러와 스탬프를 찍을 수도 있어요.'],
    NotFoundError: ['카메라를 찾을 수 없어요', '이 기기에 카메라가 없거나 사용할 수 없어요. 사진 불러오기로 이어서 꾸밀 수 있어요.'],
    DevicesNotFoundError: ['카메라를 찾을 수 없어요', '이 기기에 카메라가 없거나 사용할 수 없어요. 사진 불러오기로 이어서 꾸밀 수 있어요.'],
    NotReadableError: ['카메라를 열 수 없어요', '다른 앱이 카메라를 쓰고 있을 수 있어요. 잠시 후 다시 시도해 주세요.'],
    TrackStartError: ['카메라를 열 수 없어요', '다른 앱이 카메라를 쓰고 있을 수 있어요. 잠시 후 다시 시도해 주세요.'],
    AbortError: ['카메라를 열 수 없어요', '잠시 후 다시 시도하거나 사진 불러오기로 이어서 꾸며 보세요.'],
    unsupported: ['실시간 카메라는 HTTPS에서만 열려요', '이 브라우저에서는 카메라를 열 수 없어요. 사진 불러오기로 바로 시작할 수 있어요.'],
    timeout: ['카메라 응답이 없어요', '다시 시도하거나 사진 불러오기로 이어서 꾸며 보세요.']
  };

  function setCamError(name) {
    const info = CAM_ERRORS[name] || ['카메라를 열지 못했어요', '잠시 후 다시 시도하거나 사진 불러오기로 이어서 꾸며 보세요.'];
    state.camera = 'error';
    camErrorTitle.textContent = info[0];
    camErrorDesc.textContent = info[1];
    syncUI();
  }

  function startCamera() {
    if (state.mode !== 'camera') return;
    const token = ++camToken;
    stopStreamOnly();
    state.camera = 'starting';
    syncUI();

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setCamError('unsupported');
      return;
    }

    const constraints = {
      audio: false,
      video: {
        facingMode: state.facing === 'user' ? 'user' : { ideal: 'environment' },
        width: { ideal: 1600 },
        height: { ideal: 1200 }
      }
    };

    function tryOpen(useFallback) {
      if (!useFallback) return navigator.mediaDevices.getUserMedia(constraints);
      return navigator.mediaDevices.getUserMedia({ audio: false, video: true });
    }

    Promise.resolve()
      .then(function () { return tryOpen(false); })
      .catch(function (err) {
        const name = err && err.name;
        const canRetryPlain = name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError' || (name === 'NotFoundError' && state.facing === 'user');
        if (canRetryPlain) return tryOpen(true);
        throw err;
      })
      .then(function (stream) {
        if (token !== camToken || state.mode !== 'camera') {
          stopTracks(stream);
          return null;
        }
        streamRef = stream;
        video.srcObject = stream;
        try { video.play().catch(function () {}); } catch (e) { /* ignore */ }
        return waitForVideo(token).then(function () { return stream; });
      })
      .then(function (stream) {
        if (!stream || token !== camToken || state.mode !== 'camera') return;
        state.camera = 'live';
        syncUI();
        sizeOverlay();
        redraw();
      })
      .catch(function (err) {
        if (token !== camToken) return;
        stopStreamOnly();
        let name = err && err.name ? err.name : 'Error';
        if (err && err.message === 'video timeout') name = 'timeout';
        setCamError(name);
      });
  }

  function flipCamera() {
    if (state.mode !== 'camera') return;
    state.facing = state.facing === 'environment' ? 'user' : 'environment';
    syncUI();
    startCamera();
  }

  // ──────────────────────────── photo input ────────────────────────────
  function openPhotoPicker() {
    try { photoInput.value = ''; } catch (e) { /* ignore */ }
    photoInput.click();
  }

  function loadPhotoFile(file) {
    return new Promise(function (resolve) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        if (photoUrl) URL.revokeObjectURL(photoUrl);
        photoUrl = url;
        photoImg = img;
        state.hasPhoto = true;
        if (state.mode !== 'photo') {
          state.mode = 'photo';
          stopCamera();
        }
        photo.src = url;
        syncUI();
        sizeOverlay();
        redraw();
        resolve(true);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        toast('사진을 불러오지 못했어요. 다른 사진으로 시도해 주세요.');
        resolve(false);
      };
      img.src = url;
    });
  }

  // ──────────────────────────── character sticker ────────────────────────────
  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('image load error')); };
      img.src = src;
    });
  }

  function resizeToDataUrl(img, maxSide) {
    let w = img.naturalWidth || img.width || 1;
    let h = img.naturalHeight || img.height || 1;
    const sc = Math.min(1, maxSide / Math.max(w, h));
    w = Math.max(1, Math.round(w * sc));
    h = Math.max(1, Math.round(h * sc));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/png');
  }

  function processSticker(file) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        try {
          let dataUrl = resizeToDataUrl(img, 384);
          if (dataUrl.length > 700000) dataUrl = resizeToDataUrl(img, 256);
          if (dataUrl.length > 900000) {
            const err = new Error('too large');
            err.userMessage = '스티커 용량이 너무 커요. 조금 더 작은 PNG로 올려 주세요.';
            reject(err);
            return;
          }
          resolve(dataUrl);
        } catch (e) {
          reject(e);
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('decode error'));
      };
      img.src = url;
    });
  }

  function handleCharFile(file) {
    if (!file) return;
    if (!file.type || file.type.indexOf('image/') !== 0) {
      toast('이미지 파일을 골라 주세요.');
      return;
    }
    processSticker(file)
      .then(function (dataUrl) {
        return loadImage(dataUrl).then(function (img) {
          state.character = {
            name: (file.name || 'sticker.png').slice(0, 48),
            dataUrl: dataUrl,
            img: img
          };
          persistCharacter();
          syncCharUI();
          redraw();
          toast(state.style === 'cozy' ? '캐릭터 스티커를 올렸어요' : '캐릭터 스티커를 올렸어요 — 감성형에서 함께 찍혀요');
        });
      })
      .catch(function (err) {
        toast(err && err.userMessage ? err.userMessage : '스티커를 불러오지 못했어요. 다른 이미지로 시도해 주세요.');
      });
  }

  function syncCharUI() {
    const has = !!(state.character && state.character.img);
    appEl.dataset.char = has ? '1' : '0';
    charEmpty.hidden = has;
    charPreview.hidden = !has;
    if (has) {
      charPreview.src = state.character.dataUrl;
      charName.textContent = state.character.name || 'sticker.png';
      charRemoveBtn.hidden = false;
      charPickBtn.textContent = '다른 캐릭터 올리기';
    } else {
      charPreview.removeAttribute('src');
      charName.textContent = '아직 올린 스티커가 없어요';
      charRemoveBtn.hidden = true;
      charPickBtn.textContent = '캐릭터 PNG 올리기';
    }
  }

  // ──────────────────────────── sync UI ────────────────────────────
  function setPressed(sel, attr, value) {
    $$(sel).forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute(attr) === value ? 'true' : 'false');
    });
  }

  let lastAutoDate = '';
  let lastAutoTime = '';

  function syncDateInputs() {
    if (state.customOn) {
      if (dateInput.value !== state.customDate) dateInput.value = state.customDate;
      if (timeInput.value !== state.customTime) timeInput.value = state.customTime;
    } else {
      const now = new Date();
      const dv = isoDate(now);
      const tv = hhmm(now);
      if (lastAutoDate !== dv) { lastAutoDate = dv; dateInput.value = dv; }
      if (lastAutoTime !== tv) { lastAutoTime = tv; timeInput.value = tv; }
    }
    dateInput.disabled = !state.customOn;
    timeInput.disabled = !state.customOn;
    nowBtn.hidden = !state.customOn;
  }

  function syncUI() {
    const ds = appEl.dataset;
    ds.mode = state.mode;
    ds.camera = state.camera;
    ds.photo = state.hasPhoto ? '1' : '0';
    ds.style = state.style;
    ds.variant = state.variant;
    ds.position = state.position;
    ds.size = state.size;
    ds.color = state.color;
    ds.ratio = state.ratio;
    ds.seconds = state.seconds ? '1' : '0';
    ds.shadow = state.shadow ? '1' : '0';
    ds.badge = state.badge ? '1' : '0';
    ds.custom = state.customOn ? '1' : '0';
    ds.mini = state.mini;

    const ratio = RATIOS[state.ratio];
    stage.style.setProperty('--rw', String(ratio.rw));
    stage.style.setProperty('--rh', String(ratio.rh));

    $$('.mode-tab').forEach(function (b) {
      const on = b.dataset.mode === state.mode;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    setPressed('#styleSwitch button', 'data-style', state.style);
    setPressed('#basicVariants button', 'data-variant', state.variant);
    setPressed('#cozyMinis button', 'data-mini', state.mini);
    basicVariants.hidden = state.style !== 'basic';
    cozyMinis.hidden = state.style !== 'cozy';
    setPressed('#positionGroup button', 'data-position', state.position);
    setPressed('#sizeGroup button', 'data-size', state.size);
    setPressed('#colorGroup button', 'data-color', state.color);
    setPressed('#ratioGroup button', 'data-ratio', state.ratio);
    setPressed('#facingGroup button', 'data-facing', state.facing);

    shadowToggle.setAttribute('aria-pressed', state.shadow ? 'true' : 'false');
    badgeToggle.setAttribute('aria-pressed', state.badge ? 'true' : 'false');
    secondsToggle.setAttribute('aria-pressed', state.seconds ? 'true' : 'false');
    customDateToggle.setAttribute('aria-pressed', state.customOn ? 'true' : 'false');
    mirrorToggle.setAttribute('aria-pressed', state.mirror ? 'true' : 'false');
    mirrorToggle.disabled = state.facing !== 'user';

    syncDateInputs();

    if (state.mode === 'camera') {
      const live = state.camera === 'live';
      video.hidden = !live;
      video.classList.toggle('mirrored', state.facing === 'user' && state.mirror);
      photo.hidden = true;
      overlay.hidden = !live;
      liveBadge.hidden = !live;
      camLoading.hidden = state.camera !== 'starting';
      camError.hidden = state.camera !== 'error';
      uploadEmpty.hidden = true;
      shutterBtn.disabled = !live;
      shutterBtn.setAttribute('aria-label', '사진 찍기');
      flipBtn.hidden = false;
      pickBtn.setAttribute('aria-label', '사진 불러오기');
    } else {
      const showPhoto = state.hasPhoto;
      video.hidden = true;
      video.classList.remove('mirrored');
      camLoading.hidden = true;
      camError.hidden = true;
      liveBadge.hidden = true;
      photo.hidden = !showPhoto;
      overlay.hidden = !showPhoto;
      uploadEmpty.hidden = showPhoto;
      shutterBtn.disabled = !showPhoto;
      shutterBtn.setAttribute('aria-label', '스탬프 합성하기');
      flipBtn.hidden = true;
      pickBtn.setAttribute('aria-label', showPhoto ? '다른 사진 불러오기' : '사진 불러오기');
    }

    optionsSummary.textContent = POSITION_LABEL[state.position] + ' · ' + SIZE_LABEL[state.size] + ' · ' + COLOR_LABEL[state.color];
  }

  // ──────────────────────────── capture & result ────────────────────────────
  function coverRect(sw, sh, tw, th) {
    const sRatio = sw / sh;
    const tRatio = tw / th;
    let cw = sw;
    let ch = sh;
    let sx = 0;
    let sy = 0;
    if (sRatio > tRatio) {
      cw = sh * tRatio;
      sx = (sw - cw) / 2;
    } else {
      ch = sw / tRatio;
      sy = (sh - ch) / 2;
    }
    return { sx: sx, sy: sy, sw: cw, sh: ch };
  }

  function ensureGaegu() {
    if (!document.fonts || typeof document.fonts.load !== 'function') return Promise.resolve();
    let p;
    try {
      p = document.fonts.load('700 48px Gaegu', '가나다 2026.12.30');
    } catch (e) {
      return Promise.resolve();
    }
    const timeout = new Promise(function (resolve) { setTimeout(resolve, 900); });
    return Promise.race([Promise.resolve(p).catch(function () {}), timeout]);
  }

  function composeOutput() {
    return ensureGaegu().then(function () {
      const ratio = RATIOS[state.ratio];
      const W = ratio.w;
      const H = ratio.h;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.fillStyle = '#1b1c19';
      ctx.fillRect(0, 0, W, H);

      if (state.mode === 'camera') {
        if (!video.videoWidth || !video.videoHeight || (video.readyState < 2 && !video.currentTime)) {
          throw new Error('camera frame not ready');
        }
        const crop = coverRect(video.videoWidth, video.videoHeight, W, H);
        ctx.save();
        if (state.facing === 'user' && state.mirror) {
          ctx.translate(W, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(video, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, W, H);
        ctx.restore();
      } else {
        if (!photoImg || !photoImg.naturalWidth) throw new Error('no photo');
        const crop = coverRect(photoImg.naturalWidth, photoImg.naturalHeight, W, H);
        ctx.drawImage(photoImg, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, W, H);
      }

      const charImg = state.character && state.character.img ? state.character.img : null;
      drawStamp(ctx, W, H, state, getStampDate(), state.style === 'cozy' ? charImg : null);
      return canvas;
    });
  }

  function canvasToBlob(canvas, type, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error('toBlob failed'));
      }, type, quality);
    });
  }

  function canShareFile(file) {
    try {
      if (!navigator.share) return false;
      if (typeof navigator.canShare === 'function') return !!navigator.canShare({ files: [file] });
      return true;
    } catch (e) {
      return false;
    }
  }

  function openResult(canvas) {
    return Promise.all([
      canvasToBlob(canvas, 'image/png'),
      canvasToBlob(canvas, 'image/jpeg', 0.92)
    ]).then(function (blobs) {
      const pngBlob = blobs[0];
      const jpgBlob = blobs[1];
      const dt = getStampDate();
      const base = 'room9rock-stamp_' + dt.getFullYear() + pad2(dt.getMonth() + 1) + pad2(dt.getDate()) + '_' + pad2(dt.getHours()) + pad2(dt.getMinutes()) + pad2(dt.getSeconds());

      if (result && result.objectUrl) URL.revokeObjectURL(result.objectUrl);
      const objectUrl = URL.createObjectURL(pngBlob);
      result = {
        canvas: canvas,
        pngBlob: pngBlob,
        jpgBlob: jpgBlob,
        base: base,
        w: canvas.width,
        h: canvas.height,
        objectUrl: objectUrl
      };

      resultImg.src = objectUrl;
      resultMeta.textContent = canvas.width + ' × ' + canvas.height + ' px · PNG · JPG';
      const shareFile = new File([pngBlob], base + '.png', { type: 'image/png' });
      const shareOk = canShareFile(shareFile);
      shareBtn.hidden = !shareOk;
      resultHint.textContent = shareOk
        ? '공유 시트에서 사진첩에 저장하거나, 이미지를 길게 눌러 저장할 수도 있어요'
        : '이미지를 길게 눌러 사진첩에 저장하거나 아래 PNG·JPG 저장을 눌러 주세요';

      resultOverlay.hidden = false;
      resultOverlay.classList.remove('open');
      void resultOverlay.offsetWidth;
      resultOverlay.classList.add('open');
      document.body.classList.add('sheet-open');
      try { resultCloseBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    });
  }

  function closeResult() {
    resultOverlay.hidden = true;
    resultOverlay.classList.remove('open');
    document.body.classList.remove('sheet-open');
    resultImg.removeAttribute('src');
    if (result && result.objectUrl) {
      URL.revokeObjectURL(result.objectUrl);
      result.objectUrl = '';
    }
  }

  function onShutter() {
    if (busy) return;
    if (state.mode === 'photo' && !state.hasPhoto) {
      toast('먼저 사진을 불러와 주세요.');
      return;
    }
    if (state.mode === 'camera' && state.camera !== 'live') return;

    busy = true;
    shutterBtn.classList.add('busy');
    composeOutput()
      .then(function (canvas) { return openResult(canvas); })
      .catch(function () { toast('사진을 만들지 못했어요. 다시 시도해 주세요.'); })
      .then(function () {
        busy = false;
        shutterBtn.classList.remove('busy');
      });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function shareResult() {
    if (!result) return;
    const file = new File([result.pngBlob], result.base + '.png', { type: 'image/png' });
    if (navigator.share) {
      try {
        if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
          toast('이 브라우저에서는 공유가 안 돼요. PNG·JPG 저장을 눌러 주세요.');
          return;
        }
      } catch (e) {
        toast('이 브라우저에서는 공유가 안 돼요. PNG·JPG 저장을 눌러 주세요.');
        return;
      }
      let p;
      try {
        p = navigator.share({ files: [file], title: 'Room9rock Stamp Cam' });
      } catch (e) {
        toast('공유를 열지 못했어요. PNG·JPG 저장을 눌러 주세요.');
        return;
      }
      Promise.resolve(p).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        toast('공유를 열지 못했어요. PNG·JPG 저장을 눌러 주세요.');
      });
      return;
    }
    toast('이 브라우저는 공유를 지원하지 않아요. PNG·JPG 저장을 눌러 주세요.');
  }

  // ──────────────────────────── panel / overlays ────────────────────────────
  function isDesktop() {
    return window.matchMedia('(min-width: 960px)').matches;
  }

  function updatePanelInert() {
    if (!('inert' in panel)) return;
    const open = panel.classList.contains('open');
    panel.inert = !isDesktop() && !open;
  }

  function openPanel() {
    panel.classList.add('open');
    panelBackdrop.hidden = false;
    panelBackdrop.classList.remove('open');
    void panelBackdrop.offsetWidth;
    panelBackdrop.classList.add('open');
    optionsOpenBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('sheet-open');
    updatePanelInert();
  }

  function closePanel() {
    panel.classList.remove('open');
    panelBackdrop.classList.remove('open');
    optionsOpenBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('sheet-open');
    updatePanelInert();
    setTimeout(function () {
      if (!panel.classList.contains('open')) panelBackdrop.hidden = true;
    }, 230);
  }

  function openHelp() {
    helpOverlay.hidden = false;
    helpOverlay.classList.add('open');
    document.body.classList.add('sheet-open');
  }

  function closeHelp() {
    helpOverlay.hidden = true;
    helpOverlay.classList.remove('open');
    if (resultOverlay.hidden && !panel.classList.contains('open')) document.body.classList.remove('sheet-open');
  }

  // ──────────────────────────── events ────────────────────────────
  function onGroup(container, attr, handler) {
    container.addEventListener('click', function (e) {
      const btn = e.target.closest('[' + attr + ']');
      if (!btn || !container.contains(btn) || btn.disabled) return;
      handler(btn.getAttribute(attr));
    });
  }

  function setMode(mode) {
    if (state.mode === mode) return;
    state.mode = mode;
    if (mode === 'photo') {
      stopCamera();
      syncUI();
      if (state.hasPhoto) sizeOverlay();
      redraw();
    } else {
      syncUI();
      startCamera();
    }
  }

  function bindEvents() {
    helpBtn.addEventListener('click', openHelp);
    helpCloseBtn.addEventListener('click', closeHelp);
    helpOverlay.addEventListener('click', function (e) { if (e.target === helpOverlay) closeHelp(); });

    modeTabs.addEventListener('click', function (e) {
      const btn = e.target.closest('.mode-tab');
      if (!btn) return;
      setMode(btn.dataset.mode);
    });

    onGroup(styleSwitch, 'data-style', function (v) {
      if (state.style === v) return;
      state.style = v;
      saveSettings();
      syncUI();
      redraw();
    });

    onGroup(basicVariants, 'data-variant', function (v) {
      if (state.variant === v) return;
      state.variant = v;
      if (!state.colorTouched) state.color = v === 'film' ? 'orange' : 'white';
      saveSettings();
      syncUI();
      redraw();
    });

    onGroup(cozyMinis, 'data-mini', function (v) {
      if (state.mini === v) return;
      state.mini = v;
      saveSettings();
      syncUI();
      redraw();
    });

    onGroup(positionGroup, 'data-position', function (v) {
      if (state.position === v) return;
      state.position = v;
      saveSettings();
      syncUI();
      redraw();
    });

    onGroup(sizeGroup, 'data-size', function (v) {
      if (state.size === v) return;
      state.size = v;
      saveSettings();
      syncUI();
      redraw();
    });

    onGroup(colorGroup, 'data-color', function (v) {
      state.color = v;
      state.colorTouched = true;
      saveSettings();
      syncUI();
      redraw();
    });

    onGroup(ratioGroup, 'data-ratio', function (v) {
      if (state.ratio === v) return;
      state.ratio = v;
      saveSettings();
      syncUI();
      sizeOverlay();
      redraw();
    });

    onGroup(facingGroup, 'data-facing', function (v) {
      if (state.facing === v) return;
      state.facing = v;
      syncUI();
      if (state.mode === 'camera') startCamera();
      redraw();
    });

    shadowToggle.addEventListener('click', function () {
      state.shadow = !state.shadow;
      saveSettings(); syncUI(); redraw();
    });

    badgeToggle.addEventListener('click', function () {
      state.badge = !state.badge;
      saveSettings(); syncUI(); redraw();
    });

    secondsToggle.addEventListener('click', function () {
      state.seconds = !state.seconds;
      saveSettings(); syncUI(); redraw();
    });

    mirrorToggle.addEventListener('click', function () {
      if (state.facing !== 'user') return;
      state.mirror = !state.mirror;
      syncUI(); redraw();
    });

    customDateToggle.addEventListener('click', function () {
      state.customOn = !state.customOn;
      if (state.customOn) {
        if (!state.customDate) state.customDate = isoDate(new Date());
        if (!state.customTime) state.customTime = hhmm(new Date());
      }
      syncUI();
      redraw();
    });

    dateInput.addEventListener('input', function () {
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateInput.value)) {
        state.customDate = dateInput.value;
        redraw();
      }
    });

    timeInput.addEventListener('input', function () {
      if (/^\d{2}:\d{2}/.test(timeInput.value)) {
        state.customTime = timeInput.value.slice(0, 5);
        redraw();
      }
    });

    nowBtn.addEventListener('click', function () {
      state.customOn = false;
      syncUI();
      redraw();
      toast('지금 시각으로 되돌렸어요');
    });

    charPickBtn.addEventListener('click', function () {
      try { charInput.value = ''; } catch (e) { /* ignore */ }
      charInput.click();
    });

    charInput.addEventListener('change', function () {
      const file = charInput.files && charInput.files[0];
      if (file) handleCharFile(file);
    });

    charRemoveBtn.addEventListener('click', function () {
      state.character = null;
      persistCharacter();
      syncCharUI();
      redraw();
      toast('캐릭터 스티커를 뺐어요');
    });

    pickBtn.addEventListener('click', openPhotoPicker);
    pickBigBtn.addEventListener('click', openPhotoPicker);

    photoInput.addEventListener('change', function () {
      const file = photoInput.files && photoInput.files[0];
      if (file) {
        if (!file.type || file.type.indexOf('image/') !== 0) {
          toast('사진 파일을 골라 주세요.');
          return;
        }
        loadPhotoFile(file);
      }
    });

    flipBtn.addEventListener('click', flipCamera);
    shutterBtn.addEventListener('click', onShutter);

    optionsOpenBtn.addEventListener('click', openPanel);
    panelCloseBtn.addEventListener('click', closePanel);
    panelBackdrop.addEventListener('click', closePanel);

    retryCamBtn.addEventListener('click', function () { startCamera(); });
    fallbackPhotoBtn.addEventListener('click', function () { setMode('photo'); });

    resultCloseBtn.addEventListener('click', closeResult);
    resultOverlay.addEventListener('click', function (e) { if (e.target === resultOverlay) closeResult(); });
    shareBtn.addEventListener('click', shareResult);
    savePngBtn.addEventListener('click', function () {
      if (!result) return;
      downloadBlob(result.pngBlob, result.base + '.png');
    });
    saveJpgBtn.addEventListener('click', function () {
      if (!result) return;
      downloadBlob(result.jpgBlob, result.base + '.jpg');
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!helpOverlay.hidden) closeHelp();
      else if (!resultOverlay.hidden) closeResult();
      else if (panel.classList.contains('open')) closePanel();
    });

    window.addEventListener('resize', function () {
      updatePanelInert();
      sizeOverlay();
    });

    window.addEventListener('pagehide', stopStreamOnly);
    window.addEventListener('beforeunload', stopStreamOnly);
  }

  // ──────────────────────────── ticker / font ────────────────────────────
  function tick() {
    const d = getStampDate();
    const key = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate() + ' ' + d.getHours() + ':' + d.getMinutes() + ':' + d.getSeconds();
    if (key === lastTickKey) return;
    lastTickKey = key;
    syncDateInputs();
    if (!overlay.hidden) drawPreviewNow();
  }

  function updateStandaloneUI() {
    let standalone = false;
    try {
      standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    } catch (e) { standalone = false; }
    helpBtn.hidden = standalone;
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    const okProto = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!okProto) return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  // ──────────────────────────── init ────────────────────────────
  function init() {
    loadSettings(); // read only — first load writes nothing to localStorage
    syncUI();
    syncCharUI();
    syncDateInputs();
    bindEvents();
    updatePanelInert();
    updateStandaloneUI();

    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(function () { sizeOverlay(); });
      ro.observe(stage);
    }
    sizeOverlay();

    loadStoredCharacter();

    if (document.fonts && typeof document.fonts.load === 'function') {
      try {
        document.fonts.load('700 48px Gaegu', '가나다 2026.12.30').then(function () { redraw(); }).catch(function () {});
      } catch (e) { /* fallback fonts still work */ }
    }

    startCamera();
    setInterval(tick, 250);
    registerServiceWorker();
  }

  init();
})();
