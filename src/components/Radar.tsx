"use client";

import { useEffect, useRef } from "react";
import { BERTH_HALF_WIDTH, BERTH_X, PIER_FRONT_Z, SLOT_BACK_Z } from "@/lib/game/constants";
import type { BuoyDef } from "@/lib/game/types";

export interface RadarData {
  x: number;
  z: number;
  heading: number;
  barges: Array<{ x: number; z: number; len: number; wid: number }>;
  buoys: BuoyDef[];
  status: string;
}

export interface RadarProps {
  getData: () => RadarData;
  label: string;
}

const R_WORLD = 13.8;

/** Live 2D docking radar: ferry heading, berth, buoys and barges drawn on a small canvas. */
export function Radar({ getData, label }: RadarProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let last = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < 32) return;
      last = now;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const size = Math.max(1, Math.round(rect.width));
      if (canvas.width !== Math.round(size * dpr)) {
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }
      const data = getData();
      const s = canvas.width;
      const cx = s / 2;
      const cy = s / 2;
      const R = s * 0.47;
      const k = R / R_WORLD;
      const px = (wx: number) => cx + (wx - BERTH_X) * k;
      const py = (wz: number) => cy + (wz + 1.2) * k;

      ctx.save();
      ctx.clearRect(0, 0, s, s);

      // radar disc
      const g = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
      g.addColorStop(0, "rgba(20,70,86,0.86)");
      g.addColorStop(1, "rgba(8,26,46,0.92)");
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.clip();

      // range rings + crosshair
      ctx.strokeStyle = "rgba(140,235,220,0.24)";
      ctx.lineWidth = Math.max(1, s * 0.008);
      for (const f of [0.33, 0.66, 1]) {
        ctx.beginPath();
        ctx.arc(cx, cy, R * f, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx, cy - R);
      ctx.lineTo(cx, cy + R);
      ctx.moveTo(cx - R, cy);
      ctx.lineTo(cx + R, cy);
      ctx.stroke();

      // sweeping beam
      const sweep = (now / 1000) * 1.1;
      const sg = ctx.createConicGradient ? ctx.createConicGradient(sweep, cx, cy) : null;
      if (sg) {
        sg.addColorStop(0, "rgba(120,255,220,0.34)");
        sg.addColorStop(0.12, "rgba(120,255,220,0.0)");
        sg.addColorStop(1, "rgba(120,255,220,0.0)");
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.fill();
      }

      // pier block + berth slot at the top
      ctx.fillStyle = "rgba(150,225,205,0.42)";
      ctx.fillRect(px(-12.5), py(-19.5), (px(-BERTH_HALF_WIDTH) - px(-12.5)), (py(PIER_FRONT_Z) - py(-19.5)));
      ctx.fillRect(px(BERTH_HALF_WIDTH), py(-19.5), (px(12.5) - px(BERTH_HALF_WIDTH)), (py(PIER_FRONT_Z) - py(-19.5)));
      ctx.fillRect(px(-BERTH_HALF_WIDTH), py(SLOT_BACK_Z), BERTH_HALF_WIDTH * 2 * k, py(-19.5) - py(SLOT_BACK_Z));

      // berth approach zone
      const okCol = data.status === "ok";
      ctx.strokeStyle = okCol ? "rgba(90,255,150,0.95)" : data.status === "far" ? "rgba(255,208,80,0.85)" : "rgba(255,140,80,0.95)";
      ctx.lineWidth = Math.max(1.5, s * 0.012);
      ctx.setLineDash([s * 0.03, s * 0.025]);
      ctx.strokeRect(px(-BERTH_HALF_WIDTH), py(PIER_FRONT_Z + 0.4), BERTH_HALF_WIDTH * 2 * k, 5.2 * k);
      ctx.setLineDash([]);

      // buoys
      for (const b of data.buoys) {
        ctx.beginPath();
        ctx.arc(px(b.x), py(b.z), Math.max(2, s * 0.022), 0, Math.PI * 2);
        ctx.fillStyle = b.color === "red" ? "#ff5b4a" : "#4fe07d";
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.7)";
        ctx.lineWidth = Math.max(1, s * 0.006);
        ctx.stroke();
      }
      // barges
      for (const b of data.barges) {
        ctx.fillStyle = "rgba(255,170,70,0.95)";
        ctx.strokeStyle = "rgba(60,25,5,0.8)";
        ctx.lineWidth = Math.max(1, s * 0.006);
        const bw = b.len * k;
        const bh = b.wid * k;
        ctx.fillRect(px(b.x) - bw / 2, py(b.z) - bh / 2, bw, bh);
        ctx.strokeRect(px(b.x) - bw / 2, py(b.z) - bh / 2, bw, bh);
      }

      // ferry: view cone + hull triangle
      const fx = px(data.x);
      const fy = py(data.z);
      // heading: forward = (sin h, cos h) → canvas (sin h, cos h)
      const hx = Math.sin(data.heading);
      const hz = Math.cos(data.heading);
      const ang = Math.atan2(hz, hx); // canvas angle
      ctx.save();
      ctx.translate(fx, fy);
      const cone = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.42);
      cone.addColorStop(0, "rgba(255,255,255,0.45)");
      cone.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R * 0.42, ang - 0.42, ang + 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.rotate(ang);
      const L = 2.5 * k;
      const W = 1.05 * k;
      ctx.beginPath();
      ctx.moveTo(L, 0);
      ctx.lineTo(-L * 0.72, W);
      ctx.lineTo(-L * 0.46, 0);
      ctx.lineTo(-L * 0.72, -W);
      ctx.closePath();
      ctx.fillStyle = "#f4fff8";
      ctx.fill();
      ctx.strokeStyle = "#0d2b22";
      ctx.lineWidth = Math.max(1.4, s * 0.01);
      ctx.stroke();
      ctx.restore();

      // sweep line on top
      ctx.strokeStyle = "rgba(160,255,230,0.55)";
      ctx.lineWidth = Math.max(1, s * 0.007);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(sweep) * R, cy + Math.sin(sweep) * R);
      ctx.stroke();
      ctx.restore();

      // rim
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(190,240,255,0.85)";
      ctx.lineWidth = Math.max(2, s * 0.016);
      ctx.stroke();
      ctx.restore();

      // expose numbers for tests / debugging
      canvas.dataset.heading = data.heading.toFixed(3);
      canvas.dataset.x = data.x.toFixed(2);
      canvas.dataset.z = data.z.toFixed(2);
      canvas.dataset.barges = String(data.barges.length);
      canvas.dataset.buoys = String(data.buoys.length);
      canvas.dataset.status = data.status;
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [getData]);

  return (
    <div className="radar-panel" data-testid="radar-panel">
      <canvas ref={canvasRef} className="radar-canvas" data-testid="radar" aria-label={label} />
      <span className="radar-tag">RADAR</span>
    </div>
  );
}
