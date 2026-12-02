/* =========================================================
 * 키캡 목업 미리보기
 *
 * 가이드선(바깥/안쪽 회색선)만으로는 실제 키캡에서 어디가 옆면이고
 * 어디가 윗면인지 감이 잘 안 와서, 시안 위에 키캡 입체 음영을 얹어
 * 실제 키캡처럼 보이게 한다.
 *
 * - 바깥 가이드 밖(키캡에 안 찍히는 여백): 흐리게 덮고 키캡 그림자 표시
 * - 바깥~안쪽 가이드 사이(옆면): 위는 밝게, 아래는 어둡게 경사면 음영
 * - 안쪽 가이드 안(윗면): OEM은 원통형, XDA/MAO는 둥근 접시형 음영
 * - 빨간 인쇄 안전선은 그대로 맨 위에 표시
 *
 * 음영은 별도 오버레이 캔버스에만 그린다. 실제 시안 캔버스(designCanvas)와
 * 저장/메일 첨부 이미지에는 전혀 들어가지 않고, 모바일 스포이드도
 * designCanvas에서 색을 읽으므로 음영 때문에 색이 틀어지지 않는다.
========================================================= */

// v2: 기본 화면을 목업 → 가이드선으로 바꿈. 목업 기준으로 시안을 배치해
// 캔버스를 다 채우지 않고 접수하는 경우가 많아서, 목업은 직접 눌러야 보이게 한다.
// (v1에 저장된 예전 기본값 "on"은 무시하고 다시 가이드선부터 시작)
const KEYCAP_MOCKUP_STORAGE_KEY = "kidikidi_keycap_mockup_v2";

// MAO는 사각형이 아니라서 가이드 SVG(image/guides/mao-*.svg)와 같은 path를 그대로 사용
const MAO_MOCKUP_PATHS = {
  outer: {
    d: "M161.1,252.8c-13.7,0-26.8-.6-38.9-1.6h-.6s-5.8-.8-5.8-.8c-18.9-2.6-33.7-16.9-36.8-35.8l-1.7-10.9v-.6c-1.2-15-1.7-30.3-1.6-45.6.2-26.6,4.2-47.7,12.5-66.2,3.9-8.5,12.5-14,21.9-14,0,0,2.5,0,2.5,0h2.9c0,0,1.6.8,1.6.8l16,2.9h1.2c10.6,1.6,20.9,2.3,30.6,2.3s20.1-.7,30.6-2.2h.9c0-.1.5-.1.5-.1l19.4-3.5h.5c0,0,.1,0,.2,0,.7-.1,1.7-.3,2.9-.3,9,0,17.4,5.1,21.3,13l.2.5.3.6c8.2,18,12.2,38.5,12.6,64.6h0c0,16.9-.4,32.2-1.5,46.9v.6s-1.8,11.1-1.8,11.1c-3.1,18.8-17.8,33.2-36.6,35.9l-6.3.8h-.4c-10.4.8-21.7,1.4-33.5,1.6v.2h-13.1Z",
    box: { x: 75.7, y: 77.2, w: 178.6, h: 175.8 },
  },
  // 인쇄 안전선 (mao-safe.svg의 점선 path)
  safe: {
    d: "M167.3,232.7h-7.9M151.3,232.6c-9.3-.2-18.4-.7-27.3-1.4l-5.5-.8c-10.2-1.4-18.1-9.1-19.8-19.2l-1.7-10.1c-1.1-14.7-1.6-29.4-1.4-43.6.2-23.9,3.6-42.4,10.8-58.2.6-1.4,2.1-2.4,3.7-2.4h.5l20.4,3.6h.4c11,1.6,22.3,2.4,33.6,2.4s22.3-.8,33.6-2.3h.4l20-3.6h1c1.3,0,2.5.6,3.2,1.6l.3.7c7.2,15.4,10.6,33.4,10.8,56.6.1,15.7-.4,30.7-1.4,44.7l-1.7,10.3c-1.6,10.2-9.5,17.9-19.7,19.3l-5.6.8c-12.1.9-23.7,1.4-34.7,1.5",
  },
  inner: {
    d: "M161.2,239.8c-13.4,0-26.1-.6-37.9-1.6h-.3s-5.4-.8-5.4-.8c-13.2-1.8-23.5-11.8-25.7-25l-1.6-10.3h0c-1.1-14.7-1.6-29.7-1.5-44.6.2-24.7,3.8-44.1,11.4-61,1.8-3.9,5.7-6.4,10-6.4,0,0,2.2,0,2.2,0l.6.3,19,3.4h.5c11.1,1.5,22,2.3,32.4,2.3s21.3-.8,32.4-2.3h.7l19.4-3.5h.6c.3,0,.6-.1.9-.2.4,0,.8-.1.9-.1,4.1,0,7.9,2.3,9.7,5.8l.2.4v.2c7.5,16.3,11.2,35.2,11.5,59.5,0,16.4-.4,31.3-1.5,45.7h0c0,.1-1.6,10.6-1.6,10.6-2.2,13.2-12.5,23.3-25.6,25.1l-5.7.7h0c-11.9.9-24.9,1.5-38.7,1.6h-6.9Z",
    box: { x: 88.8, y: 90.0, w: 152.4, h: 149.8 },
  },
};

