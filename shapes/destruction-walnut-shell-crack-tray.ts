// Shapes for destruction.walnut-shell-crack-tray: a flat grey market stone tray, an open burlap sack mouth
// pouring from above, and a bumpy growing heap of wrinkled walnuts with scattered rolled nuts on the stone.
import { defineShape } from '../core/define.ts';

/** Flat bevelled grey market stone tray with subtle slate grain and chalk rim trim. */
export const walnutStoneTray = defineShape({
  name: 'walnut-stone-tray',
  about: 'A flat chamfered grey market-stall stone tray with bevelled front edge and subtle mineral grain.',
  params: {
    open: 1,
  },
  glsl: `
float sdTrayBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.001) return vec4(0.0);

  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float halfW = (ASPECT - 0.28) * op;
  float halfH = 0.72 * op;
  float dSlab = sdTrayBox(p, vec2(max(halfW, 0.05), max(halfH, 0.05)), 0.16 * op);
  float body = fillw(dSlab, 0.45);

  // Subtle grey-stone mineral grain derived from c0 (secondary) without hardcoded colours.
  float grain = fbm(p * 3.8 + vec2(2.1, 4.7));
  float lum = c0.r * 0.2126 + c0.g * 0.7152 + c0.b * 0.0722;
  vec3 stoneTone = mix(c0, vec3(max(lum, 0.28)), 0.40);
  float bevelY = smoothstep(-halfH, halfH, p.y);
  vec3 slabCol = stoneTone * (0.48 + 0.24 * bevelY + 0.16 * grain);

  // Crisp bevelled outer lip & stall chalk border in c1 (accent) and warm dust sheen in c2 (primary).
  float dLip = abs(dSlab + 0.075 * op) - 0.036 * op;
  float lip = fillw(dLip, 0.30) * body;
  float centerWear = (1.0 - smoothstep(0.0, max(halfW * 0.65, 0.1), length(p * vec2(0.7, 1.2)))) * body;

  vec3 col = mix(slabCol, mix(stoneTone, c2, 0.40), centerWear * 0.32);
  col = mix(col, c1, lip * 0.75);

  float haloA = EDGE * 0.22 * op * halo(max(dSlab, 0.0), 0.11)
    * (1.0 - smoothstep(0.86, 0.98, abs(uv.x)))
    * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));
  float a = max(body * (EDGE < 0.2 ? 1.0 : 0.92), haloA);
  vec3 finalCol = mix(c1, inked(col, dSlab), clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/** Coarse open burlap sack mouth tipped downward over the tray to pour walnuts. */
export const walnutSackMouth = defineShape({
  name: 'walnut-sack-mouth',
  about: 'A tilted woven burlap sack cuff and open drawstring mouth pouring nuts downward.',
  params: {
    open: 1,
    tip: 0.4,
  },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.001) return vec4(0.0);

  vec2 q = uv / max(op, 0.08);
  // Tilted open sack body (wider at top-left, cinched at collar, flared open lip at bottom).
  float ang = -0.22 - 0.20 * clamp(p_tip, 0.0, 1.0);
  vec2 p = rot2(ang) * q;

  // Tapered burlap body from y = -0.36 (open mouth) up to y = +0.60 (sack shoulder).
  float yn = clamp((p.y + 0.36) / 0.96, 0.0, 1.0);
  float cinch = 1.0 - 0.22 * exp(-pow(abs((yn - 0.34) * 5.0), 2.0));
  float halfW = (0.45 + 0.25 * yn) * cinch;
  float dBody = max(abs(p.x) - halfW, max(p.y - 0.60, -0.36 - p.y)) - 0.06;

  // Dark gaping oval sack mouth opening at bottom lip y = -0.35.
  float dMouth = length((p - vec2(0.0, -0.35)) * vec2(1.0, 2.3)) - 0.45;
  float dAll = min(dBody, dMouth);
  float body = fillw(dAll * op, 0.40);
  float inMouth = fillw(dMouth * op, 0.30);

  // Burlap weave texture + twine cinch cord across the sack neck.
  float weave = 0.5 + 0.5 * sin(p.x * 44.0) * sin(p.y * 44.0);
  float dCord = max(abs(p.y - (-0.04)) - 0.05, abs(p.x) - halfW * 1.04);
  float cord = fillw(dCord * op, 0.25) * body;

  // Woven sack in vivid c0 (accent), twine cord & cuff highlight in c1 (core), deep mouth rim in c2 (primary).
  vec3 sackCol = c0 * (0.62 + 0.26 * (1.0 - abs(p.x) / max(halfW, 0.1)) + 0.14 * weave);
  vec3 mouthCol = mix(c2 * 0.36, c2 * 0.72, smoothstep(-0.45, 0.0, dMouth));
  vec3 col = mix(sackCol, mouthCol, inMouth * 0.85);
  col = mix(col, c1, cord * 0.90);

  float haloA = EDGE * 0.24 * op * halo(max(dAll * op, 0.0), 0.11)
    * (1.0 - smoothstep(0.84, 0.96, length(uv)));
  float a = max(body, haloA);
  vec3 finalCol = mix(c0, inked(col, dAll * op), clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/** Growing bumpy mound of chunky wrinkled walnuts sitting on the stone tray, plus settled outer nuts. */
export const walnutMoundHeap = defineShape({
  name: 'walnut-mound-heap',
  about: 'A bumpy mound of chunky oval walnuts growing on a stone tray with settled nuts flanking its base.',
  params: {
    fill: 1,
    height: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float fl = clamp(p_fill, 0.0, 1.0);
  if (fl <= 0.001) return vec4(0.0);

  // Base sits at y = -0.62 inside the quad; mound rises smoothly as fill grows from 0 to 1.
  vec2 q = uv - vec2(0.0, -0.62);
  float w = 0.74 * (0.35 + 0.65 * sqrt(fl));
  float h = clamp(0.86 * p_height, 0.34, 1.24) * fl;
  float nx = clamp(q.x / max(w, 0.05), -1.4, 1.4);

  // Organic bumpy dome silhouette sculpted by stacked chunky walnut humps along the crest.
  float domeY = h * max(0.0, 1.0 - nx * nx);
  float bumps = 0.068 * (0.5 + 0.5 * cos(q.x * 18.0 + 0.5)) * (1.0 - 0.45 * nx * nx) * fl;
  float crestY = domeY + bumps;
  float baseY = -0.06 * (1.0 - 0.6 * nx * nx);

  float dTop = q.y - crestY;
  float dBot = baseY - q.y;
  float dSide = abs(q.x) - w;
  float dHeap = max(max(dTop, dBot), dSide);

  // Chunky individual wrinkled walnuts packed inside the pile (staggered jittered ovals, each tilted slightly).
  vec2 grid = q * vec2(4.8, 5.8);
  vec2 id = floor(grid);
  grid.x += mod(id.y, 2.0) * 0.5;
  id = floor(grid);
  vec2 jitter = (vec2(hash21(id + 1.3), hash21(id + 7.1)) - 0.5) * 0.24;
  float tilt = (hash21(id + 3.9) - 0.5) * 1.1;
  vec2 cell = rot2(tilt) * (fract(grid) - 0.5 - jitter);
  float nutR = length(cell * vec2(1.0, 1.18));
  float nutShade = clamp(1.0 - nutR * 1.48, 0.0, 1.0);
  float seam = 1.0 - smoothstep(0.0, 0.13, abs(cell.x));
  float wrinkle = vnoise(q * 18.0 + vec2(1.7, 3.3));

  float body = fillw(dHeap, 0.40);
  float yn = clamp(q.y / max(h, 0.05), 0.0, 1.0);
  float shade = (0.46 + 0.46 * nutShade + 0.14 * wrinkle) * (0.74 + 0.32 * yn);
  if (EDGE < 0.2) {
    shade = 0.54 + 0.46 * step(0.28, nutShade);
  }
  // Main walnut shells in c0 (primary), subtle raised shell seams in c1 (core), warm crest highlights in c2 (accent).
  vec3 col = c0 * shade;
  col = mix(col, c2, smoothstep(0.50, 0.94, yn) * 0.40 + smoothstep(0.52, 0.84, nutShade) * 0.24);
  col = mix(col, c1, seam * nutShade * (EDGE < 0.2 ? 0.38 : 0.48));

  float haloA = EDGE * 0.26 * fl * halo(max(dHeap, 0.0), 0.09)
    * (1.0 - smoothstep(0.84, 0.96, length(uv)));
  float a = max(body, haloA);
  vec3 finalCol = mix(c2, inked(col, dHeap), clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});
