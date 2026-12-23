import { defineShape } from '../core/define.ts';

/** A flat riveted steel plate: chamfered slab, inset groove, two rows of rivets, brushed and worn metal. */
export const rivetedPlate = defineShape({
  name: 'scuffed-riveted-plate',
  about: 'A flat chamfered steel plate with an inset frame groove and two rows of dome rivets.',
  params: { span: 0.92, h: 0.54, rivets: 5, wear: 0.6, seed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv) - vec2(p_span, p_h);
  float panel = max(max(a.x, a.y), (a.x + a.y + 0.085) * 0.7071);
  float wear = clamp(p_wear, 0.0, 1.0);
  float brush = vnoise(vec2(uv.x * 4.6 + p_seed * 1.3, uv.y * 46.0));
  float streak = vnoise(vec2(uv.x * 1.7 + p_seed * 0.7, uv.y * 9.0 + p_seed * 0.5));
  float mottle = fbm(vec2(uv.x * 3.2 + p_seed * 0.3, uv.y * 4.0 + p_seed * 0.8));
  // base brushed steel, lighter toward the top
  float lift = 0.38 + 0.38 * uv.y / max(p_h, 0.002);
  vec3 metal = mix(c0 * 0.48, c0 * 0.76, clamp(lift + 0.30 * (streak - 0.5), 0.0, 1.0));
  metal = mix(metal, c1, 0.16 + 0.20 * brush);
  // matte worn patches scattered over the face
  metal = mix(metal, c0 * 0.32, 0.26 * wear * smoothstep(0.42, 0.70, mottle));
  metal = mix(metal, c1, 0.14 * wear * smoothstep(0.54, 0.88, 1.0 - mottle));
  // dull scuff scratches across the face, opaque so flat themes keep them subtle
  vec2 qs = rot2(0.58) * (uv + vec2(p_seed * 0.137, p_seed * 0.071));
  float rws = 8.0;
  float rys = qs.y * rws;
  float ids = floor(rys);
  float hs = hash21(vec2(ids, p_seed * 4.1));
  float segs = vnoise(vec2(qs.x * 1.5 + hs * 9.0, ids * 1.3 + p_seed));
  float fs = abs(fract(rys) - 0.5);
  float mark = (1.0 - smoothstep(0.03, 0.13, fs)) * smoothstep(0.54, 0.80, segs);
  float smudge = (1.0 - smoothstep(0.025, 0.10, fs)) * smoothstep(0.52, 0.76, 1.0 - segs);
  metal = mix(metal, c1, 0.34 * wear * mark);
  metal = mix(metal, c0 * 0.36, 0.26 * wear * smudge);
  // inset frame groove and its inner lip
  vec2 s = a + 0.062;
  float inset = max(max(s.x, s.y), (s.x + s.y + 0.075) * 0.7071);
  float groove = stroke(inset, 0.0055);
  float innerLip = stroke(inset + 0.009, 0.0034);
  metal = mix(metal, c1 * 0.22, 0.72 * groove);
  metal = mix(metal, c2, 0.32 * innerLip);
  // bevelled rim catching light from the upper left
  float rim = 1.0 - smoothstep(0.0, 0.060, -panel);
  float litSide = clamp(0.52 - 0.32 * uv.x / max(p_span, 0.01) - 0.50 * uv.y / max(p_h, 0.01), 0.0, 1.0);
  metal = mix(metal, mix(c0 * 0.26, c2, 0.22 + 0.74 * litSide), 0.72 * rim);
  // rivets in two rows, evenly spaced with the end ones tucked in from the corners
  float edgeX = max(p_span - 0.145, 0.05);
  float n = max(p_rivets - 1.0, 1.0);
  float j = clamp(floor(((uv.x + edgeX) / (2.0 * edgeX)) * n + 0.5), 0.0, n);
  float rx = -edgeX + 2.0 * edgeX * j / n;
  float dx = uv.x - rx;
  float rowY = max(p_h - 0.098, 0.02);
  float dyT = uv.y - rowY;
  float dyB = uv.y + rowY;
  float rT = length(vec2(dx, dyT));
  float rB = length(vec2(dx, dyB));
  float isTop = step(rT, rB);
  float dy = mix(dyB, dyT, isTop);
  float rv = length(vec2(dx, dy));
  float rivetR = 0.052;
  float dome = fillw(rv - rivetR, 0.035);
  float seat = stroke(rv - rivetR - 0.007, 0.008);
  float shade = clamp(0.50 - 0.52 * dx / rivetR - 0.72 * dy / rivetR, 0.0, 1.0);
  vec3 rivet = mix(c0 * 0.24, c1, 0.22 + 0.66 * shade);
  float spark = 1.0 - smoothstep(0.0, 0.42, length(vec2(dx + 0.34 * rivetR, dy - 0.36 * rivetR)) / rivetR);
  rivet = mix(rivet, c2, 0.78 * spark);
  metal = mix(metal, c0 * 0.14, 0.80 * seat);
  metal = mix(metal, rivet, dome);
  // fine nicks and grain so the plate never looks flat-shaded
  float nick = fbm(vec2(uv.x * 23.0 + p_seed, uv.y * 19.0));
  metal *= 0.90 + 0.14 * nick;
  return vec4(inked(metal, panel * 2.2), fillw(panel, 0.16));
}`,
});

/** The scuffed highlight: a tilted bright band sweeping the plate, its edges torn by scuff scratches. */
export const plateSheen = defineShape({
  name: 'scuffed-plate-sheen',
  about: 'A tilted sheen band and crossing scuff scratches that flare as the band crosses the plate.',
  params: { span: 0.92, h: 0.54, tilt: 0.5, band: 0.24, travel: 0, wear: 0.6, seed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv) - vec2(p_span, p_h);
  float panel = max(max(a.x, a.y), (a.x + a.y + 0.085) * 0.7071);
  float wear = clamp(p_wear, 0.0, 1.0);
  // two crossing fields of long thin scratches
  vec2 q1 = rot2(0.58) * (uv + vec2(p_seed * 0.137, p_seed * 0.071));
  float rows1 = 9.0;
  float ry1 = q1.y * rows1;
  float id1 = floor(ry1);
  float h1 = hash21(vec2(id1, p_seed * 4.1));
  float hb1 = hash21(vec2(id1 + 2.3, p_seed * 1.9));
  float thick1 = 0.10 + 0.16 * h1;
  float fy1 = abs(fract(ry1) - 0.5);
  float seg1 = vnoise(vec2(q1.x * 1.7 + h1 * 9.0, id1 * 1.3 + p_seed));
  float d1 = max((fy1 - thick1) / rows1, (0.70 - seg1) * 0.045);
  float line1 = (1.0 - smoothstep(0.0, thick1, fy1)) * smoothstep(0.60, 0.80, seg1);
  vec2 q2 = rot2(-0.36) * (uv + vec2(p_seed * 0.053, p_seed * 0.181));
  float rows2 = 7.0;
  float ry2 = q2.y * rows2;
  float id2 = floor(ry2);
  float h2 = hash21(vec2(id2 + 7.0, p_seed * 2.7));
  float thick2 = 0.09 + 0.14 * h2;
  float fy2 = abs(fract(ry2) - 0.5);
  float seg2 = vnoise(vec2(q2.x * 1.5 + h2 * 7.0, id2 * 1.9 + p_seed * 2.0));
  float d2 = max((fy2 - thick2) / rows2, (0.68 - seg2) * 0.050);
  float line2 = (1.0 - smoothstep(0.0, thick2, fy2)) * smoothstep(0.58, 0.78, seg2);
  float scratch = max(line1 * (0.35 + 0.65 * hb1), line2 * (0.35 + 0.65 * h2));
  scratch *= 0.28 + 0.86 * wear;
  // the tilted sheen band with a slightly ragged edge
  float b = uv.x + p_tilt * uv.y - p_travel;
  float wob = 0.026 * (vnoise(vec2(uv.y * 6.5 + p_seed * 3.0, 1.7)) - 0.5) + 0.012 * sin(uv.y * 23.0 + p_seed * 2.0);
  float off = abs(b + wob);
  float width = max(p_band, 0.02);
  float edge = 1.0 - smoothstep(width * 0.22, width, off);
  float core = 1.0 - smoothstep(0.0, width * 0.40, off);
  float rough = fbm(vec2(uv.x * 7.0 + p_seed * 0.4, uv.y * 11.0 + p_seed * 0.2));
  float rough2 = vnoise(vec2(uv.x * 3.0, uv.y * 32.0 + p_seed));
  float wearAmt = 0.22 + 0.50 * wear;
  float rag = mix(1.0, 0.42 + 0.90 * rough + 0.16 * rough2, wearAmt);
  float hot = edge * clamp(rag, 0.0, 1.0);
  float centre = core * clamp(mix(0.85, 0.34 + 0.94 * rough, wearAmt * 0.6), 0.0, 1.0);
  float glint = scratch * (0.10 + 1.50 * hot);
  // coverage: inside the plate and either in the band or on a scratch
  float dBand = off - width;
  float dScr = max(min(d1, d2), off - width * 1.22);
  float hard = fillw(max(panel, min(dBand, dScr)), 0.10);
  float softBand = (1.0 - smoothstep(width * 0.35, width, off)) * fillw(panel, 0.15);
  float softScr = fillw(max(panel, dScr), 0.05);
  float alpha = EDGE > 0.2 ? max(softBand, softScr) : hard;
  // primary at the band edges, accent through the body, core on the hot line and scratch glints
  vec3 col = mix(c1, c0, clamp(hot * 1.05, 0.0, 1.0));
  col = mix(col, c2, clamp(centre * 0.88 + glint * 0.55, 0.0, 1.0));
  col = mix(col, c2, 0.40 * scratch * (1.0 - hot) * wear);
  return vec4(col, alpha);
}`,
});

