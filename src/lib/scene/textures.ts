import * as THREE from "three";

const CJK_STACK =
  '"Noto Sans HK", "PingFang HK", "Microsoft JhengHei", "Noto Sans CJK TC", "Noto Sans CJK SC", sans-serif';
const NUM_STACK = '"Orbitron", "Noto Sans HK", ui-monospace, monospace';

function canvas(w: number, h: number): { c: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d") as CanvasRenderingContext2D;
  return { c, ctx };
}

function finish(c: HTMLCanvasElement, repeat?: [number, number]): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  t.needsUpdate = true;
  return t;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 3-step cel-shading ramp shared by every MeshToonMaterial. */
export function toonGradientMap(steps = 3): THREE.DataTexture {
  const data = new Uint8Array(steps * 4);
  for (let i = 0; i < steps; i += 1) {
    const v = Math.round(255 * ((i + 1) / steps));
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, steps, 1, THREE.RGBAFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

/* ------------------------------------------------------------------ particle sprites */

const cache = new Map<string, THREE.Texture>();

function cached(key: string, make: () => THREE.Texture): THREE.Texture {
  const hit = cache.get(key);
  if (hit) return hit;
  const t = make();
  cache.set(key, t);
  return t;
}

export function glowTexture(): THREE.Texture {
  return cached("glow", () => {
    const S = 128;
    const { c, ctx } = canvas(S, S);
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,0.72)");
    g.addColorStop(0.55, "rgba(255,255,255,0.24)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    return finish(c);
  });
}

export function starTexture(): THREE.Texture {
  return cached("star", () => {
    const S = 64;
    const { c, ctx } = canvas(S, S);
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.3, "rgba(255,255,255,0.8)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.beginPath();
    ctx.ellipse(S / 2, S / 2, S / 2, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(S / 2, S / 2, 2.2, S / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    return finish(c);
  });
}

/** Soft foam blob for the wake & bow spray particle pools. */
export function foamTexture(): THREE.Texture {
  return cached("foam", () => {
    const S = 128;
    const { c, ctx } = canvas(S, S);
    const r = mulberry(771);
    const g0 = ctx.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
    g0.addColorStop(0, "rgba(255,255,255,0.92)");
    g0.addColorStop(0.45, "rgba(255,255,255,0.55)");
    g0.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g0;
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 10; i += 1) {
      const a = r() * Math.PI * 2;
      const d = S * (0.18 + r() * 0.2);
      const rad = S * (0.08 + r() * 0.1);
      const x = S / 2 + Math.cos(a) * d;
      const y = S / 2 + Math.sin(a) * d;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, "rgba(255,255,255,0.5)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    return finish(c);
  });
}

export function smokeTexture(): THREE.Texture {
  return cached("smoke", () => {
    const S = 128;
    const { c, ctx } = canvas(S, S);
    const r = mulberry(4242);
    for (let i = 0; i < 14; i += 1) {
      const x = S / 2 + (r() - 0.5) * S * 0.4;
      const y = S / 2 + (r() - 0.5) * S * 0.4;
      const rad = S * (0.16 + r() * 0.24);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, "rgba(255,255,255,0.24)");
      g.addColorStop(0.6, "rgba(255,255,255,0.08)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
    }
    return finish(c);
  });
}

export function blobShadowTexture(): THREE.Texture {
  return cached("blob", () => {
    const S = 128;
    const { c, ctx } = canvas(S, S);
    const g = ctx.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
    g.addColorStop(0, "rgba(6,14,26,0.66)");
    g.addColorStop(0.55, "rgba(6,14,26,0.34)");
    g.addColorStop(1, "rgba(6,14,26,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    return finish(c);
  });
}

/* ------------------------------------------------------------------ sky */

export function skyTexture(night: boolean): THREE.Texture {
  return cached(night ? "sky:night" : "sky:dusk", () => {
    const W = 1024;
    const H = 512;
    const { c, ctx } = canvas(W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    if (night) {
      g.addColorStop(0, "#050822");
      g.addColorStop(0.2, "#0d1442");
      g.addColorStop(0.36, "#1e1c63");
      g.addColorStop(0.46, "#4b2578");
      g.addColorStop(0.52, "#8a3a74");
      g.addColorStop(0.56, "#c14e6a");
      g.addColorStop(0.62, "#3a2458");
      g.addColorStop(1, "#120e2a");
    } else {
      g.addColorStop(0, "#2a2a72");
      g.addColorStop(0.18, "#4a4a9c");
      g.addColorStop(0.34, "#8b64ad");
      g.addColorStop(0.44, "#d57a8c");
      g.addColorStop(0.5, "#f6a063");
      g.addColorStop(0.56, "#ffc873");
      g.addColorStop(0.64, "#ffe0a2");
      g.addColorStop(1, "#ffd692");
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const r = mulberry(night ? 3311 : 2207);
    if (night) {
      // stars in the upper sky
      for (let i = 0; i < 260; i += 1) {
        const x = r() * W;
        const y = r() * H * 0.38;
        const s = 0.6 + r() * 1.5;
        ctx.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.6})`;
        ctx.beginPath();
        ctx.arc(x, y, s, 0, Math.PI * 2);
        ctx.fill();
      }
      // moon
      const mg = ctx.createRadialGradient(760, 96, 4, 760, 96, 90);
      mg.addColorStop(0, "rgba(255,248,220,0.95)");
      mg.addColorStop(0.35, "rgba(255,240,200,0.4)");
      mg.addColorStop(1, "rgba(255,240,200,0)");
      ctx.fillStyle = mg;
      ctx.fillRect(620, 0, 300, 220);
      ctx.fillStyle = "#fff8dc";
      ctx.beginPath();
      ctx.arc(760, 96, 22, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // setting sun glow
      const sx = 400;
      const sy = 250;
      const sg = ctx.createRadialGradient(sx, sy, 6, sx, sy, 210);
      sg.addColorStop(0, "rgba(255,250,220,0.95)");
      sg.addColorStop(0.18, "rgba(255,224,150,0.7)");
      sg.addColorStop(0.5, "rgba(255,170,100,0.25)");
      sg.addColorStop(1, "rgba(255,170,100,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(sx - 230, sy - 230, 460, 460);
      ctx.fillStyle = "rgba(255,246,214,0.95)";
      ctx.beginPath();
      ctx.arc(sx, sy, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    // stylised cloud streaks near the horizon
    const cloudCols = night
      ? ["rgba(120,90,170,0.28)", "rgba(210,110,140,0.2)", "rgba(80,70,150,0.3)"]
      : ["rgba(255,214,170,0.32)", "rgba(255,170,140,0.28)", "rgba(150,110,180,0.28)"];
    for (let i = 0; i < 26; i += 1) {
      const x = r() * W;
      const y = H * (0.36 + r() * 0.16);
      const w = 60 + r() * 190;
      const h = 6 + r() * 12;
      ctx.fillStyle = cloudCols[i % cloudCols.length];
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return finish(c);
  });
}

/* ------------------------------------------------------------------ skyline panorama */

function ridge(ctx: CanvasRenderingContext2D, W: number, H: number, pts: Array<[number, number]>, colour: string): void {
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(pts[0][0] * W, H - pts[0][1] * H);
  for (let i = 1; i < pts.length; i += 1) {
    const px = pts[i - 1][0] * W;
    const py = H - pts[i - 1][1] * H;
    const x = pts[i][0] * W;
    const y = H - pts[i][1] * H;
    const mx = (px + x) / 2;
    const my = (py + y) / 2 - 8;
    ctx.quadraticCurveTo(px, py, mx, my);
  }
  ctx.lineTo(W, H - pts[pts.length - 1][1] * H);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}

/**
 * Painted Hong Kong Island skyline with mountains, IFC, Bank of China Tower and HKCEC,
 * drawn on a transparent canvas so the sky gradient shows behind it.
 */
export function skylineTexture(night: boolean): THREE.Texture {
  return cached(night ? "skyline:night" : "skyline:dusk", () => {
    const W = 2048;
    const H = 512;
    const { c, ctx } = canvas(W, H);
    const r = mulberry(night ? 9182 : 4471);

    // peak-tram ridge behind the towers
    ridge(ctx, W, H * 0.995, [[0, 0.42], [0.1, 0.36], [0.2, 0.44], [0.32, 0.3], [0.42, 0.38], [0.52, 0.25], [0.62, 0.36], [0.74, 0.3], [0.86, 0.38], [1, 0.33]], night ? "#12173f" : "#6a5488");
    ridge(ctx, W, H * 0.995, [[0, 0.3], [0.16, 0.24], [0.3, 0.31], [0.46, 0.2], [0.6, 0.3], [0.78, 0.22], [1, 0.28]], night ? "#1b2250" : "#86679b");

    // warm haze sitting behind the buildings
    const haze = ctx.createLinearGradient(0, H * 0.42, 0, H);
    haze.addColorStop(0, "rgba(255,180,120,0)");
    haze.addColorStop(0.6, night ? "rgba(255,120,140,0.16)" : "rgba(255,190,120,0.3)");
    haze.addColorStop(1, night ? "rgba(255,140,90,0.22)" : "rgba(255,214,150,0.42)");
    ctx.fillStyle = haze;
    ctx.fillRect(0, H * 0.42, W, H * 0.58);

    // far building layer
    const farCols = night ? ["#141a46", "#1a2052", "#101638"] : ["#5f5287", "#6e5c92", "#544b7c"];
    let x = -10;
    while (x < W) {
      const bw = 26 + r() * 54;
      const bh = H * (0.1 + r() * 0.16);
      ctx.fillStyle = farCols[Math.floor(r() * farCols.length)];
      ctx.fillRect(x, H - bh, bw, bh);
      x += bw * (0.75 + r() * 0.3);
    }

    // near building layer with lit windows
    const nearCols = night ? ["#0c1238", "#161c50", "#1d2458", "#231a4a"] : ["#463d6c", "#544678", "#5c4d80", "#4a3f6e"];
    const winCols = night
      ? ["#ffe27a", "#ff9ad8", "#7df3ff", "#ffb14d", "#fff2c2"]
      : ["#ffe2a0", "#ffd07a", "#fff0c8", "#ffc48a"];
    x = 0;
    while (x < W) {
      const bw = 26 + r() * 46;
      const bh = H * (0.14 + r() * 0.22);
      const top = H - bh;
      ctx.fillStyle = nearCols[Math.floor(r() * nearCols.length)];
      ctx.fillRect(x, top, bw, bh);
      // roof highlight facing the sunset
      ctx.fillStyle = night ? "rgba(120,150,255,0.28)" : "rgba(255,200,150,0.4)";
      ctx.fillRect(x, top, bw, 3);
      // windows
      const cw = 5;
      const ch = 6;
      const gapX = 9;
      const gapY = 11;
      const lit = night ? 0.55 : 0.42;
      for (let wy = top + 8; wy < H - 10; wy += gapY) {
        for (let wx = x + 5; wx < x + bw - cw - 2; wx += gapX) {
          if (r() < lit) {
            ctx.fillStyle = winCols[Math.floor(r() * winCols.length)];
            ctx.globalAlpha = 0.55 + r() * 0.45;
            ctx.fillRect(wx, wy, cw, ch);
            ctx.globalAlpha = 1;
          }
        }
      }
      x += bw + 2 + r() * 10;
    }

    // ---- landmark 1: Bank of China Tower (X-braced prism) ----
    {
      const bx = 1000;
      const bw = 88;
      const top = H * 0.2;
      const body = night ? "#1a2a60" : "#3d4f86";
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(bx, H);
      ctx.lineTo(bx + 10, top + 40);
      ctx.lineTo(bx + 40, top - 20);
      ctx.lineTo(bx + 70, top + 40);
      ctx.lineTo(bx + bw, H);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = night ? "rgba(150,210,255,0.65)" : "rgba(220,235,255,0.55)";
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 6; i += 1) {
        const y0 = top + 60 + i * 42;
        const y1 = y0 + 42;
        ctx.beginPath();
        ctx.moveTo(bx + 6, y0);
        ctx.lineTo(bx + bw - 6, y1);
        ctx.moveTo(bx + bw - 6, y0);
        ctx.lineTo(bx + 6, y1);
        ctx.stroke();
      }
      ctx.strokeStyle = night ? "#8fd4ff" : "#e8f1ff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx + 40, top - 48);
      ctx.lineTo(bx + 40, top - 14);
      ctx.stroke();
    }

    // ---- landmark 2: Two IFC (stepped crown) ----
    {
      const ix = 1560;
      const iw = 96;
      const top = H * 0.09;
      const body = night ? "#26326a" : "#8ea4cb";
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(ix, H);
      ctx.lineTo(ix + 6, H * 0.3);
      ctx.lineTo(ix + 14, H * 0.3);
      ctx.lineTo(ix + 20, top + 44);
      ctx.lineTo(ix + 34, top + 44);
      ctx.lineTo(ix + 40, top);
      ctx.lineTo(ix + 56, top);
      ctx.lineTo(ix + 62, top + 44);
      ctx.lineTo(ix + 76, top + 44);
      ctx.lineTo(ix + 82, H * 0.3);
      ctx.lineTo(ix + 90, H * 0.3);
      ctx.lineTo(ix + iw, H);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = night ? "rgba(140,180,255,0.4)" : "rgba(230,240,255,0.5)";
      for (let i = 0; i < 5; i += 1) ctx.fillRect(ix + 14 + i * 16, H * 0.31, 5, H * 0.69);
      ctx.fillStyle = night ? "rgba(200,230,255,0.55)" : "rgba(255,240,210,0.7)";
      ctx.fillRect(ix + 40, top, 16, 10);
    }

    // ---- landmark 3: Central Plaza style tower with pyramid top ----
    {
      const cx = 700;
      const cw = 62;
      const top = H * 0.18;
      ctx.fillStyle = night ? "#213066" : "#a985b8";
      ctx.fillRect(cx, top + 40, cw, H - top);
      ctx.beginPath();
      ctx.moveTo(cx, top + 40);
      ctx.lineTo(cx + cw, top + 40);
      ctx.lineTo(cx + cw / 2, top - 36);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = night ? "rgba(120,255,220,0.55)" : "rgba(255,240,230,0.6)";
      ctx.fillRect(cx + 4, top + 52, cw - 8, 6);
      ctx.fillRect(cx + 4, top + 120, cw - 8, 5);
      ctx.fillStyle = night ? "#9ff8ff" : "#fff2d8";
      ctx.fillRect(cx + cw / 2 - 1.5, top - 70, 3, 36);
    }

    // ---- landmark 4: HKCEC curved waterfront roof ----
    {
      const hx = 260;
      ctx.fillStyle = night ? "#21487a" : "#7fb6d0";
      for (let i = 0; i < 4; i += 1) {
        const x0 = hx + i * 64;
        ctx.beginPath();
        ctx.ellipse(x0 + 40, H - 26, 46, 34 + (i % 2) * 8, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = night ? "#d8f1ff" : "#f2fbff";
      for (let i = 0; i < 4; i += 1) {
        const x0 = hx + i * 64;
        ctx.fillRect(x0 + 2, H - 28, 76, 5);
      }
    }

    // waterfront promenade line + scattered lamps
    ctx.fillStyle = night ? "#0a1030" : "#2e2a52";
    ctx.fillRect(0, H - 22, W, 22);
    for (let i = 0; i < 70; i += 1) {
      ctx.fillStyle = night ? "rgba(255,200,120,0.9)" : "rgba(255,236,190,0.85)";
      ctx.beginPath();
      ctx.arc(i * 30 + 8, H - 22, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // neon signage boards — stronger at night
    const signs: Array<{ x: number; y: number; w: number; h: number; col: string; text: string }> = [
      { x: 520, y: H * 0.42, w: 92, h: 30, col: "#ff5ac8", text: "維港" },
      { x: 1180, y: H * 0.5, w: 116, h: 30, col: "#4de8ff", text: "天星小輪" },
      { x: 1740, y: H * 0.44, w: 86, h: 30, col: "#ffd84a", text: "星光大道" },
      { x: 120, y: H * 0.5, w: 86, h: 30, col: "#7dff9a", text: "香港" },
    ];
    for (const s of signs) {
      ctx.save();
      ctx.globalAlpha = night ? 1 : 0.72;
      ctx.shadowColor = s.col;
      ctx.shadowBlur = night ? 18 : 8;
      ctx.strokeStyle = s.col;
      ctx.lineWidth = 2.5;
      roundRect(ctx, s.x, s.y, s.w, s.h, 6);
      ctx.stroke();
      ctx.fillStyle = "rgba(10,10,40,0.55)";
      ctx.fill();
      ctx.fillStyle = s.col;
      ctx.font = `700 20px ${CJK_STACK}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(s.text, s.x + s.w / 2, s.y + s.h / 2 + 1);
      ctx.restore();
    }

    return finish(c);
  });
}

/* ------------------------------------------------------------------ ferry & pier paints */

/** Row of glowing cabin windows on a transparent strip (placed over the white cabin walls). */
export function windowStripTexture(kind: "lower" | "upper"): THREE.Texture {
  return cached(`windows:${kind}`, () => {
    const W = 512;
    const H = 96;
    const { c, ctx } = canvas(W, H);
    const n = kind === "lower" ? 12 : 10;
    const pad = 14;
    const gap = 6;
    const ww = (W - pad * 2 - gap * (n - 1)) / n;
    for (let i = 0; i < n; i += 1) {
      const x = pad + i * (ww + gap);
      const y = kind === "lower" ? 20 : 24;
      const h = kind === "lower" ? 56 : 50;
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, "#fff6c8");
      g.addColorStop(0.5, "#ffd772");
      g.addColorStop(1, "#ffad3d");
      ctx.fillStyle = g;
      if (kind === "lower") roundRect(ctx, x, y, ww, h, 7);
      else {
        ctx.beginPath();
        ctx.moveTo(x, y + h);
        ctx.lineTo(x, y + 10);
        ctx.quadraticCurveTo(x + ww / 2, y - 8, x + ww, y + 10);
        ctx.lineTo(x + ww, y + h);
        ctx.closePath();
      }
      ctx.fill();
      ctx.strokeStyle = "#1a5c3c";
      ctx.lineWidth = 5;
      ctx.stroke();
      // glint
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.fillRect(x + ww * 0.18, y + 8, ww * 0.18, h * 0.42);
    }
    // green sill
    ctx.fillStyle = "#1f7a4e";
    ctx.fillRect(0, H - 12, W, 12);
    return finish(c);
  });
}

/** Glowing chevron approach arrows for the water berth zone (tinted by material.color). */
export function berthZoneTexture(): THREE.Texture {
  return cached("berth-zone", () => {
    const W = 256;
    const H = 512;
    const { c, ctx } = canvas(W, H);
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 10;
    roundRect(ctx, 14, 14, W - 28, H - 28, 26);
    ctx.stroke();
    // dashed centre guide
    ctx.setLineDash([18, 16]);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(W / 2, 80);
    ctx.lineTo(W / 2, H - 40);
    ctx.stroke();
    ctx.setLineDash([]);
    // three chevrons pointing up (towards the pier)
    ctx.lineWidth = 20;
    ctx.lineJoin = "miter";
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i += 1) {
      const y = 150 + i * 110;
      ctx.globalAlpha = 0.45 + i * 0.25;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 62, y + 44);
      ctx.lineTo(W / 2, y);
      ctx.lineTo(W / 2 + 62, y + 44);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    return finish(c);
  });
}

export function clockFaceTexture(): THREE.Texture {
  return cached("clock", () => {
    const S = 128;
    const { c, ctx } = canvas(S, S);
    ctx.clearRect(0, 0, S, S);
    ctx.fillStyle = "#fbf6e8";
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#173a2c";
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = "#173a2c";
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      ctx.lineWidth = i % 3 === 0 ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(S / 2 + Math.cos(a) * 40, S / 2 + Math.sin(a) * 40);
      ctx.lineTo(S / 2 + Math.cos(a) * 52, S / 2 + Math.sin(a) * 52);
      ctx.stroke();
    }
    // hands at ten past ten
    ctx.lineCap = "round";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(S / 2, S / 2);
    ctx.lineTo(S / 2 + Math.cos(-Math.PI * 0.83) * 26, S / 2 + Math.sin(-Math.PI * 0.83) * 26);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(S / 2, S / 2);
    ctx.lineTo(S / 2 + Math.cos(Math.PI * 0.17) * 40, S / 2 + Math.sin(Math.PI * 0.17) * 40);
    ctx.stroke();
    ctx.fillStyle = "#c0392b";
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    return finish(c);
  });
}

export function signTexture(
  text: string,
  sub: string,
  opts: { bg?: string; fg?: string; border?: string; width?: number; height?: number } = {},
): THREE.Texture {
  const W = opts.width ?? 512;
  const H = opts.height ?? 160;
  const bg = opts.bg ?? "#f4ead2";
  const fg = opts.fg ?? "#143b2c";
  const border = opts.border ?? "#1f7a4e";
  return cached(`sign:${text}:${sub}:${bg}:${fg}:${W}x${H}`, () => {
    const { c, ctx } = canvas(W, H);
    ctx.fillStyle = bg;
    roundRect(ctx, 0, 0, W, H, 18);
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 10;
    roundRect(ctx, 8, 8, W - 16, H - 16, 14);
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 ${Math.round(H * 0.42)}px ${CJK_STACK}`;
    ctx.fillText(text, W / 2, sub ? H * 0.4 : H * 0.52);
    if (sub) {
      ctx.font = `700 ${Math.round(H * 0.17)}px ${NUM_STACK}`;
      ctx.fillStyle = border;
      ctx.fillText(sub, W / 2, H * 0.76);
    }
    return finish(c);
  });
}

/** Lit windows for the far 3D towers across the harbour. */
export function towerTexture(seed: number, night: boolean): THREE.Texture {
  return cached(`tower:${seed}:${night}`, () => {
    const W = 128;
    const H = 256;
    const { c, ctx } = canvas(W, H);
    const r = mulberry(seed);
    ctx.fillStyle = night ? "#131a44" : "#4a4372";
    ctx.fillRect(0, 0, W, H);
    for (let y = 10; y < H - 8; y += 14) {
      for (let x = 8; x < W - 8; x += 12) {
        if (r() < (night ? 0.55 : 0.38)) {
          ctx.fillStyle = night ? (r() < 0.2 ? "#8ff0ff" : r() < 0.35 ? "#ff9ad8" : "#ffe27a") : "#ffd892";
          ctx.globalAlpha = 0.5 + r() * 0.5;
          ctx.fillRect(x, y, 7, 8);
        }
      }
    }
    ctx.globalAlpha = 1;
    return finish(c);
  });
}

/** Text on the ferry's white name band ("STAR FERRY 天星"). */
export function ferryNameTexture(): THREE.Texture {
  return cached("ferry-name", () => {
    const W = 256;
    const H = 48;
    const { c, ctx } = canvas(W, H);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#143b2c";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `700 26px ${NUM_STACK}`;
    ctx.fillText("STAR FERRY", W / 2, H / 2 - 6);
    ctx.font = `700 14px ${CJK_STACK}`;
    ctx.fillText("天星小輪", W / 2, H / 2 + 15);
    return finish(c);
  });
}

/* ------------------------------------------------------------------ v2 visual textures */

/** Soft tileable sea-mist / cloud band (white, alpha falloff) for the volumetric fog planes. */
export function mistTexture(): THREE.Texture {
  return cached("mist", () => {
    const W = 512;
    const H = 256;
    const { c, ctx } = canvas(W, H);
    const img = ctx.createImageData(W, H);
    const r = mulberry(5150);
    for (let y = 0; y < H; y += 1) {
      const v = y / H;
      // soft band: strongest low in the plane, fading out at the top and bottom edges
      const band = Math.pow(Math.sin(Math.min(1, Math.max(0, v)) * Math.PI), 1.3);
      for (let x = 0; x < W; x += 1) {
        const u = x / W;
        const n1 = Math.sin(u * Math.PI * 2 + Math.sin(v * 6.0) * 0.8) * 0.5 + 0.5;
        const n2 = Math.sin(u * Math.PI * 6 - v * 4.0) * 0.5 + 0.5;
        const n3 = Math.sin((u + v) * Math.PI * 10) * 0.5 + 0.5;
        let a = band * (0.42 + n1 * 0.3 + n2 * 0.16 + n3 * 0.08);
        if (r() < 0.02) a *= 0.94;
        const i = (y * W + x) * 4;
        img.data[i] = 255;
        img.data[i + 1] = 255;
        img.data[i + 2] = 255;
        img.data[i + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true;
    return t;
  });
}

/** Vertical god-ray / light-shaft gradient (bright at the top, fading down into mist). */
export function godRayTexture(): THREE.Texture {
  return cached("godray", () => {
    const W = 128;
    const H = 256;
    const { c, ctx } = canvas(W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.45, "rgba(255,255,255,0.42)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // taper the sides
    const side = ctx.createLinearGradient(0, 0, W, 0);
    side.addColorStop(0, "rgba(0,0,0,1)");
    side.addColorStop(0.28, "rgba(0,0,0,0)");
    side.addColorStop(0.72, "rgba(0,0,0,0)");
    side.addColorStop(1, "rgba(0,0,0,1)");
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = side;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  });
}

/** Round berth badge floating over each slot: "1號泊位" / "2號泊位". */
export function berthMarkerTexture(n: 1 | 2): THREE.Texture {
  return cached(`berth-marker:${n}`, () => {
    const S = 256;
    const { c, ctx } = canvas(S, S);
    ctx.clearRect(0, 0, S, S);
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, 104, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(8, 28, 44, 0.86)";
    ctx.fill();
    ctx.lineWidth = 16;
    ctx.strokeStyle = "#ffe7a8";
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 130px ${NUM_STACK}`;
    ctx.fillText(String(n), S / 2, S / 2 - 14);
    ctx.font = `700 30px ${CJK_STACK}`;
    ctx.fillStyle = "#ffe7a8";
    ctx.fillText("號泊位", S / 2, S / 2 + 62);
    return finish(c);
  });
}

/** Neon sign board with glowing tube text (for the pier & skyline). */
export function neonSignTexture(text: string, color: string, sub: string, seed: number): THREE.Texture {
  return cached(`neon:${text}:${color}:${sub}:${seed}`, () => {
    const W = 512;
    const H = 160;
    const { c, ctx } = canvas(W, H);
    ctx.clearRect(0, 0, W, H);
    roundRect(ctx, 8, 8, W - 16, H - 16, 26);
    ctx.fillStyle = "rgba(6, 10, 28, 0.9)";
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 22;
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `900 76px ${CJK_STACK}`;
    ctx.fillStyle = "#ffffff";
    ctx.shadowBlur = 30;
    ctx.fillText(text, W / 2, sub ? H / 2 - 18 : H / 2);
    ctx.fillStyle = color;
    ctx.shadowBlur = 24;
    ctx.fillText(text, W / 2, sub ? H / 2 - 18 : H / 2);
    if (sub) {
      ctx.font = `700 26px ${NUM_STACK}`;
      ctx.fillStyle = "#fff6d8";
      ctx.shadowBlur = 14;
      ctx.fillText(sub, W / 2, H / 2 + 44);
    }
    ctx.shadowBlur = 0;
    return finish(c);
  });
}

/** Marine-police launch livery: white hull band with blue/red chequer stripe. */
export function policeLiveryTexture(): THREE.Texture {
  return cached("police-livery", () => {
    const W = 256;
    const H = 64;
    const { c, ctx } = canvas(W, H);
    ctx.fillStyle = "#f4f6fa";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#1a4fb8";
    ctx.fillRect(0, H * 0.5, W, H * 0.5);
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? "#e63946" : "#fff2c8";
      ctx.fillRect(i * (W / 10), H * 0.62, W / 10, H * 0.18);
    }
    ctx.fillStyle = "#123a8a";
    ctx.font = `900 26px ${NUM_STACK}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("POLICE 水警", W / 2, H * 0.3);
    return finish(c);
  });
}