let keycapMockupEnabled = loadKeycapMockupPref();
let keycapMockupCanvas = null;
let keycapMockupCtx = null;
let keycapMockupHiddenForPick = false;

function loadKeycapMockupPref() {
  try {
    return localStorage.getItem(KEYCAP_MOCKUP_STORAGE_KEY) === "on";
  } catch (e) {
    return false;
  }
}

function saveKeycapMockupPref(on) {
  try {
    localStorage.setItem(KEYCAP_MOCKUP_STORAGE_KEY, on ? "on" : "off");
  } catch (e) {
    // 저장 실패해도 화면 동작에는 영향 없음
  }
}

function isKeycapMockupOn() {
  return !!keycapMockupEnabled;
}

function ensureKeycapMockupCanvas() {
  if (keycapMockupCanvas) return keycapMockupCanvas;
  if (!canvasWrapEl || !canvas) return null;

  const el = document.createElement("canvas");
  el.id = "keycapMockupCanvas";
  el.className = "keycapMockupCanvas";
  el.setAttribute("aria-hidden", "true");

  // designCanvas 바로 뒤(가이드 SVG/선택 박스보다 아래)에 둔다.
  canvas.insertAdjacentElement("afterend", el);

  keycapMockupCanvas = el;
  keycapMockupCtx = el.getContext("2d");
  return el;
}

// 오버레이 캔버스를 실제 designCanvas의 화면 위치/크기에 정확히 맞춘다.
// (모바일에서 안내 문구 때문에 canvasWrap이 캔버스보다 커지는 경우 대비 - MAO 가이드와 같은 방식)
function syncKeycapMockupBox() {
  const el = ensureKeycapMockupCanvas();
  if (!el) return null;

  const canvasRect = canvas.getBoundingClientRect();
  const wrapRect = canvasWrapEl.getBoundingClientRect();
  if (!canvasRect.width || !canvasRect.height) return null;

  el.style.left = `${canvasRect.left - wrapRect.left}px`;
  el.style.top = `${canvasRect.top - wrapRect.top}px`;
  el.style.width = `${canvasRect.width}px`;
  el.style.height = `${canvasRect.height}px`;

  const dpr = window.devicePixelRatio || 1;
  const pw = Math.max(1, Math.round(canvasRect.width * dpr));
  const ph = Math.max(1, Math.round(canvasRect.height * dpr));
  if (el.width !== pw) el.width = pw;
  if (el.height !== ph) el.height = ph;

  return {
    scaleX: (canvasRect.width / canvasLogicalW) * dpr,
    scaleY: (canvasRect.height / canvasLogicalH) * dpr,
  };
}

function rectTrapezoid(c, pts) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
}

