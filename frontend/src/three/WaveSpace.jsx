import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

/* 空间：40 x 40 = 1600 块瓦片 = 1600 张唯一名片，一一对应零重复 */
const COLS = 40, ROWS = 40, SPACING = 1.0, TILE = 0.96;
const ATLAS = 40, CELL = 96, SEG = 8, MAXC = ATLAS * ATLAS;
const WAVE_SPEED = 0.3;

/* 不等大区域布局（比例），边界再做有机扰动 */
const RL = [
  { c: [0, 0.333], r: [0, 0.548] },
  { c: [0.333, 0.576], r: [0, 0.405] },
  { c: [0.576, 0.788], r: [0, 0.476] },
  { c: [0.788, 1], r: [0, 0.357] },
  { c: [0.788, 1], r: [0.357, 1] },
  { c: [0.576, 0.788], r: [0.476, 1] },
  { c: [0.333, 0.576], r: [0.405, 1] },
  { c: [0, 0.333], r: [0.548, 1] },
].map(b => ({
  c0: Math.floor(b.c[0] * COLS), c1: Math.ceil(b.c[1] * COLS),
  r0: Math.floor(b.r[0] * ROWS), r1: Math.ceil(b.r[1] * ROWS),
}));

const regionOf = (col, row) => {
  for (let i = 0; i < RL.length; i++) {
    const b = RL[i];
    if (col >= b.c0 && col < b.c1 && row >= b.r0 && row < b.r1) return i;
  }
  return 0;
};