/** The flask: a rounded flat-bottomed bottle with a shoulder, neck and rolled lip; its mouth is a dark bore. */
export const bottleFlask = defineShape({
  name: 'scuffed-bottle-flask',
  about: 'A dim metal flask silhouette with rounded shoulders, a narrow neck and a dark open mouth.',
  params: { x: 0.36, bot: -0.48, top: 0.49, neck: 0.105, seed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float H = max(p_top - p_bot, 0.05);
  float cx = uv.x - p_x;
  float cy = uv.y - p_bot;
  float bw = p_neck * 2.35;
  // rounded body
  float rb = 0.065;
  vec2 bq = vec2(abs(cx) - (bw - rb), abs(cy - 0.30 * H) - (0.30 * H - rb));
  float body = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - rb;
  // tapered shoulder
  float sy = clamp((cy - 0.52 * H) / (0.24 * H), 0.0, 1.0);
  float sw = mix(bw, p_neck, smoothstep(0.0, 1.0, sy));
  float shoulder = max(abs(cx) - sw, max(0.50 * H - cy, cy - 0.78 * H));
  // straight neck
  float neckD = max(abs(cx) - p_neck, max(0.72 * H - cy, cy - 0.94 * H));
  // rolled lip
  float lipD = length(vec2(cx, (cy - 0.945 * H) * 2.6)) - (p_neck + 0.036);
  float d = min(body, min(shoulder, min(neckD, lipD)));
  float t = clamp(cy / H, 0.0, 1.0);
  float xr = cx / max(bw, 0.001);
  float shade = clamp(0.50 - 0.52 * xr + 0.18 * smoothstep(0.25, 1.0, t), 0.0, 1.0);
  vec3 col = mix(c0 * 0.32, c0 * 0.76, shade);
  // soft vertical highlight down the body
  float strip = (1.0 - smoothstep(0.015, 0.055, abs(xr + 0.46))) * smoothstep(0.08, 0.24, t) * (1.0 - smoothstep(0.44, 0.58, t));
  col = mix(col, c1, 0.58 * strip);
  col = mix(col, c1, 0.32 * smoothstep(0.62, 0.9, t));
  // seam band around the shoulder base
  float seam = stroke(cy - 0.545 * H, 0.008);
  col = mix(col, c0 * 0.24, 0.78 * seam);
  // lip and dark bore
  float lipSel = fillw(lipD, 0.06);
  col = mix(col, mix(c0 * 0.45, c1, 0.55), 0.72 * lipSel);
  float bore = length(vec2(cx, (cy - 0.945 * H) * 2.55)) - p_neck * 0.72;
  col = mix(col, c0 * 0.2, fillw(bore, 0.07));
  float lipAng = atan((cy - 0.945 * H) * 2.55, cx + 0.0001);
  float lipGlint = lipSel * pow(0.5 + 0.5 * cos(lipAng + 2.3), 6.0);
  col = mix(col, c2, 0.78 * lipGlint);
  float bg = 1.0 - smoothstep(0.0, 0.085, length(vec2((cx + 0.48 * bw) * 1.1, (cy - 0.36 * H) * 2.4)));
  col = mix(col, c2, 0.52 * bg);
  return vec4(inked(col, d * 2.0), fillw(d, 0.14));
}`,
});

/** The metallic seal: a fluted collar that cinches onto the flask mouth and floods it with bright metal. */
export const mouthSeal = defineShape({
  name: 'scuffed-mouth-seal',
  about: 'A wobbling collar of bright metal that tightens around a bottle mouth and floods the opening.',
  params: { x: 0.36, mouth: 0.432, neck: 0.105, gauge: 0.045, draw: 0, flood: 0, lobes: 5, flow: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_x, p_mouth);
  vec2 e = vec2(q.x, q.y * 2.8);
  float a = atan(e.y, e.x + 0.0001);
  float loose = 1.0 - clamp(p_draw, 0.0, 1.0);
  float r = mix(p_neck + 0.155, p_neck + 0.045, p_draw);
  float wave = sin(p_lobes * a + p_flow) + 0.5 * sin(2.0 * a - p_flow * 1.3);
  float bend = wave * loose * 0.038;
  float gauge = p_gauge * (0.70 + loose * (0.34 + 0.26 * wave));
  float rad = length(e);
  float grad = length(vec2(cos(a), 2.8 * sin(a)));
  float off = (rad - r - bend) / max(grad, 0.001);
  float shell = abs(off) - gauge;
  // cap that spreads over the bore as the seal locks
  float capR = p_neck + 0.002;
  float capOn = step(0.002, p_flood);
  float cap = rad - capR * clamp(p_flood, 0.0, 1.0) + (1.0 - capOn) * 2.0;
  float d = min(shell, cap);
  float band = clamp(off / max(gauge, 0.002), -1.0, 1.0);
  // metallic sweep around the collar
  float phi = 4.0 * a + p_flow;
  float sheen = 0.5 + 0.5 * sin(phi + 1.2 * band);
  float hot = pow(0.5 + 0.5 * sin(phi + 0.7), 5.0);
  vec3 metal = mix(c0 * 0.34, c1, 0.16 + 0.64 * sheen);
  metal = mix(metal, c2, 0.50 * hot + 0.28 * smoothstep(0.35, 1.0, band));
  metal = mix(metal, c0 * 0.25, 0.55 * smoothstep(0.10, 0.30, -band));
  // bright bead along the outer edge
  float bead = 1.0 - smoothstep(0.0, 0.35, abs(band - 0.45));
  metal = mix(metal, c2, 0.34 * bead * (0.4 + 0.6 * sheen));
  // rippled cap lid
  float onCap = step(cap, shell + 0.001);
  float rn = rad / max(capR, 0.001);
  float lidWave = 0.5 + 0.5 * cos(12.0 * q.x / max(p_neck, 0.02) + p_flow + 4.0 * e.y / max(p_neck, 0.02));
  vec3 lid = mix(c1, c2, 0.22 + 0.48 * lidWave * clamp(p_flood, 0.0, 1.0));
  lid = mix(lid, c0 * 0.28, 0.42 * smoothstep(0.72, 1.0, rn));
  float glint = 1.0 - smoothstep(0.0, 0.42, length((q - vec2(-0.30 * p_neck, 0.10 * p_neck)) / max(p_neck, 0.02) * vec2(1.0, 2.2)));
  lid = mix(lid, c2, 0.58 * glint * clamp(p_flood, 0.1, 1.0));
  metal = mix(metal, lid, onCap);
  return vec4(inked(metal, d * 2.6), fillw(d, 0.16));
}`,
});