// 프로파일/규격의 키캡 모양(바깥=키캡 바닥 테두리, 안쪽=윗면)을 Path2D로 만든다.
// 인자를 안 주면 현재 에디터에서 고른 프로파일/규격/캔버스 크기를 쓴다.
// (인쇄 가이드 팝업의 예시 그림도 같은 함수로 그린다)
function getKeycapMockupShape(
  profile = profileEl?.value || "OEM",
  capType = capTypeEl?.value,
  W = canvasLogicalW,
  H = canvasLogicalH
) {
  if (profile === "MAO") {
    return {
      isMao: true,
      dish: "sphere",
      outer: new Path2D(MAO_MOCKUP_PATHS.outer.d),
      inner: new Path2D(MAO_MOCKUP_PATHS.inner.d),
      outerBox: MAO_MOCKUP_PATHS.outer.box,
      innerBox: MAO_MOCKUP_PATHS.inner.box,
      safe: null, // MAO 안전선은 기존 SVG 가이드가 그린다
    };
  }

  const key = profile === "OEM" ? capType : profile;
  const guide = GUIDE_SIZE_MAP[key] || GUIDE_SIZE_MAP.STD;
  if (!guide) return null;

  const box = (size) => ({ x: (W - size.w) / 2, y: (H - size.h) / 2, w: size.w, h: size.h });
  const toPath = (b, r) => {
    const p = new Path2D();
    const rr = Math.min(r, b.w / 2, b.h / 2);
    p.moveTo(b.x + rr, b.y);
    p.arcTo(b.x + b.w, b.y, b.x + b.w, b.y + b.h, rr);
    p.arcTo(b.x + b.w, b.y + b.h, b.x, b.y + b.h, rr);
    p.arcTo(b.x, b.y + b.h, b.x, b.y, rr);
    p.arcTo(b.x, b.y, b.x + b.w, b.y, rr);
    p.closePath();
    return p;
  };

  const outerBox = box(guide.outer);
  const innerBox = box(guide.inner);
  const safeBox = box(guide.safe);

  const radius = guide.radius || {}; // MOA: 모서리가 크게 둥근 네모
  return {
    dish: profile === "XDA" || profile === "MOA" ? "sphere" : "cylinder",
    // 둥근 몸통(MOA)은 옆면을 4면으로 나누면 꺾인 띠가 생김 → MAO처럼 부드러운 음영(더 옅게)
    soft: !!guide.soft,
    outer: toPath(outerBox, radius.outer ?? 18),
    inner: toPath(innerBox, radius.inner ?? 16),
    safe: toPath(safeBox, radius.safe ?? 14),
    outerBox,
    innerBox,
  };
}

function drawKeycapMockup() {
  syncKeycapMockupToggleUI();
  syncMaoGuideLinesForMockup();

  const visible = isKeycapMockupOn() && !keycapMockupHiddenForPick;
  if (!keycapMockupCanvas && !visible) return;

  const el = ensureKeycapMockupCanvas();
  if (!el) return;

  el.style.display = visible ? "block" : "none";
  if (!visible) return;

  const scale = syncKeycapMockupBox();
  const c = keycapMockupCtx;
  if (!scale || !c) return;

  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, el.width, el.height);
  c.setTransform(scale.scaleX, 0, 0, scale.scaleY, 0, 0);

  const shape = getKeycapMockupShape();
  if (!shape) return;

  // 에디터에서는 키캡 밖(캔버스 부분)도 덮지 않고 실제 배경색 그대로 보여줌
  // (예전엔 옅게 덮어서 배경색보다 연한 색으로 보였음)
  // 키캡 밖(캔버스 부분)은 가려서 키캡만 보이게 — 그 부분 그림은 옆면에 눌러 담아 보여줌
  paintKeycapMockup(c, canvasLogicalW, canvasLogicalH, shape, Math.min(scale.scaleX, scale.scaleY), {
    outsideAlpha: 1,
    wallSource: canvas,
    wallShade: 0.45,
  });
  // 중앙 맞춤 가이드는 음영에 가려지지 않게 맨 위에
  if (typeof drawCenterGuide === "function") drawCenterGuide(c);
}

// 이미 시안이 그려진 화면 위에 키캡 음영을 얹는다. c는 논리 좌표(0~W, 0~H)로 스케일된 상태여야 한다.
// blurScale: 그림자 blur는 transform 영향을 안 받으므로 실제 픽셀 배율을 따로 받는다.
// opts.showSafe=false: 빨간 안전선 생략 (시안 리스트 썸네일용)
/* 목업 옆면에 "실제로 옆면에 찍히는 정도" 보여주기
 * 옆면 띠를 반으로 나눠서
 *  - 윗면 쪽 절반  ← 윗면(안쪽 선) ~ 가이드선(바깥 선) 사이 그림
 *  - 바깥쪽 절반   ← 가이드선 ~ 캔버스 끝 그림
 * 을 눌러 담아 그린다. 그래서 가이드선까지만 채운 시안은 옆면이 절반만 차 보이고(나머지는 빈 곳 = 체크무늬/흰색),
 * 캔버스를 끝까지 채운 시안은 옆면이 끝까지 차 보인다.
 * source: 시안이 그려진 캔버스/이미지 (논리 크기 W×H를 source.width×source.height 픽셀로 가짐) */
