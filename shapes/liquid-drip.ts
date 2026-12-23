// Shapes for a slow ceiling liquid drip: a smooth-min pendant drop that swells, stretches and snaps off,
// a falling glossy teardrop, a tiny impact crown splash, and a thin elliptical floor ripple ring.
import { defineShape } from '../core/define.ts';

/**
 * The swelling, stretching and snapping pendant drop hanging below the ceiling origin (top of quad = y = 0).
 * Uses a polynomial smooth-minimum metaball bridge between the ceiling meniscus and the descending bulb so the
 * liquid neck thins organically before snapping cleanly away.
 */
export const dripPendant = defineShape({
  name: 'drip-pendant',
  about:
    'A glossy liquid drop swelling from a ceiling meniscus, stretching a thin catenoid neck and recoiling after pinch-off.',
  params: {
    /** Swell progress 0..1 of the bulb radius. */
    swell: 0.5,
    /** Vertical stretch / descent of the bulb before snap, 0..1. */
    stretch: 0,
    /** Neck bridge thickness 0..1 (drops to 0 at pinch-off so the bulb separates cleanly). */
    neck: 1,
    /** Viscosity 0..1: higher values pull a longer, thicker liquid filament before snapping. */
    visc: 0.45,
    /** Specular sheen multiplier. */
    gloss: 1,
    /** 1 = opaque flat-theme drawing (toon/pixel), 0 = soft glowing drawing. */
    solid: 0,
  },
  glsl: `
float ldSmin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 1e-4);
  return min(a, b) - h * h * k * 0.25;
}

float ldSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_swell < 0.01) return vec4(0.0);

  float uvPx = max(length(fwidth(uv)) * 0.55, 0.002);
  // Top edge of the meniscus sits near uv.y = 0.78 (mapped to world y = 0 by the effect's quad placement).
  float topY = 0.78;

  // Flat ceiling meniscus cap clinging to topY.
  float capW = (0.34 + 0.16 * p_swell) * (0.72 + 0.28 * p_neck);
  float capH = 0.11 + 0.09 * p_swell;
  vec2 cp = vec2(uv.x / max(capW, 0.05), (uv.y - topY) / max(capH, 0.05));
  float dCap = (length(cp) - 1.0) * min(capW, capH);

  // Hanging bulb swells plump then pulls downward along -y as stretch increases.
  float bulbR = (0.11 + 0.30 * p_swell) * (0.35 + 0.65 * p_neck);
  float hang = 0.06 + 0.15 * p_swell + p_stretch * (0.58 + 0.34 * p_visc);
  float bulbY = topY - hang;
  float elong = 1.0 + 0.32 * p_stretch * (0.7 + 0.5 * p_visc);
  vec2 bp = vec2(uv.x, (uv.y - bulbY) / elong);
  float dBulb = (length(bp) - bulbR) * 0.92;

  // Slender liquid thread bridging ceiling cap and bulb during stretch.
  float threadW = bulbR * (0.20 + 0.24 * p_visc) * (1.0 - 0.62 * p_stretch) * p_neck;
  float dThread = ldSeg(uv, vec2(0.0, topY), vec2(0.0, bulbY)) - max(threadW, 0.004);

  // Smooth catenoid blend when connected (p_neck > 0); cleanly separates to ceiling bead only after snap (p_neck = 0).
  float kBlend = (0.15 + 0.14 * p_visc) * p_neck;
  float dDrop = ldSmin(dCap, dBulb, kBlend);
  dDrop = ldSmin(dDrop, dThread, 0.08 * p_neck);
  float d = mix(dCap, dDrop, step(0.02, p_neck));

  // Slice flat along the ceiling line topY so the drop clings neatly to the surface above.
  d = max(d, uv.y - topY);

  float body = PIXEL > 0.0 ? step(d, 0.0)
             : (S > 0.5 ? 1.0 - smoothstep(-uvPx, uvPx, d) : fillw(d, 0.35));

  // Glossy liquid shading: deeper c2 near lower rim, vibrant c0 body, bright curved c1 specular glint on upper-left.
  float shade = clamp((uv.y - (bulbY - bulbR * elong)) / max(2.0 * bulbR * elong, 0.1), 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.08, 0.56, shade));
  col = mix(col, c1, 0.75 * smoothstep(0.42, 0.82, shade));

  // Inner bright refraction glow near the bottom belly of the hanging drop.
  float bellyD = length((uv - vec2(0.04 * bulbR, bulbY - 0.30 * bulbR * elong)) / max(bulbR * 0.55, 0.03));
  float belly = (1.0 - smoothstep(0.1, 1.0, bellyD)) * (1.0 - 0.55 * S) * 0.48 * p_gloss;

  // Crisp specular highlight droplet on the upper-left side of the bulb.
  vec2 hp = (uv - vec2(-0.34 * bulbR, bulbY + 0.18 * bulbR * elong)) / max(vec2(0.22, 0.36) * bulbR * (0.75 + 0.25 * p_gloss), vec2(0.02));
  float hd = length(hp) - 1.0;
  float spec = (PIXEL > 0.0 ? step(hd, 0.0) : 1.0 - smoothstep(-0.35, 0.25, hd)) * clamp(0.70 * p_gloss, 0.0, 1.0);
  col = mix(col, c1, clamp(belly + spec * 0.92, 0.0, 1.0));

  // Crisp ink outline in toon/pixel themes.
  col = inked(col, d);

  // Subtle wet halo on glowing themes, fading cleanly before quad edges.
  float quadFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloA = (1.0 - S) * EDGE * 0.48 * halo(max(d, 0.0), 0.15) * quadFade;

  return vec4(col, max(body, haloA));
}`,
});