const hash32 = (i) => {
  let h = Math.imul(i, 2654435761) ^ (i >>> 3);
  h = Math.imul(h, 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
};

const WAVE_GLSL = `
uniform float uWaveT;
float wave(vec2 p){
  return sin(p.x*0.32 + uWaveT*0.9)*1.15
       + cos(p.y*0.27 + uWaveT*0.62)*1.25
       + sin((p.x+p.y)*0.14 + uWaveT*0.4)*0.9;
}`;
const waveJS = (x, z, wt) =>
  Math.sin(x * 0.32 + wt * 0.9) * 1.15 +
  Math.cos(z * 0.27 + wt * 0.62) * 1.25 +
  Math.sin((x + z) * 0.14 + wt * 0.4) * 0.9;

/* 平铺不旋转；hover 仅放大+微抬；匹配=金边呼吸+微抬，不罩白 */
const VERT = `
attribute vec2 aGrid; attribute vec2 aCell;
attribute float aRand; attribute float aId; attribute float aRegion; attribute float aMatch; attribute float aOwn; attribute float aSel;
uniform float uTime, uHover, uActive, uSpacing, uTile, uSearch;
uniform vec2 uHalf, uFocus;
varying vec2 vUv; varying float vShade, vDist, vHov, vMatch, vRand, vOwn, vSel;
${WAVE_GLSL}
void main(){
  vec2 p = (aGrid - uHalf) * uSpacing;
  float h = wave(p);
  float hov = 1.0 - step(0.5, abs(aId - uHover));
  float lit = (uActive < -0.5 || abs(aRegion - uActive) < 0.5) ? 1.0 : 0.20;
  float s = uTile * (1.0 + hov * 0.18 + aMatch * uSearch * 0.12);
  /* 正面朝上的平铺映射（避免背面 viewing 导致文字镜像） */
  vec3 world = vec3(p.x + position.x * s, h + hov * 0.5 + aMatch * uSearch * 0.6, p.y - position.y * s);
  vUv = (aCell + uv) / ${ATLAS}.0;
  vHov = hov;
  vMatch = aMatch;
  vOwn = aOwn;
  vSel = aSel;
  vRand = aRand;
  float fd = distance(p, uFocus);
  float focus = 0.55 + 0.45 * exp(-fd * fd * 0.006);
  float reveal = smoothstep(aRand * 2.5, aRand * 2.5 + 1.0, uTime);
  vShade = (0.92 + 0.16 * aRand) * lit * focus * reveal
         * mix(1.0, 0.35, uSearch * (1.0 - aMatch));
  vec4 mv = modelViewMatrix * vec4(world, 1.0);
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = `
uniform sampler2D uAtlas; uniform float uFogNear, uFogFar, uTime, uSearch;
varying vec2 vUv; varying float vShade, vDist, vHov, vMatch, vRand, vOwn, vSel;
void main(){
  vec3 col = texture2D(uAtlas, vUv).rgb;
  /* 片元内局部求 edge，规避驱动 varying 插值问题 */
  vec2 luv = fract(vUv * ${ATLAS}.0);
  float vEdge = min(min(luv.x, 1.0 - luv.x), min(luv.y, 1.0 - luv.y));
  float edge = smoothstep(0.0, 0.05, vEdge);
  col *= vShade * (0.88 + 0.12 * edge);
  col *= 1.0 + vHov * 0.22;
  float tw = 0.5 + 0.5 * sin(uTime * 2.2 + vRand * 6.2831);
  float m = vMatch * uSearch;
  col *= 1.0 + m * 0.18;
  float border = 1.0 - smoothstep(0.0, 0.07, vEdge);
  col += m * border * (0.22 + 0.38 * tw) * vec3(0.85, 0.78, 0.55);
  /* 登录者自己的名片：常驻亮金边 + 微提亮 */
  col *= 1.0 + vOwn * 0.12;
  col += vOwn * border * (0.45 + 0.20 * tw) * vec3(0.85, 0.78, 0.55);
  /* 当前选中：更强金边，拉高也看得见 */
  col *= 1.0 + vSel * 0.15;
  col += vSel * border * (0.60 + 0.25 * tw) * vec3(0.90, 0.82, 0.60);
  float fog = smoothstep(uFogNear, uFogFar, vDist);
  col = mix(col, vec3(0.010, 0.010, 0.014), fog);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const trunc = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s || '');

/* 标签 pills：主题金描边圆角胶囊（飞书式） */
function drawPills(ctx, names, x, y, align, S) {
  ctx.font = `${S * 0.045}px "PingFang SC", sans-serif`;
  const pads = S * 0.035, h = S * 0.085, gap = S * 0.03;
  const ws = names.map(n => ctx.measureText(n).width + pads * 2);
  const total = ws.reduce((a, b) => a + b, 0) + gap * (names.length - 1);
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  names.forEach((n, i) => {
    ctx.strokeStyle = 'rgba(216,201,163,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(cx + 0.5, y - h + 0.5, ws[i] - 1, h - 1, h / 2 - 0.5); ctx.stroke();
    ctx.fillStyle = 'rgba(216,201,163,0.85)';
    ctx.textAlign = 'left';
    ctx.fillText(n, cx + pads, y - h * 0.30);
    cx += ws[i] + gap;
  });
}

/* 飞书式正常卡片：统一暗色实心纸面；4 种随机版式；头像与 drawer 同规则 */
function drawCell(ctx, c, cx, cy, img) {
  const S = CELL;
  ctx.fillStyle = '#232730';
  ctx.fillRect(cx, cy, S, S);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(cx + 0.5, cy + 0.5, S - 1, S - 1);

  /* 版式：0 左图右文 / 1 右图左文 / 2 上下居中 / 3 上下左对齐 */
  const layout = hash32(c.id) % 4;
  const R = S * [0.145, 0.145, 0.14, 0.13][layout];
  const A = [[0.27, 0.29], [0.73, 0.29], [0.5, 0.22], [0.24, 0.22]][layout];
  const ax = cx + A[0] * S, ay = cy + A[1] * S;
  /* 头像与 drawer 一致：有图用真图，无图 hue 纯色底 + 衬线首字 */
  const hue = c.hue ?? 200;
  ctx.save();
  ctx.beginPath(); ctx.arc(ax, ay, R, 0, 7); ctx.clip();
  if (img) {
    const s = Math.max((R * 2) / img.width, (R * 2) / img.height);
    const w = img.width * s, h = img.height * s;
    ctx.drawImage(img, ax - w / 2, ay - h / 2, w, h);
  } else {
    ctx.fillStyle = `hsl(${hue} 30% 24%)`;
    ctx.fillRect(ax - R, ay - R, R * 2, R * 2);
    ctx.fillStyle = `hsl(${hue} 45% 80%)`;
    ctx.font = `${R * 1.0}px "Songti SC", serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText((c.name || '?')[0], ax, ay + R * 0.06);
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();

  /* 名字 + 头衔 */
  const T = [
    { x: 0.47, ny: 0.27, ty: 0.39, align: 'left', nn: 4, tn: 7 },
    { x: 0.53, ny: 0.27, ty: 0.39, align: 'right', nn: 4, tn: 7 },
    { x: 0.50, ny: 0.475, ty: 0.575, align: 'center', nn: 6, tn: 10 },
    { x: 0.08, ny: 0.47, ty: 0.57, align: 'left', nn: 6, tn: 10 },
  ][layout];
  ctx.textAlign = T.align;
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.font = `600 ${S * 0.09}px "PingFang SC", sans-serif`;
  ctx.fillText(trunc(c.name, T.nn), cx + T.x * S, cy + T.ny * S);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = `${S * 0.055}px "PingFang SC", sans-serif`;
  ctx.fillText(trunc(c.title, T.tn), cx + T.x * S, cy + T.ty * S);

  /* 个性签名：浅灰圆角底框 */
  const B = [
    { y: 0.50, h: 0.17, ty: 0.61, align: 'left' },
    { y: 0.50, h: 0.17, ty: 0.61, align: 'left' },
    { y: 0.63, h: 0.16, ty: 0.735, align: 'center' },
    { y: 0.63, h: 0.16, ty: 0.735, align: 'left' },
  ][layout];
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath(); ctx.roundRect(cx + S * 0.08, cy + B.y * S, S * 0.84, B.h * S, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.50)';
  ctx.font = `${S * 0.05}px "PingFang SC", sans-serif`;
  ctx.textAlign = B.align;
  ctx.fillText(trunc(c.bio, 14), cx + (B.align === 'center' ? 0.5 : 0.12) * S, cy + B.ty * S);

  /* 标签 pills */
  const tags = (c.sub_tags || []).map(s => s.name).slice(0, 2);
  if (tags.length) {
    const P = [
      { x: 0.08, y: 0.86, align: 'left' },
      { x: 0.92, y: 0.86, align: 'right' },
      { x: 0.50, y: 0.92, align: 'center' },
      { x: 0.08, y: 0.92, align: 'left' },
    ][layout];
    drawPills(ctx, tags, cx + P.x * S, cy + P.y * S, P.align, S);
  }
}

/* 线上头像 → 同源代理 → blob（与 drawer 展示同一张图） */
async function loadAvatar(url) {
  if (!url) return null;
  try {
    const src = url.startsWith('/api/') ? url : `/api/avatar?u=${encodeURIComponent(url)}`;
    const res = await fetch(src, { signal: AbortSignal.timeout(6000) });
    const blob = await res.blob();
    if (!blob.size) return null;
    const blobUrl = URL.createObjectURL(blob);
    const img = await new Promise((resolve) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = blobUrl;
    });
    URL.revokeObjectURL(blobUrl);
    return img;
  } catch { return null; }
}

export default function WaveSpace({ cards, regions, edges = [], activeRegion = -1, matchIds, searchActive = false, ownId = null, focus = null, onPick, onRegion, onReady }) {
  const hostRef = useRef(null);
  const labelRefs = useRef([]);
  const cbRef = useRef({ onPick, onRegion, onReady });
  cbRef.current = { onPick, onRegion, onReady };
  const activeRef = useRef(activeRegion);
  activeRef.current = activeRegion;
  const matchRef = useRef({ set: matchIds, active: searchActive });
  matchRef.current = { set: matchIds, active: searchActive };
  const ownRef = useRef(ownId);
  ownRef.current = ownId;
  const focusRef = useRef(focus);
  focusRef.current = focus;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let disposed = false, raf = 0;
    const poolCards = cards.slice(0, MAXC);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.setClearColor(0x050506, 1);
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, host.clientWidth / host.clientHeight, 0.1, 700);

    /* ---- 星空 ---- */
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(2000 * 3);
    for (let i = 0; i < 2000; i++) {
      const r = 180 + Math.random() * 300, th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 1.6 - 0.6);
      starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      starPos[i * 3 + 1] = Math.abs(r * Math.cos(ph)) * 0.7 - 10;
      starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0x9fb0c8, size: 1.15, sizeAttenuation: true, transparent: true, opacity: 0.5, depthWrite: false,
    }));
    scene.add(stars);

    /* ---- 实例 → 名片（哈希散列，杜绝条纹重复）---- */
    const N = COLS * ROWS;
    const idxOf = new Map(poolCards.map((c, i) => [c.id, i]));
    const pools = regions.map(r => {
      const list = poolCards.filter(c => c.tag_id === r.id);
      return list.length ? list : poolCards;
    });
    const instCard = new Array(N);
    const firstInst = new Map();
    const repInv = new Map();
    regions.forEach((r, ri) => {
      const b = RL[ri] || RL[0];
      const pool = pools[ri] || poolCards;
      const area = (b.c1 - b.c0) * (b.r1 - b.r0);
      pool.forEach((c, k) => {
        if (firstInst.has(c.id)) return;
        const off = (k * 131 + 17) % area;
        const col = b.c0 + (off % (b.c1 - b.c0));
        const row = b.r0 + Math.floor(off / (b.c1 - b.c0));
        const i = row * COLS + col;
        firstInst.set(c.id, i);
        repInv.set(i, c);
      });
    });
    const aGrid = new Float32Array(N * 2), aCell = new Float32Array(N * 2);
    const aRand = new Float32Array(N), aId = new Float32Array(N), aRegion = new Float32Array(N);
    const aMatch = new Float32Array(N);
    const aOwn = new Float32Array(N);
    const aSel = new Float32Array(N);
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const i = row * COLS + col;
        const ri = regionOf(col, row);
        const pool = pools[ri] || poolCards;
        const pick = repInv.get(i) || (pool.length ? pool[hash32(i) % pool.length] : null);
        instCard[i] = pick;
        const gi = pick ? (idxOf.get(pick.id) ?? 0) : 0;
        aGrid[i * 2] = col; aGrid[i * 2 + 1] = row;
        aCell[i * 2] = gi % ATLAS; aCell[i * 2 + 1] = ATLAS - 1 - Math.floor(gi / ATLAS);
        aRand[i] = (hash32(i) % 1000) / 1000;
        aId[i] = i; aRegion[i] = ri;
      }
    }
    const gridOf = (i) => [(i % COLS - (COLS - 1) / 2) * SPACING, (Math.floor(i / COLS) - (ROWS - 1) / 2) * SPACING];

    /* ---- 社交连线 ---- */
    const edgeList = edges
      .map(e => [firstInst.get(e.a), firstInst.get(e.b)])
      .filter(([a, b]) => a !== undefined && b !== undefined);
    const E = edgeList.length;
    const linePos = new Float32Array(Math.max(E, 1) * SEG * 2 * 3);
    const lineCol = new Float32Array(Math.max(E, 1) * SEG * 2 * 3);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3).setUsage(THREE.DynamicDrawUsage));
    lineGeo.setAttribute('color', new THREE.BufferAttribute(lineCol, 3).setUsage(THREE.DynamicDrawUsage));
    const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.32,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    lines.frustumCulled = false;
    scene.add(lines);
    let litUser = -2;
    const paintEdges = (uid) => {
      for (let e = 0; e < E; e++) {
        const ca = instCard[edgeList[e][0]], cb = instCard[edgeList[e][1]];
        const on = uid >= 0 && (ca?.id === uid || cb?.id === uid);
        const r = on ? 0.90 : 0.08, g = on ? 0.80 : 0.075, b = on ? 0.58 : 0.065;
        for (let v = 0; v < SEG * 2; v++) {
          const o = (e * SEG * 2 + v) * 3;
          lineCol[o] = r; lineCol[o + 1] = g; lineCol[o + 2] = b;
        }
      }
      lineGeo.attributes.color.needsUpdate = true;
    };
    paintEdges(-1);

    /* ---- 搜索星闪点（仅匹配者代表瓦片）---- */
    const twPos = new Float32Array(MAXC * 3);
    const twPhase = new Float32Array(MAXC);
    for (let i = 0; i < MAXC; i++) twPhase[i] = Math.random() * 6.2831;
    const twGeo = new THREE.BufferGeometry();
    twGeo.setAttribute('position', new THREE.BufferAttribute(twPos, 3).setUsage(THREE.DynamicDrawUsage));
    twGeo.setAttribute('aPhase', new THREE.BufferAttribute(twPhase, 1));
    twGeo.setDrawRange(0, 0);
    const twinkle = new THREE.Points(twGeo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        attribute float aPhase; uniform float uTime; varying float vTw;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vTw = 0.5 + 0.5 * sin(uTime * 2.2 + aPhase);
          gl_PointSize = (4.0 + 6.0 * vTw) * (60.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying float vTw;
        void main(){
          float a = 1.0 - smoothstep(0.0, 0.5, length(gl_PointCoord - 0.5));
          gl_FragColor = vec4(vec3(0.95, 0.88, 0.66), a * (0.30 + 0.70 * vTw));
        }`,
    }));
    twinkle.frustumCulled = false;
    scene.add(twinkle);
    let twList = [];

    /* 选中名片的垂直光柱：拉高镜头也找得到 */
    const beamPos = new Float32Array(6);
    const beamGeo = new THREE.BufferGeometry();
    beamGeo.setAttribute('position', new THREE.BufferAttribute(beamPos, 3).setUsage(THREE.DynamicDrawUsage));
    const beam = new THREE.LineSegments(beamGeo, new THREE.LineBasicMaterial({
      color: 0xd8c9a3, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    beam.frustumCulled = false;
    beam.visible = false;
    scene.add(beam);
    let selRep;

    /* ---- 图集（渐进懒加载）---- */
    const atlasCanvas = document.createElement('canvas');
    atlasCanvas.width = atlasCanvas.height = ATLAS * CELL;
    const ctx = atlasCanvas.getContext('2d');
    ctx.fillStyle = '#0d0d12'; ctx.fillRect(0, 0, atlasCanvas.width, atlasCanvas.height);
    const texture = new THREE.CanvasTexture(atlasCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;

    /* 图集：先同步画全量首字版（无空瓦片），再后台渐进升级真头像 */
    poolCards.forEach((c, i) => drawCell(ctx, c, (i % ATLAS) * CELL, Math.floor(i / ATLAS) * CELL, null));
    texture.needsUpdate = true;
    const drawBatch = async (from, to) => {
      await Promise.all(poolCards.slice(from, to).map(async (c, k) => {
        const i = from + k;
        if (!c.avatar_url) return;
        const img = await loadAvatar(c.avatar_url);
        if (img) drawCell(ctx, c, (i % ATLAS) * CELL, Math.floor(i / ATLAS) * CELL, img);
      }));
      texture.needsUpdate = true;
    };
    const loadAtlas = async () => {
      if (disposed) return;
      cbRef.current.onReady?.();
      loop();
      for (let from = 0; from < poolCards.length; from += 40) {
        if (disposed) return;
        await new Promise(r => setTimeout(r, 60));
        await drawBatch(from, from + 40);
      }
    };

    /* ---- 几何与材质 ---- */
    const base = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.attributes.position = base.attributes.position;
    geo.attributes.uv = base.attributes.uv;
    geo.instanceCount = N;
    geo.setAttribute('aGrid', new THREE.InstancedBufferAttribute(aGrid, 2));
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(aCell, 2));
    geo.setAttribute('aRand', new THREE.InstancedBufferAttribute(aRand, 1));
    geo.setAttribute('aId', new THREE.InstancedBufferAttribute(aId, 1));
    geo.setAttribute('aRegion', new THREE.InstancedBufferAttribute(aRegion, 1));
    const matchAttr = new THREE.InstancedBufferAttribute(aMatch, 1);
    matchAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aMatch', matchAttr);
    const ownAttr = new THREE.InstancedBufferAttribute(aOwn, 1);
    ownAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aOwn', ownAttr);
    const selAttr = new THREE.InstancedBufferAttribute(aSel, 1);
    selAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aSel', selAttr);
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      side: THREE.DoubleSide, // 平铺瓦片法线朝下，需双面
      uniforms: {
        uTime: { value: 0 }, uWaveT: { value: 0 }, uAtlas: { value: texture },
        uHover: { value: -1 }, uActive: { value: -1 }, uSearch: { value: 0 },
        uSpacing: { value: SPACING }, uTile: { value: TILE },
        uHalf: { value: new THREE.Vector2((COLS - 1) / 2, (ROWS - 1) / 2) },
        uFocus: { value: new THREE.Vector2(0, -6) },
        uFogNear: { value: 22 }, uFogFar: { value: 55 },
      },
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    scene.add(mesh);

    /* ---- 相机：左键旋转 / 右键平移 / 松开即静止 ---- */
    const ctl = { az: 0, el: 0.55, dist: 30, azT: 0, elT: 0.55, distT: 30 };
    const target = new THREE.Vector3(0, 0, -6);
    let dragging = false, dragBtn = 0, moved = 0, lx = 0, ly = 0, hover = -1, lastT = 0;
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();

    const pickAt = (cx, cy) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      plane.constant = 0;
      if (!ray.ray.intersectPlane(plane, hit)) return -1;
      for (let k = 0; k < 2; k++) {
        plane.constant = -waveJS(hit.x, hit.z, lastT * WAVE_SPEED);
        if (!ray.ray.intersectPlane(plane, hit)) return -1;
      }
      const col = Math.round(hit.x / SPACING + (COLS - 1) / 2);
      const row = Math.round(hit.z / SPACING + (ROWS - 1) / 2);
      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return -1;
      return row * COLS + col;
    };

    const onDown = (e) => {
      if (e.button !== 0 && e.button !== 2) return;
      tween = null; // 用户接管即取消运镜
      dragging = true; dragBtn = e.button; moved = 0; lx = e.clientX; ly = e.clientY;
    };
    const onMove = (e) => {
      if (dragging) {
        const dx = e.clientX - lx, dy = e.clientY - ly;
        moved += Math.abs(dx) + Math.abs(dy);
        if (dragBtn === 2) {
          /* 右键拖拽：沿地面平移视点 */
          const s = ctl.dist * 0.0016;
          const rx = Math.cos(ctl.az), rz = -Math.sin(ctl.az);
          const fx = -Math.sin(ctl.az), fz = -Math.cos(ctl.az);
          target.x += -rx * dx * s + fx * dy * s;
          target.z += -rz * dx * s + fz * dy * s;
          target.x = THREE.MathUtils.clamp(target.x, -COLS / 2 + 6, COLS / 2 - 6);
          target.z = THREE.MathUtils.clamp(target.z, -ROWS / 2 + 6, ROWS / 2 - 6);
        } else {
          ctl.azT -= dx * 0.0032;
          ctl.elT = THREE.MathUtils.clamp(ctl.elT + dy * 0.0022, 0.28, 1.15);
        }
        lx = e.clientX; ly = e.clientY;
      } else if (e.target === el && e.buttons === 0) {
        hover = pickAt(e.clientX, e.clientY);
        renderer.domElement.style.cursor = hover >= 0 ? 'pointer' : 'grab';
      } else if (e.target !== el) {
        hover = -1;
      }
    };
    const onUp = (e) => {
      const wasDrag = moved > 7;
      const btn = dragBtn;
      dragging = false;
      if (e.target !== el || e.button !== 0 || btn !== 0) return; // 右键/双指不选中
      if (!wasDrag) {
        const id = pickAt(e.clientX, e.clientY);
        cbRef.current.onPick?.(id >= 0 ? instCard[id] : null, id, { x: e.clientX, y: e.clientY });
      }
    };
    const onCtx = (e) => e.preventDefault();
    const onWheel = (e) => {
      e.preventDefault();
      ctl.distT = THREE.MathUtils.clamp(ctl.distT * (1 + e.deltaY * 0.0011), 8, 55);
    };
    const el = renderer.domElement;
    el.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('contextmenu', onCtx);
    el.style.cursor = 'grab';

    const onResize = () => {
      const w = host.clientWidth, h = host.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(host);

    /* ---- 主循环 ---- */
    const clock = new THREE.Clock();
    const proj = new THREE.Vector3();
    let lastMatchSet = null, lastOwn = undefined, lastFocusN = -1;
    let tween = null;
    const loop = () => {
      if (disposed) return;
      raf = requestAnimationFrame(loop);
      const t = clock.getElapsedTime();
      const wt = t * WAVE_SPEED;
      lastT = t;
      mat.uniforms.uTime.value = t;
      mat.uniforms.uWaveT.value = wt;
      mat.uniforms.uHover.value = hover;
      mat.uniforms.uActive.value = activeRef.current;
      mat.uniforms.uSearch.value = matchRef.current.active ? 1 : 0;
      twinkle.material.uniforms.uTime.value = t;
      stars.rotation.y = t * 0.004;

      /* 搜索匹配：只标记代表瓦片 → 命中数=高亮数；登录者常驻信标；选中者光柱 */
      const ms = matchRef.current.set;
      const oid = ownRef.current;
      const foc = focusRef.current;
      const fn = foc?.n ?? -1;
      if (ms !== lastMatchSet || oid !== lastOwn || fn !== lastFocusN) {
        lastMatchSet = ms; lastOwn = oid; lastFocusN = fn;
        aMatch.fill(0);
        aOwn.fill(0);
        aSel.fill(0);
        twList = [];
        const ownRep = oid != null ? firstInst.get(oid) : undefined;
        if (ownRep !== undefined) {
          aOwn[ownRep] = 1;
          twList.push(ownRep);
        }
        if (ms) {
          for (const id of ms) {
            const ri = firstInst.get(id);
            if (ri !== undefined && ri !== ownRep) {
              aMatch[ri] = 1;
              if (twList.length < MAXC) twList.push(ri);
            }
          }
        }
        selRep = foc ? firstInst.get(foc.id) : undefined;
        if (selRep !== undefined) {
          aSel[selRep] = 1;
          if (!twList.includes(selRep) && twList.length < MAXC) twList.push(selRep);
          /* 仅关联人/搜索命中才运镜；抬升幅度随距离自适应，低机位近目标不跳 */
          if (foc.fly) {
            const [tx, tz] = gridOf(selRep);
            const travel = Math.hypot(tx - target.x, tz - target.z);
            if (!(travel < 1.5 && ctl.dist < 20)) {
              const apexEl = Math.max(ctl.el, Math.min(0.95, 0.52 + travel * 0.012));
              const apexDist = THREE.MathUtils.clamp(Math.max(ctl.dist, 16 + travel * 0.9), 16, 46);
              tween = { t0: t, dur: 1.7, fromT: target.clone(), fromEl: ctl.el, fromDist: ctl.dist, apexEl, apexDist, toX: tx, toZ: tz };
            }
          }
        }
        matchAttr.needsUpdate = true;
        ownAttr.needsUpdate = true;
        selAttr.needsUpdate = true;
        twGeo.setDrawRange(0, twList.length);
      }
      /* 光柱随波 */
      if (selRep !== undefined) {
        const [bx, bz] = gridOf(selRep);
        const by = waveJS(bx, bz, wt);
        beamPos[0] = bx; beamPos[1] = by + 0.3; beamPos[2] = bz;
        beamPos[3] = bx; beamPos[4] = by + 7.5; beamPos[5] = bz;
        beamGeo.attributes.position.needsUpdate = true;
        beam.visible = true;
      } else beam.visible = false;
      for (let k = 0; k < twList.length; k++) {
        const [x, z] = gridOf(twList[k]);
        twPos[k * 3] = x;
        twPos[k * 3 + 1] = waveJS(x, z, wt) + 1.6;
        twPos[k * 3 + 2] = z;
      }
      if (twList.length) twGeo.attributes.position.needsUpdate = true;

      const hu = hover >= 0 ? (instCard[hover]?.id ?? -1) : -1;
      if (hu !== litUser) { litUser = hu; paintEdges(hu); }

      /* 连线随波起伏；只画视点附近的局部星群，避免近距蛛网 */
      for (let e = 0; e < E; e++) {
        const [ax, az] = gridOf(edgeList[e][0]);
        const [bx, bz] = gridOf(edgeList[e][1]);
        const mx = (ax + bx) / 2, mz = (az + bz) / 2;
        const near = Math.hypot(ax - target.x, az - target.z) < 22 && Math.hypot(bx - target.x, bz - target.z) < 22;
        const o0 = e * SEG * 6;
        if (!near) {
          for (let v = 0; v < SEG * 2; v++) {
            linePos[o0 + v * 3] = mx; linePos[o0 + v * 3 + 1] = -50; linePos[o0 + v * 3 + 2] = mz;
            lineCol[o0 + v * 3] = 0; lineCol[o0 + v * 3 + 1] = 0; lineCol[o0 + v * 3 + 2] = 0;
          }
          continue;
        }
        const ya = waveJS(ax, az, wt) + 0.5, yb = waveJS(bx, bz, wt) + 0.5;
        const lift = Math.min(2.6, Math.hypot(bx - ax, bz - az) * 0.12);
        for (let s = 0; s < SEG; s++) {
          const t0 = s / SEG, t1 = (s + 1) / SEG;
          const o = (e * SEG + s) * 6;
          linePos[o] = ax + (bx - ax) * t0;
          linePos[o + 1] = ya + (yb - ya) * t0 + Math.sin(Math.PI * t0) * lift;
          linePos[o + 2] = az + (bz - az) * t0;
          linePos[o + 3] = ax + (bx - ax) * t1;
          linePos[o + 4] = ya + (yb - ya) * t1 + Math.sin(Math.PI * t1) * lift;
          linePos[o + 5] = az + (bz - az) * t1;
        }
      }
      lineGeo.attributes.position.needsUpdate = true;
      lineGeo.attributes.color.needsUpdate = true;

      ctl.az += (ctl.azT - ctl.az) * 0.06;
      ctl.el += (ctl.elT - ctl.el) * 0.06;
      ctl.dist += (ctl.distT - ctl.dist) * 0.07;
      /* 选中运镜：抬升平移 → 俯冲落下 */
      if (tween) {
        const p = Math.min((t - tween.t0) / tween.dur, 1);
        const ez = (x) => x * x * (3 - 2 * x);
        let el, dist, k;
        if (p < 0.5) {
          const q = ez(p / 0.5);
          el = tween.fromEl + (tween.apexEl - tween.fromEl) * q;
          dist = tween.fromDist + (tween.apexDist - tween.fromDist) * q;
          k = q * 0.7;
        } else {
          const q = ez((p - 0.5) / 0.5);
          el = tween.apexEl + (0.52 - tween.apexEl) * q;
          dist = tween.apexDist + (16 - tween.apexDist) * q;
          k = 0.7 + 0.3 * q;
        }
        target.x = tween.fromT.x + (tween.toX - tween.fromT.x) * k;
        target.z = tween.fromT.z + (tween.toZ - tween.fromT.z) * k;
        ctl.el = el; ctl.dist = dist; ctl.elT = el; ctl.distT = dist;
        if (p >= 1) tween = null;
      }
      const az = ctl.az;
      camera.position.set(
        target.x + Math.sin(az) * Math.cos(ctl.el) * ctl.dist,
        target.y + Math.sin(ctl.el) * ctl.dist,
        target.z + Math.cos(az) * Math.cos(ctl.el) * ctl.dist);
      camera.lookAt(target);
      mat.uniforms.uFocus.value.set(target.x, target.z);

      /* 区域浮标 */
      const w = host.clientWidth, h = host.clientHeight;
      for (let ri = 0; ri < regions.length; ri++) {
        const node = labelRefs.current[ri];
        if (!node) continue;
        const b = RL[ri] || RL[0];
        const px = ((b.c0 + b.c1) / 2 - COLS / 2) * SPACING;
        const pz = ((b.r0 + b.r1) / 2 - ROWS / 2) * SPACING;
        proj.set(px, waveJS(px, pz, wt) + 2.6, pz).project(camera);
        const behind = proj.z > 1;
        const x = (proj.x * 0.5 + 0.5) * w, y = (-proj.y * 0.5 + 0.5) * h;
        const d = camera.position.distanceTo(new THREE.Vector3(px, 0, pz));
        let op = behind ? 0 : THREE.MathUtils.clamp(1.35 - d / 45, 0.15, 1);
        if (activeRef.current >= 0 && activeRef.current !== ri) op *= 0.25;
        node.style.opacity = op.toFixed(2);
        node.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
        node.style.pointerEvents = op < 0.1 ? 'none' : 'auto';
      }
      renderer.render(scene, camera);
    };

    loadAtlas();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('contextmenu', onCtx);
      geo.dispose(); base.dispose(); mat.dispose(); texture.dispose();
      lineGeo.dispose(); lines.material.dispose();
      twGeo.dispose(); twinkle.material.dispose();
      beamGeo.dispose(); beam.material.dispose();
      starGeo.dispose(); stars.material.dispose();
      renderer.dispose();
      el.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, regions, edges]);

  return (
    <div ref={hostRef} className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {regions.map((r, i) => (
          <div
            key={r.id}
            ref={n => (labelRefs.current[i] = n)}
            className="region-label select-none text-center"
            style={{ opacity: 0 }}
            onClick={(e) => { e.stopPropagation(); cbRef.current.onRegion?.(i); }}
          >
            <div className="font-mono text-[9px] tracking-widest2 text-accent/60 mb-1 rl-idx">
              {String(i + 1).padStart(2, '0')}
            </div>
            <div className="rl-name font-serif text-[17px] md:text-[21px] tracking-[0.18em] text-white/90 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]">
              {r.name}
            </div>
            <div className="rule w-24 md:w-32 mx-auto my-1.5" />
            <div className="rl-subs font-mono text-[9px] md:text-[10px] tracking-[0.22em] text-white/45">
              {r.subs.slice(0, 4).map(s => s.name).join(' · ')}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}