function paintKeycapWallsFromSource(c, W, H, shape, source) {
  const o = shape.outerBox;
  const i = shape.innerBox;
  const rx = (source.width || W) / W;
  const ry = (source.height || H) / H;
  const oR = o.x + o.w;
  const oB = o.y + o.h;
  const iR = i.x + i.w;
  const iB = i.y + i.h;
  const midT = (o.y + i.y) / 2;
  const midB = (oB + iB) / 2;
  const midL = (o.x + i.x) / 2;
  const midR = (oR + iR) / 2;

  const ring = new Path2D();
  ring.addPath(shape.outer);
  ring.addPath(shape.inner);

  // [옆면 사다리꼴, [원본 영역 → 그릴 영역], ...]  (원본 · 그릴 영역은 [x, y, w, h], 논리 좌표)
  const walls = [
    [[[o.x, o.y], [oR, o.y], [iR, i.y], [i.x, i.y]], [
      [[o.x, o.y, o.w, i.y - o.y], [o.x, midT, o.w, i.y - midT]], // 윗면 쪽 절반 ← 가이드선 안쪽
      [[0, 0, W, o.y], [o.x, o.y, o.w, midT - o.y]], // 바깥쪽 절반 ← 가이드선 바깥 ~ 캔버스 끝
    ]],
    [[[o.x, oB], [oR, oB], [iR, iB], [i.x, iB]], [
      [[o.x, iB, o.w, oB - iB], [o.x, iB, o.w, midB - iB]],
      [[0, oB, W, H - oB], [o.x, midB, o.w, oB - midB]],
    ]],
    [[[o.x, o.y], [i.x, i.y], [i.x, iB], [o.x, oB]], [
      [[o.x, o.y, i.x - o.x, o.h], [midL, o.y, i.x - midL, o.h]],
      [[0, 0, o.x, H], [o.x, o.y, midL - o.x, o.h]],
    ]],
    [[[oR, o.y], [iR, i.y], [iR, iB], [oR, oB]], [
      [[iR, o.y, oR - iR, o.h], [iR, o.y, midR - iR, o.h]],
      [[oR, 0, W - oR, H], [midR, o.y, oR - midR, o.h]],
    ]],
  ];

  c.save();
  c.clip(ring, "evenodd");
  walls.forEach(([pts, parts]) => {
    c.save();
    rectTrapezoid(c, pts);
    c.clip();
    parts.forEach(([src, dst]) => {
      if (src[2] <= 0 || src[3] <= 0 || dst[2] <= 0 || dst[3] <= 0) return;
      c.drawImage(source, src[0] * rx, src[1] * ry, src[2] * rx, src[3] * ry, dst[0], dst[1], dst[2], dst[3]);
    });
    c.restore();
  });
  c.restore();
}