/**
 * The falling teardrop accelerating from ceiling pinch-off down to the floor line.
 * Elongates smoothly with speed and clips cleanly as it enters the floor surface.
 */
export const dripDrop = defineShape({
  name: 'drip-drop',
  about: 'A glossy falling liquid teardrop with a pointed tail, specular highlight and clean floor entry clip.',
  params: {
    /** Teardrop width scale inside quad. */
    radius: 0.42,
    /** Elongation from round drop (1) to fast falling teardrop (2.2). */
    stretch: 1.5,
    /** Floor clip plane in uv.y (-1.5 = no clip, rising toward +1 as the drop enters the floor). */
    clipY: -1.5,
    /** Specular sheen multiplier. */
    gloss: 1,
    /** 1 = opaque flat-theme drawing (toon/pixel), 0 = soft glowing drawing. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_radius < 0.01) return vec4(0.0);

  float uvPx = max(length(fwidth(uv)) * 0.55, 0.002);
  float R = p_radius;
  float el = max(1.0, p_stretch);

  // Classic teardrop SDF: plump bottom belly tapering upward into a pointed tail.
  float cy = -0.16 * R * el;
  float ty = clamp((uv.y - cy) / max(R * el * 1.15, 0.05), 0.0, 1.0);
  float pinch = mix(1.0, 0.14, ty * ty);
  vec2 q = vec2(uv.x / max(pinch, 0.12), (uv.y - cy) / (el * 0.72));
  float d = (length(q) - R) * min(pinch, 0.85);

  // Cleanly clip the bottom as the drop enters the floor surface (y < clipY).
  d = max(d, p_clipY - uv.y);

  float body = PIXEL > 0.0 ? step(d, 0.0)
             : (S > 0.5 ? 1.0 - smoothstep(-uvPx, uvPx, d) : fillw(d, 0.35));

  float shade = clamp((uv.y - (cy - R * el * 0.7)) / max(R * el * 1.6, 0.1), 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.08, 0.56, shade));
  col = mix(col, c1, 0.75 * smoothstep(0.42, 0.82, shade));

  // Specular highlight on upper-left of the falling belly.
  vec2 hp = (uv - vec2(-0.30 * R, cy + 0.12 * R * el)) / max(vec2(0.22, 0.38) * R * (0.75 + 0.25 * p_gloss), vec2(0.02));
  float hd = length(hp) - 1.0;
  float spec = (PIXEL > 0.0 ? step(hd, 0.0) : 1.0 - smoothstep(-0.35, 0.25, hd)) * clamp(0.74 * p_gloss, 0.0, 1.0);
  col = mix(col, c1, clamp(spec * 0.92 + (1.0 - S) * 0.28 * (1.0 - shade) * p_gloss, 0.0, 1.0));

  col = inked(col, d);

  float quadFade = 1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloA = (1.0 - S) * EDGE * 0.52 * halo(max(d, 0.0), 0.17) * quadFade;

  return vec4(col, max(body, haloA));
}`,
});

/**
 * A tiny impact crown splash popping upward at the floor line: flaring liquid prongs and a brief central rebound jet.
 */
export const dripCrown = defineShape({
  name: 'drip-crown',
  about: 'A tiny liquid crown splash of flaring upward spikes and a brief central rebound bead on impact.',
  params: {
    /** Progress 0..1 over the crown splash life. */
    progress: 0.3,
    /** Overall scale inside quad. */
    scale: 1,
    /** Specular brightness multiplier. */
    gloss: 1,
    /** 1 = opaque flat-theme drawing (toon/pixel), 0 = soft glowing drawing. */
    solid: 0,
  },
  glsl: `
float dcSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float u = clamp(p_progress, 0.0, 1.0);
  if (u <= 0.005 || u >= 0.995 || p_scale < 0.01) return vec4(0.0);

  float uvPx = max(length(fwidth(uv)) * 0.55, 0.002);
  // Floor baseline sits at uv.y = -0.68 so the crown rises cleanly upward into the quad.
  vec2 p = vec2(uv.x, uv.y + 0.68) / max(p_scale, 0.1);

  // Rise quickly then open outward and shrink cleanly to 0 (no ghosts in toon/pixel).
  float open = 1.0 - (1.0 - u) * (1.0 - u);
  float rise = sin(min(1.0, u * 1.15) * 3.14159265);
  float thin = max(0.0, 1.0 - smoothstep(0.45, 0.94, u));
  if (thin < 0.02) return vec4(0.0);

  // Five symmetric flaring crown prongs rising from a tiny liquid impact cup.
  float d = 10.0;
  float baseW = 0.28 + 0.38 * open;
  float cupH = 0.28 * rise;
  float wBase = 0.068 * thin;
  d = min(d, dcSeg(p, vec2(-baseW * 0.55, 0.03), vec2(baseW * 0.55, 0.03)) - wBase);

  for (int i = 0; i < 5; i++) {
    float fi = (float(i) - 2.0) * 0.5; // -1, -0.5, 0, 0.5, 1
    float bx = fi * baseW * 0.62;
    float tx = fi * (baseW * 1.42);
    float ty = (0.54 + 0.28 * (1.0 - abs(fi))) * rise;
    float wProng = max((0.064 - 0.015 * abs(fi)) * thin, PIXEL * 0.48);
    float dP = dcSeg(p, vec2(bx, 0.0), vec2(tx, ty)) - wProng;
    float dTip = length(p - vec2(tx, ty + 0.045 * open)) - wProng * 1.38;
    d = min(d, min(dP, dTip));
  }

  // Central Worthington rebound jet popping up slightly after the crown opens.
  float jetU = clamp((u - 0.14) / 0.72, 0.0, 1.0);
  float jetH = sin(jetU * 3.14159265) * 0.80;
  float jetW = 0.078 * sin(jetU * 3.14159265);
  float dJet = jetW > 0.01 ? (dcSeg(p, vec2(0.0, 0.0), vec2(0.0, jetH)) - jetW) : 10.0;
  d = min(d, dJet);

  // Keep cleanly above the floor baseline.
  d = max(d, -p.y);

  float body = PIXEL > 0.0 ? step(d, 0.0)
             : (S > 0.5 ? 1.0 - smoothstep(-uvPx, uvPx, d) : fillw(d, 0.28));

  float tipBright = clamp(p.y / max(cupH + 0.35, 0.1), 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp((0.35 + 0.55 * tipBright) * (0.7 + 0.3 * p_gloss), 0.0, 1.0));
  // Scale ink outline so thinning prongs never turn solid dark ink in toon mode.
  float inkD = d * max(1.0, 0.055 / max(wBase, 1e-4));
  col = inked(col, inkD);

  float quadFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloA = (1.0 - S) * EDGE * 0.55 * halo(max(d, 0.0), 0.14) * quadFade * thin;

  return vec4(col, max(body, haloA));
}`,
});

/**
 * Thin concentric liquid ripple rings spreading flat across the floor line (placed in view space on a flattened
 * elliptical quad [halfW, halfW * 0.36] so it stays locked to the floor line on both top-down and side-view hosts).
 */
export const dripRipple = defineShape({
  name: 'drip-ripple',
  about: 'A thin elliptical floor ripple ring with an inner echo that spreads outward and thins cleanly to zero.',
  params: {
    radius: 0.75,
    width: 0.055,
    /** Inner echo ring progress 0..1. */
    echo: 0.5,
    /** 1 = opaque flat-theme drawing (toon/pixel), 0 = soft glowing drawing. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_width < 0.002) return vec4(0.0);

  float r = length(uv);
  float uvPx = max(length(fwidth(uv)) * 0.55, 0.002);
  // In isoScale-normalised distance units d1, one art pixel is identically PIXEL / ASPECT all 360 deg around the ellipse.
  float asp = max(ASPECT, 1.0);
  vec2 nrm = r > 1e-4 ? uv / r : vec2(0.0, 1.0);
  float isoScale = length(vec2(nrm.x, nrm.y * asp));
  float pxFloor = PIXEL > 0.0 ? 0.62 * PIXEL / asp : 0.0;
  float minW = PIXEL > 0.0 ? max(0.005, pxFloor * 0.42) : (S > 0.5 ? 0.005 : 0.002);

  float d1 = abs(r - p_radius) / max(isoScale, 1.0);
  float w1Raw = p_width / max(asp * 0.65, 1.0);
  float w1 = max(w1Raw, pxFloor);
  float on1 = step(minW, w1Raw);
  float c1Cov = (PIXEL > 0.0 ? step(d1, w1)
              : (S > 0.5 ? 1.0 - smoothstep(w1 - uvPx, w1 + uvPx, d1) : stroke(d1, w1))) * on1;

  // Delicate inner secondary ripple trailing behind the main ring.
  float r2 = p_radius * (0.42 + 0.24 * p_echo);
  float w2Raw = w1Raw * 0.62 * (1.0 - 0.35 * p_echo);
  float w2 = max(w2Raw, pxFloor * 0.9);
  float d2 = abs(r - r2) / max(isoScale, 1.0);
  float on2 = step(minW, w2Raw) * step(0.12, p_echo);
  float c2Cov = (PIXEL > 0.0 ? step(d2, w2)
              : (S > 0.5 ? 1.0 - smoothstep(w2 - uvPx, w2 + uvPx, d2) : stroke(d2, w2))) * on2 * 0.78;

  float quadFade = 1.0 - smoothstep(0.84, 0.98, r);
  float glowA = (1.0 - S) * EDGE * 0.62 * halo(max(d1 - w1, 0.0), w1 * 3.4 + 0.05) * quadFade * on1;

  float cov = max(c1Cov, c2Cov);
  float a = max(cov, glowA);
  vec3 col = mix(c0, c1, clamp(0.45 * c1Cov + 0.25 * c2Cov, 0.0, 1.0));
  return vec4(col, a);
}`,
});
