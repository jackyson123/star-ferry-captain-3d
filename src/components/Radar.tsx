"use client";

import { useEffect, useRef } from "react";
import { BERTH_HALF_WIDTH, BERTH_OUTER, PIER_FRONT_Z, SLOT_BACK_Z } from "@/lib/game/constants";
import type { BerthSnapshot, BuoyDef, GateState } from "@/lib/game/types";

export interface RadarData {
  x: number;
  z: number;
  heading: number;
  barges: Array<{ x: number; z: number; len: number; wid: number; yielding?: boolean }>;
  buoys: BuoyDef[];
  status: string;
  berths: BerthSnapshot[];
  gates: GateState[];
  police: { x: number; z: number; dir: 1 | -1; active: boolean; yielded: boolean } | null;
  alert: "gust" | "police" | null;
  occupied: 0 | 1 | null;
  combo: number;
}

export interface RadarProps {
  getData: () => RadarData;
  label: string;
}

const R_WORLD = 13.8;

/** Live 2D docking radar: ferry heading, twin berths (open / occupied), gates, buoys, barges and police launch. */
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
      const px = (wx: number) => cx + wx * k;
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

      // pier block (wings + back) at the top
      ctx.fillStyle = "rgba(150,225,205,0.42)";
      ctx.fillRect(px(-12.5), py(-19.5), px(-BERTH_OUTER) - px(-12.5), py(PIER_FRONT_Z) - py(-19.5));
      ctx.fillRect(px(BERTH_OUTER), py(-19.5), px(12.5) - px(BERTH_OUTER), py(PIER_FRONT_Z) - py(-19.5));
      ctx.fillRect(px(-BERTH_OUTER), py(SLOT_BACK_Z), BERTH_OUTER * 2 * k, py(-19.5) - py(SLOT_BACK_Z));

      // twin berth slots: colour by open / target / occupied
      for (const b of data.berths) {
        const x0 = b.x - BERTH_HALF_WIDTH;
        const w = BERTH_HALF_WIDTH * 2;
        const y0 = PIER_FRONT_Z - (SLOT_BACK_Z - PIER_FRONT_Z);
        const h = -y0;
        if (b.occupied) {
          ctx.fillStyle = "rgba(160,40,32,0.55)";
          ctx.fillRect(px(x0), py(y0), w * k, h * k);
          // the docked ferry blocking this berth
          ctx.fillStyle = "rgba(255,170,150,0.95)";
          ctx.strokeStyle = "rgba(60,10,5,0.9)";
          ctx.lineWidth = Math.max(1, s * 0.007);
          const fx = px(b.x);
          const fy = py(PIER_FRONT_Z + 2.1);
          ctx.fillRect(fx - 0.95 * k, fy, 1.9 * k, 4.2 * k);
          ctx.strokeRect(fx - 0.95 * k, fy, 1.9 * k, 4.2 * k);
        } else if (b.target) {
          ctx.fillStyle = data.status === "ok" ? "rgba(70,255,140,0.34)" : "rgba(255,208,80,0.28)";
          ctx.fillRect(px(x0), py(y0), w * k, h * k);
        } else {
          ctx.fillStyle = "rgba(255,208,80,0.12)";
          ctx.fillRect(px(x0), py(y0), w * k, h * k);
        }
        // berth number
        ctx.fillStyle = b.occupied ? "rgba(255,190,180,0.9)" : b.target ? "#b8ffd0" : "rgba(255,235,180,0.8)";
        ctx.font = `700 ${Math.max(8, s * 0.07)}px ui-monospace, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(b.index + 1), px(b.x), py(PIER_FRONT_Z - 0.6));
      }

      // berth approach zone of the target berth
      const target = data.berths.find((b) => b.target);
      const okCol = data.status === "ok";
      ctx.strokeStyle = okCol ? "rgba(90,255,150,0.95)" : data.status === "far" ? "rgba(255,208,80,0.85)" : "rgba(255,140,80,0.95)";
      ctx.lineWidth = Math.max(1.5, s * 0.012);
      ctx.setLineDash([s * 0.03, s * 0.025]);
      if (target) {
        ctx.strokeRect(px(target.x - BERTH_HALF_WIDTH), py(PIER_FRONT_Z + 0.4), BERTH_HALF_WIDTH * 2 * k, 5.2 * k);
      }
      ctx.setLineDash([]);

      // channel gates (rings) still to collect
      for (const gate of data.gates) {
        if (gate.collected) continue;
        const gx = px(gate.x);
        const gy = py(gate.z);
        const gr = Math.max(3, s * 0.045);
        ctx.beginPath();
        ctx.arc(gx, gy, gr, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(110,240,255,0.95)";
        ctx.lineWidth = Math.max(1.5, s * 0.014);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(gx, gy, gr * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,227,122,0.85)";
        ctx.fill();
      }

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
        ctx.fillStyle = b.yielding ? "rgba(255,240,150,0.98)" : "rgba(255,170,70,0.95)";
        ctx.strokeStyle = "rgba(60,25,5,0.8)";
        ctx.lineWidth = Math.max(1, s * 0.006);
        const bw = b.len * k;
        const bh = b.wid * k;
        ctx.fillRect(px(b.x) - bw / 2, py(b.z) - bh / 2, bw, bh);
        ctx.strokeRect(px(b.x) - bw / 2, py(b.z) - bh / 2, bw, bh);
      }
      // marine police launch
      if (data.police && data.police.active) {
        const p = data.police;
        const blink = Math.floor(now / 120) % 2 === 0;
        ctx.fillStyle = blink ? "#ff4d5e" : "#3f8cff";
        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = Math.max(1, s * 0.007);
        const pw = 2.6 * k;
        const ph = 1.0 * k;
        ctx.fillRect(px(p.x) - pw / 2, py(p.z) - ph / 2, pw, ph);
        ctx.strokeRect(px(p.x) - pw / 2, py(p.z) - ph / 2, pw, ph);
      }

      // ferry: view cone + hull triangle
      const fx = px(data.x);
      const fy = py(data.z);
      const hx = Math.sin(data.heading);
      const hz = Math.cos(data.heading);
      const ang = Math.atan2(hz, hx);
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

      // yellow warning flash for dynamic events (gust / police launch)
      if (data.alert) {
        const flash = 0.35 + 0.35 * Math.abs(Math.sin(now / 110));
        ctx.fillStyle = `rgba(255,214,60,${flash * 0.4})`;
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = `rgba(255,220,80,${0.55 + flash})`;
        ctx.lineWidth = Math.max(2, s * 0.03);
        ctx.strokeRect(0, 0, s, s);
        if (data.alert === "gust") {
          ctx.fillStyle = `rgba(255,232,120,${0.6 + flash})`;
          ctx.font = `800 ${Math.max(9, s * 0.09)}px ui-monospace, monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("⚠ GUST", cx, cy - R * 0.62);
        }
      }
      ctx.restore();

      // rim (turns yellow while an alert flashes)
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.strokeStyle = data.alert ? `rgba(255,220,90,${0.6 + 0.35 * Math.abs(Math.sin(now / 110))})` : "rgba(190,240,255,0.85)";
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
      canvas.dataset.berths = String(data.berths.length);
      canvas.dataset.gates = String(data.gates.filter((g) => !g.collected).length);
      canvas.dataset.occupied = data.occupied === null ? "none" : String(data.occupied);
      canvas.dataset.alert = data.alert ?? "none";
      canvas.dataset.combo = String(data.combo);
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