function paintKeycapMockup(c, W, H, shape, blurScale = 1, opts = {}) {
  const o = shape.outerBox;
  const i = shape.innerBox;

  /* 1) 키캡 밖 여백: 흐리게 덮어서 "여긴 키캡에 안 찍힘"을 표현 */
  const outside = new Path2D();
  outside.rect(0, 0, W, H);
  outside.addPath(shape.outer);

  c.save();
  c.fillStyle = `rgba(244, 245, 247, ${Number.isFinite(opts.outsideAlpha) ? opts.outsideAlpha : 0.84})`;
  c.fill(outside, "evenodd");
  c.restore();

  /* 2) 키캡 그림자 (키캡 바깥쪽에만 보이도록 바깥 영역으로 clip) */
  c.save();
  c.clip(outside, "evenodd");
  c.shadowColor = "rgba(16, 24, 40, 0.22)";
  c.shadowBlur = 16 * blurScale;
  c.shadowOffsetY = 7 * blurScale;
  c.fillStyle = "#ffffff";
  c.fill(shape.outer);
  c.restore();

  /* 2-1) 옆면에 실제로 찍히는 정도 (가이드선까지 = 절반, 캔버스 끝까지 = 전부) */
  if (opts.wallSource) paintKeycapWallsFromSource(c, W, H, shape, opts.wallSource);

  /* 3) 옆면: 바깥~안쪽 사이를 위/아래/좌/우 4개의 경사면으로 나눠 음영 */
  const ring = new Path2D();
  ring.addPath(shape.outer);
  ring.addPath(shape.inner);

  const walls = [
    {
      // 윗쪽 옆면: 빛을 받아 밝게
      pts: [[o.x, o.y], [o.x + o.w, o.y], [i.x + i.w, i.y], [i.x, i.y]],
      from: [0, o.y], to: [0, i.y],
      stops: [[0, "rgba(255,255,255,0.30)"], [1, "rgba(255,255,255,0.08)"]],
    },
    {
      // 아랫쪽 옆면(앞면): 가장 어둡게
      pts: [[o.x, o.y + o.h], [o.x + o.w, o.y + o.h], [i.x + i.w, i.y + i.h], [i.x, i.y + i.h]],
      from: [0, o.y + o.h], to: [0, i.y + i.h],
      stops: [[0, "rgba(16,24,40,0.30)"], [1, "rgba(16,24,40,0.12)"]],
    },
    {
      // 왼쪽 옆면
      pts: [[o.x, o.y], [i.x, i.y], [i.x, i.y + i.h], [o.x, o.y + o.h]],
      from: [o.x, 0], to: [i.x, 0],
      stops: [[0, "rgba(16,24,40,0.16)"], [1, "rgba(16,24,40,0.05)"]],
    },
    {
      // 오른쪽 옆면
      pts: [[o.x + o.w, o.y], [i.x + i.w, i.y], [i.x + i.w, i.y + i.h], [o.x + o.w, o.y + o.h]],
      from: [o.x + o.w, 0], to: [i.x + i.w, 0],
      stops: [[0, "rgba(16,24,40,0.20)"], [1, "rgba(16,24,40,0.07)"]],
    },
  ];

  c.save();
  c.clip(ring, "evenodd");
  // 옆면 그림을 보여줄 때는 음영을 옅게 (그림이 덜 덮이게)
  if (Number.isFinite(opts.wallShade)) c.globalAlpha = opts.wallShade;
  if (shape.soft) {
    // MOA: 말랑한 흰 몸통 느낌 — 아래쪽만 살짝 그늘, 위는 밝게, 좌우는 아주 옅게
    const v = c.createLinearGradient(0, o.y, 0, o.y + o.h);
    v.addColorStop(0, "rgba(255,255,255,0.35)");
    v.addColorStop(0.55, "rgba(16,24,40,0.02)");
    v.addColorStop(1, "rgba(16,24,40,0.14)");
    c.fillStyle = v;
    c.fillRect(o.x, o.y, o.w, o.h);

    const h = c.createLinearGradient(o.x, 0, o.x + o.w, 0);
    h.addColorStop(0, "rgba(16,24,40,0.05)");
    h.addColorStop(0.5, "rgba(16,24,40,0)");
    h.addColorStop(1, "rgba(16,24,40,0.07)");
    c.fillStyle = h;
    c.fillRect(o.x, o.y, o.w, o.h);
  } else if (shape.isMao) {
    // MAO는 옆면이 둥글게 이어져 있어서, 면을 나누면 꺾인 선이 생긴다 → 위아래/좌우 부드러운 음영만 겹친다.
    const v = c.createLinearGradient(0, o.y, 0, o.y + o.h);
    v.addColorStop(0, "rgba(255,255,255,0.26)");
    v.addColorStop(0.45, "rgba(16,24,40,0.06)");
    v.addColorStop(1, "rgba(16,24,40,0.30)");
    c.fillStyle = v;
    c.fillRect(o.x, o.y, o.w, o.h);

    const h = c.createLinearGradient(o.x, 0, o.x + o.w, 0);
    h.addColorStop(0, "rgba(16,24,40,0.10)");
    h.addColorStop(0.5, "rgba(16,24,40,0)");
    h.addColorStop(1, "rgba(16,24,40,0.14)");
    c.fillStyle = h;
    c.fillRect(o.x, o.y, o.w, o.h);
  } else {
    walls.forEach((wall) => {
      const g = c.createLinearGradient(wall.from[0], wall.from[1], wall.to[0], wall.to[1]);
      wall.stops.forEach(([at, color]) => g.addColorStop(at, color));
      c.fillStyle = g;
      rectTrapezoid(c, wall.pts);
      c.fill();
    });
  }
  c.restore();

  /* 4) 윗면: 오목하게 파인 접시 음영 */
  c.save();
  c.clip(shape.inner);
  if (shape.dish === "sphere") {
    // XDA/MAO: 윗면에 따로 음영을 넣지 않음 (아래 위쪽 가장자리 그늘 + 테두리 하이라이트만)
    // 예전에는 원형/가장자리 그라데이션이라 윗면 가운데가 동그랗게 밝아 보였음
  } else {
    // OEM 원통형 접시: 좌우 가장자리만 아주 살짝 어둡게 (오목한 느낌만)
    // 예전에는 흰 반사광을 넣었는데 시안 위에 세로 줄처럼 보여서 뺐음
    const g = c.createLinearGradient(i.x, 0, i.x + i.w, 0);
    g.addColorStop(0, "rgba(16,24,40,0.07)");
    g.addColorStop(0.25, "rgba(16,24,40,0.015)");
    g.addColorStop(0.5, "rgba(16,24,40,0)");
    g.addColorStop(0.75, "rgba(16,24,40,0.015)");
    g.addColorStop(1, "rgba(16,24,40,0.07)");
    c.fillStyle = g;
    c.fillRect(i.x, i.y, i.w, i.h);
  }
  // 윗면 위쪽 가장자리에 살짝 드리우는 그늘
  const top = c.createLinearGradient(0, i.y, 0, i.y + Math.min(24, i.h * 0.2));
  top.addColorStop(0, "rgba(16,24,40,0.08)");
  top.addColorStop(1, "rgba(16,24,40,0)");
  c.fillStyle = top;
  c.fillRect(i.x, i.y, i.w, i.h);
  c.restore();

  /* 5) 모서리 선: 윗면 테두리 하이라이트 + 키캡 바닥 테두리 */
  c.save();
  c.lineJoin = "round";
  c.strokeStyle = "rgba(255,255,255,0.38)";
  c.lineWidth = 1.4;
  c.stroke(shape.inner);
  c.strokeStyle = "rgba(16,24,40,0.10)";
  c.lineWidth = 0.8;
  c.stroke(shape.inner);
  c.strokeStyle = "rgba(16,24,40,0.16)";
  c.lineWidth = 1;
  c.stroke(shape.outer);
  c.restore();

  /* 6) 인쇄 안전선은 음영 위에 그대로 */
  if (shape.safe && opts.showSafe !== false) {
    c.save();
    c.strokeStyle = "#d92d20";
    c.lineWidth = 2;
    c.setLineDash([8, 8]);
    c.stroke(shape.safe);
    c.restore();
  }

  /* 7) 에디터 전용: 캔버스 끝 점선 + "옆면까지 인쇄" 안내 */
}

