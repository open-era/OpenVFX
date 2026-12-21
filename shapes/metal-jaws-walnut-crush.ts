// Shapes for destruction.metal-jaws-walnut-crush: two chunky serrated steel jaws sliding in from the sides and a
// wrinkled walnut shell that squashes and splits with bright fissures as the jaws close on it.
import { defineShape } from '../core/define.ts';

/** Pair of matching heavy steel crusher jaws with three big wedge teeth each, a thicker back flange and bolts. */
export const metalJaws = defineShape({
  name: 'metal-jaws',
  about: 'Two opposing heavy steel crusher jaws with three serrated wedge teeth each, a back flange and a brushed metal sheen.',
  params: {
    gape: 1,
    grain: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float g = clamp(p_gape, 0.0, 1.25);
  float ax = abs(uv.x);
  float tip = 0.06 + 0.30 * g;
  float innerBase = tip + 0.16;
  float outer = innerBase + 0.36;

  // Main jaw block: a rounded plate with the facing edge on the inside.
  vec2 mq = vec2(ax - (innerBase + outer) * 0.5, uv.y);
  vec2 mh = vec2(0.18, 0.42);
  vec2 mr = abs(mq) - mh + 0.07;
  float dMain = length(max(mr, 0.0)) + min(max(mr.x, mr.y), 0.0) - 0.07;

  // Thicker back flange giving the jaw a stepped, heavy press profile.
  vec2 fq = vec2(ax - (innerBase + 0.24 + min(outer + 0.02, 0.95)) * 0.5, uv.y);
  vec2 fh = vec2(max(0.02, (min(outer + 0.02, 0.95) - innerBase - 0.24) * 0.5), 0.52);
  vec2 fr = abs(fq) - fh + 0.08;
  float dFlange = length(max(fr, 0.0)) + min(max(fr.x, fr.y), 0.0) - 0.08;
  float dBody = min(dMain, dFlange);

  // Three big inward wedge teeth along the facing edge.
  float pitch = 0.28;
  float f = abs(fract(uv.y / pitch + 0.5) - 0.5);
  float tri = clamp(1.0 - f * 2.0, 0.0, 1.0);
  float toothX = innerBase - 0.16 * tri;
  float dTooth = max(max(toothX - ax, ax - innerBase), abs(uv.y) - 0.43);
  float d = min(dBody, dTooth);

  // Top-lit steel, brushed grain, bright bevel edges and darker tooth roots.
  float yn = clamp(uv.y / 0.52, -1.0, 1.0);
  float lit = 0.5 + 0.5 * yn;
  float brush = vnoise(vec2(ax * 24.0 + p_grain * 9.0, uv.y * 3.2 + p_grain * 5.0));
  float rim = smoothstep(0.80, 0.99, abs(yn));
  float toothMask = step(ax, innerBase + 0.001) * step(-0.43, uv.y) * step(uv.y, 0.43);
  float toothRoot = (1.0 - tri) * toothMask;

  vec3 col = mix(c1 * 0.76, c0, 0.26 + 0.74 * lit);
  col = mix(col, c2, 0.40 * rim + 0.26 * toothMask * (0.35 + 0.65 * tri));
  col = mix(col, c1 * 0.48, 0.60 * toothRoot);
  col *= 0.88 + 0.20 * brush;

  // Bolt head on the back flange.
  vec2 bc = vec2(innerBase + 0.30, 0.0);
  float rv = length(vec2(ax, uv.y) - bc);
  float boltRing = 1.0 - smoothstep(0.055, 0.095, rv);
  float boltCore = 1.0 - smoothstep(0.0, 0.050, rv);

  // Watered-steel bands across the plate.
  float bands = 0.5 + 0.5 * sin(uv.y * 17.0 + p_grain * 6.0 + ax * 4.0);
  col *= 0.94 + 0.10 * bands;
  col = mix(col, c1 * 0.40, boltRing * (1.0 - boltCore) * 0.85);
  col = mix(col, c2, boltCore * 0.72);

  float body = fillw(d, 0.45);
  float haloA = EDGE * 0.20 * halo(max(d, 0.0), 0.10)
    * (1.0 - smoothstep(0.86, 0.99, max(ax, abs(uv.y))));
  float a = max(body, haloA);
  vec3 finalCol = mix(c2, inked(col, d), clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/** Rounded wrinkled walnut shell with pointed ends, a raised seam and jagged fissures driven by squeeze pressure. */
export const walnutShell = defineShape({
  name: 'walnut-shell',
  about: 'A bumpy wrinkled walnut shell with pointed ends, a raised seam and glowing jagged cracks that spread as it is squeezed.',
  params: {
    crack: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float cr = clamp(p_crack, 0.0, 1.0);
  vec2 p = uv;
  float ang = atan(p.y, p.x);
  float wob = 0.034 * sin(ang * 4.0 + 0.5) + 0.020 * sin(ang * 7.0 - 0.9);
  float rr = length(p * vec2(1.02, 1.06));
  float d = rr - (0.90 + wob);
  // small pointed tips at the top and bottom of the shell
  float dTop = length((p - vec2(0.0, 0.84)) * vec2(2.4, 1.0)) - 0.10;
  float dBot = length((p + vec2(0.0, 0.84)) * vec2(2.4, 1.0)) - 0.09;
  d = min(d, min(dTop, dBot));

  // Raised seam down the middle, groove edges and lobed wrinkles.
  float seamX = p.x + 0.05 * sin(p.y * 5.5 + 0.4);
  float seam = 1.0 - smoothstep(0.0, 0.050, abs(seamX));
  float seamEdge = smoothstep(0.03, 0.08, abs(seamX)) * (1.0 - smoothstep(0.08, 0.16, abs(seamX)));
  float wr = vnoise(p * 7.0 + vec2(1.7, 3.1));
  float wr2 = vnoise(p * 13.0 + vec2(4.2, 0.7) + wr * 2.0);
  float groove = 0.5 + 0.5 * sin((p.y * 5.0 + abs(p.x) * 3.0) * 9.0 + wr * 6.0);
  float lit = clamp(0.55 + 0.45 * p.y, 0.0, 1.0);
  float rimEdge = smoothstep(0.62, 0.98, length(p * vec2(1.0, 0.96)));

  vec3 col = mix(c1 * 0.64, c0, 0.22 + 0.62 * lit);
  col *= 0.70 + 0.30 * wr + 0.12 * groove + 0.10 * wr2;
  col = mix(col, c0, seam * (0.35 + 0.30 * lit));
  col *= 1.0 - 0.34 * seamEdge;
  col *= 1.0 - 0.26 * rimEdge;
  col = mix(col, c2, 0.18 * smoothstep(0.35, 0.85, p.y) * (1.0 - rimEdge));

  // Jagged fissures radiating from the squeeze centre, with dark split edges and a bright core.
  float crackOn = step(0.02, cr);
  float crack = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float a = fi * 1.0471976 + 0.35 + (hash21(vec2(fi, 4.2)) - 0.5) * 0.35;
    vec2 dir = vec2(cos(a), sin(a));
    vec2 perp = vec2(-dir.y, dir.x);
    float along = dot(p, dir);
    float off = dot(p, perp) + 0.040 * sin(along * 15.0 + fi * 2.3);
    float len = max(0.06, 0.95 * cr * (0.68 + 0.32 * hash21(vec2(fi, 9.1))));
    float line = (1.0 - smoothstep(0.0, 0.060, abs(off)))
      * step(0.0, along) * (1.0 - smoothstep(len * 0.60, len, along));
    crack = max(crack, line * crackOn);
  }
  float web = (1.0 - smoothstep(0.0, 0.21 * cr + 0.001, length(p))) * step(0.10, cr);
  crack = max(crack, web);

  col = mix(col, c1 * 0.28, crack * 0.90);
  col = mix(col, c2, smoothstep(0.42, 0.95, crack) * 0.78);

  float body = fillw(d, 0.45);
  float haloA = EDGE * 0.20 * halo(max(d, 0.0), 0.10)
    * (1.0 - smoothstep(0.86, 0.99, length(uv)));
  float a = max(body, haloA);
  vec3 finalCol = mix(c2, inked(col, d), clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});