// 목업 모드에서는 MAO의 회색 바깥/안쪽 선은 음영이 대신하므로 숨기고 빨간 안전선만 남긴다.
function syncMaoGuideLinesForMockup() {
  const hideLines = isKeycapMockupOn() && !keycapMockupHiddenForPick;
  ["maoGuideOutline", "maoGuideInner"].forEach((id) => {
    const img = document.getElementById(id);
    if (img) img.style.display = hideLines ? "none" : "";
  });
}

function setKeycapMockupEnabled(on) {
  keycapMockupEnabled = !!on;
  saveKeycapMockupPref(keycapMockupEnabled);
  if (typeof redraw === "function") redraw();
  else drawKeycapMockup();
}

// PC 스포이드는 화면에 보이는 색을 그대로 집기 때문에, 스포이드를 켜는 동안에는 음영을 잠깐 걷는다.
function setKeycapMockupHiddenForPick(hidden) {
  if (keycapMockupHiddenForPick === !!hidden) return;
  keycapMockupHiddenForPick = !!hidden;
  if (typeof redraw === "function") redraw();
  else drawKeycapMockup();
}

// 토글 버튼은 캔버스 위 정보줄(인쇄 가이드 보기 옆)에 있다. 캔버스를 가리지 않도록 캔버스 안에 두지 않음.
function ensureKeycapMockupToggle() {
  const btn = document.getElementById("keycapMockupToggle");
  if (!btn || btn.dataset.bound === "1") return btn;

  btn.dataset.bound = "1";
  btn.addEventListener("click", () => setKeycapMockupEnabled(!isKeycapMockupOn()));
  return btn;
}

function syncKeycapMockupToggleUI() {
  const btn = ensureKeycapMockupToggle();
  if (!btn) return;
  const on = isKeycapMockupOn();
  btn.setAttribute("aria-pressed", on ? "true" : "false");
  btn.setAttribute(
    "aria-label",
    on ? "목업 보기 중 - 눌러서 가이드선만 보기" : "가이드선 보기 중 - 눌러서 목업 보기"
  );
  btn.querySelectorAll(".keycapMockupToggle__opt").forEach((opt) => {
    opt.classList.toggle("is-active", (opt.dataset.mode === "mockup") === on);
  });
}

if (typeof ResizeObserver !== "undefined" && canvas) {
  const keycapMockupResizeObserver = new ResizeObserver(() => {
    if (isKeycapMockupOn()) drawKeycapMockup();
  });
  keycapMockupResizeObserver.observe(canvas);
  if (canvasWrapEl) keycapMockupResizeObserver.observe(canvasWrapEl);
}

/* =========================================================
 * 키캡 부분만 잘라낸 미리보기 이미지 만들기
 * - 시안 리스트 썸네일 / 인쇄 가이드 예시 그림에서 같이 사용
 * - source: 캔버스 전체 크기(W×H)로 그려진 시안 (canvas 또는 img)
========================================================= */

// 키캡 바깥선 주변만 보이도록 자를 영역 (바깥선 + 여백)
function getKeycapMockupCrop(shape, W, H, marginRatio = 0.12) {
  const o = shape.outerBox;
  const m = Math.max(10, Math.min(o.w, o.h) * marginRatio);
  const x = Math.max(0, o.x - m);
  const y = Math.max(0, o.y - m);
  return {
    x,
    y,
    w: Math.min(W, o.x + o.w + m) - x,
    h: Math.min(H, o.y + o.h + m) - y,
  };
}

// MAO는 사각형 가이드가 아니라 SVG 모양이라 안전선 path를 따로 만들어 준다.
function getKeycapSafePath(shape, profile) {
  if (shape.safe) return shape.safe;
  if (profile === "MAO") return new Path2D(MAO_MOCKUP_PATHS.safe.d);
  return null;
}

/**
 * @returns {{ dataUrl: string, aspect: number }} 키캡 미리보기 이미지와 가로/세로 비율
 */
function renderKeycapMockupThumb(source, profile, capType, options = {}) {
  const longSide = options.longSide || 320;
  try {
    const size = getCanvasSize(profile, capType);
    const shape = getKeycapMockupShape(profile, capType, size.w, size.h);
    if (!shape || !source) return { dataUrl: "", aspect: 1 };

    const crop = getKeycapMockupCrop(shape, size.w, size.h);
    const scale = longSide / Math.max(crop.w, crop.h);
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(crop.w * scale));
    out.height = Math.max(1, Math.round(crop.h * scale));
    const c = out.getContext("2d");
    if (!c) return { dataUrl: "", aspect: crop.w / crop.h };

    c.setTransform(scale, 0, 0, scale, -crop.x * scale, -crop.y * scale);
    c.drawImage(source, 0, 0, size.w, size.h);
    // 키캡 바깥(여백)도 캔버스처럼 실제 배경색 그대로
    paintKeycapMockup(c, size.w, size.h, shape, scale, { showSafe: false, outsideAlpha: 1, wallSource: source, wallShade: 0.45 });

    return { dataUrl: out.toDataURL("image/png"), aspect: crop.w / crop.h };
  } catch (e) {
    console.warn("키캡 미리보기 썸네일 생성 실패:", e);
    return { dataUrl: "", aspect: 1 };
  }
}
