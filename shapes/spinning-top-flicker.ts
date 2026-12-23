// Shapes for a wooden peg top spinning on a floor, the lamplight that flickers across it and the long cast shadow
// it throws. The top stands up in the view; the floor, the light pool and the shadow lie on the ground.
import { defineShape } from '../core/define.ts';

// Shared spinning-top profile in the top quad's units: h = 0 at the tip, 1.52 at the top of the knob.
// A flared belly widens to 0.5 at h = 0.58, rounds to a neck at 0.94, a thin peg runs to 1.28 and a knob closes it.
const PROFILE = `
const float ST_TIP = 0.90;
const float ST_TOP = 1.52;
float stRadius(float h) {
  float belly = 0.50 * pow(clamp(h / 0.58, 0.0, 1.0), 0.80);
  float t = clamp((h - 0.58) / 0.36, 0.0, 1.0);
  float cap = 0.10 + 0.40 * sqrt(max(0.0, 1.0 - t * t));
  float stem = mix(0.10, 0.072, clamp((h - 0.94) / 0.32, 0.0, 1.0));
  float k = (h - 1.40) / 0.12;
  float knob = 0.072 + 0.16 * sqrt(max(0.0, 1.0 - k * k));
  float r = h <= 0.58 ? belly : (h <= 0.94 ? cap : (h <= 1.28 ? stem : knob));
  return max(r, 0.0);
}
// The top's axis leans by p_lean radians about its tip at uv (0, -0.90); q.y is height along the axis.
vec2 stAxis(vec2 uv, float lean) {
  vec2 t = uv - vec2(0.0, -ST_TIP);
  float c = cos(lean), s = sin(lean);
  return vec2(c * t.x - s * t.y, s * t.x + c * t.y);
}
// Signed distance to the silhouette of the top, negative inside, in the top quad's units.
float stBody(vec2 q) {
  float h = q.y;
  float r = stRadius(h);
  return max((abs(q.x) - r) * 0.92, max(-h, h - ST_TOP));
}
`;

/** The top itself: a solid of revolution shaded from the lamp side, with painted bands sweeping round as it spins. */
export const toyTopBody = defineShape({
  name: 'toy-top-body',
  about: 'A wooden peg top stood on its tip, shaded as a solid of revolution: c0 the lit body, c1 the shade, c2 the painted bands that sweep across it as it spins.',
  params: { lean: 0.12, spin: 0, bands: 4, light: 1, flat: 0 },
  glsl: `${PROFILE}
vec4 shape(vec2 uv) {
  vec2 q = stAxis(uv, p_lean);
  float d = stBody(q);
  float h = q.y;
  float r = max(stRadius(h), 0.001);
  float s = clamp(q.x / r, -1.0, 1.0);
  float cz = sqrt(max(0.0, 1.0 - s * s));
  // Numerical slope of the profile gives the outward normal of the solid of revolution.
  float dr = (stRadius(min(h + 0.012, ST_TOP)) - stRadius(max(h - 0.012, 0.0))) / 0.024;
  vec3 n = normalize(vec3(s, -dr, cz * 0.92 + 0.04));
  vec3 lamp = normalize(vec3(-0.66, 0.38, 0.64));
  float lam = dot(n, lamp);
  float lit;
  if (p_flat > 0.5) {
    lit = 0.36 + 0.34 * step(-0.06, lam) + 0.30 * step(0.52, lam);
  } else {
    lit = 0.24 + 0.80 * smoothstep(-0.58, 0.86, lam);
  }
  vec3 paint = mix(c1, c0, smoothstep(0.28, 0.98, lit));
  // Painted bands wrap around the axis: the angle across the front, slanted by height, turned by the spin angle.
  float theta = asin(s);
  float cu = (theta + p_spin) * p_bands / 3.14159265 + h * 1.35;
  float tri = abs(fract(cu) - 0.5) * 2.0;
  float sw = mix(0.14, 0.02, p_flat);
  float band = (1.0 - smoothstep(0.48 - sw, 0.48 + sw, tri)) * step(0.06, h) * step(h, 0.94);
  paint = mix(paint, c2, band * 0.94);
  paint *= (0.62 + 0.48 * lit) * (0.80 + 0.20 * p_light) * 0.94;
  return vec4(inked(paint, d), fill(d));
}`,
});

/** The lamp's glint on the lit flank of the top and a small sparkle on its knob. */
export const toyTopGloss = defineShape({
  name: 'toy-top-gloss',
  about: 'A soft highlight along the lit flank of the spinning top and a small glint on its knob, c0 the lamp core.',
  params: { lean: 0.12, light: 1, flat: 0 },
  glsl: `${PROFILE}
vec4 shape(vec2 uv) {
  vec2 q = stAxis(uv, p_lean);
  float d = stBody(q);
  vec2 c = q - vec2(-0.225, 0.40);
  vec2 ax = normalize(vec2(-0.70, 1.0));
  float along = dot(c, ax);
  float across = dot(c, vec2(ax.y, -ax.x));
  float gd = length(vec2(across / 0.040, along / 0.155)) - 1.0;
  float g2 = length((q - vec2(-0.085, 1.40)) * vec2(1.0, 0.9)) / 0.055 - 1.0;
  float gm = min(gd, g2);
  float a;
  if (p_flat > 0.5) {
    a = step(gm + (1.0 - p_light) * 0.45, 0.0) * fill(d);
  } else {
    a = fillw(gm, 0.28) * fill(d) * (0.35 + 0.65 * p_light);
  }
  return vec4(c0, a);
}`,
});

/** The long cast shadow lying on the floor from the top's foot along +x, with the top's belly, neck and knob. */
export const topShadow = defineShape({
  name: 'top-shadow',
  about: 'The top silhouette stretched as a cast shadow across the ground, with a contact patch at the foot and a penumbra that widens as the light dims. c0 the umbra, c1 the soft rim.',
  params: { reach: 1.8, width: 0.86, bend: 0.1, blur: 0.05, strength: 1, flat: 0, x0: 0 },
  glsl: `${PROFILE}
vec4 shape(vec2 uv) {
  vec2 W = uv * SIZE;
  W.x += p_x0;
  float reach = max(p_reach, 0.05);
  float s = clamp(W.x / reach, 0.0, 1.0);
  float h = s * ST_TOP;
  // Close the far end where the knob's shadow rounds off.
  float cap = sqrt(max(0.0, 1.0 - pow(clamp((s - 0.955) / 0.045, 0.0, 1.0), 2.0)));
  float w = stRadius(h) * p_width * (0.94 + 0.26 * s) * cap;
  float cy = p_bend * s * s * reach;
  float dSh = abs(W.y - cy) - w;
  dSh = max(dSh, max(-W.x, (W.x - reach) * 0.35));
  // The dark contact patch where the tip touches the floor.
  float dC = length(vec2(W.x / 1.5, W.y)) - p_width * 0.075;
  float d = min(dSh, dC);
  float duv = d / max(SIZE.x, 0.01);
  float cov;
  if (p_flat > 0.5) {
    cov = fill(duv);
  } else {
    float b = max(p_blur, 0.008);
    cov = (1.0 - smoothstep(-b, b, d)) * p_strength;
  }
  float band = mix(smoothstep(-0.16, 0.03, d), step(-0.035, d), p_flat);
  vec3 paint = mix(c0, c1, 0.18 + 0.42 * band);
  return vec4(inked(paint, duv), cov);
}`,
});

/** A patch of worn floorboards seen from above, lit from the lamp on the left and dimming as it flickers. */
export const lampFloor = defineShape({
  name: 'lamp-floor',
  about: 'A round patch of worn floorboards lit from the lamp at left: c0 the lit boards, c1 the shaded boards and seams, c2 the warm spill of light.',
  params: { planks: 6, light: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - 0.96;
  float cover = fill(d);
  float pitch = 2.0 / max(p_planks, 1.0);
  float y = uv.y + 1.0;
  float row = floor(y / pitch);
  float fy = fract(y / pitch);
  float seam = stroke(min(fy, 1.0 - fy) * pitch, 0.011);
  float jx = (hash21(vec2(row, 3.1)) * 2.0 - 1.0) * 0.78;
  float jd = max(abs(uv.x - jx), (abs(fy - 0.5) - 0.5) * pitch);
  float joint = stroke(jd, 0.011);
  // Wavy grain along each board.
  float gr = vnoise(vec2(uv.x * 3.1 + row * 5.7, uv.y * 27.0));
  float grain = smoothstep(0.58, 0.74, gr);
  float nearL = clamp(1.0 - length((uv - vec2(-0.72, 0.15)) * vec2(0.72, 1.05)) / 1.65, 0.0, 1.0);
  float lit = 0.20 + 0.80 * nearL;
  if (p_flat > 0.5) lit = 0.32 + 0.36 * step(0.36, lit) + 0.32 * step(0.70, lit);
  float wood = 0.88 + 0.12 * mod(row, 2.0);
  vec3 paint = mix(c1, c0, smoothstep(0.18, 0.92, lit));
  // The pool of lamplight on the boards: a soft wash in soft themes and a flat lit region in flat ones.
  float poolLight = p_flat > 0.5 ? step(0.52, nearL * (0.80 + 0.20 * p_light)) : smoothstep(0.38, 0.86, nearL);
  paint = mix(paint, c2, poolLight * mix(0.42, 0.94, p_flat));
  float lines = max(seam, joint) * 0.85 + grain * 0.34;
  paint *= wood * (1.0 - 0.62 * clamp(lines, 0.0, 1.0)) * (0.72 + 0.28 * p_light);
  return vec4(inked(paint, d), cover);
}`,
});

/** The flickering pool of lamplight spilled across the floor. */
export const lampPool = defineShape({
  name: 'lamp-pool',
  about: 'A warm pool of lamplight on the floor that swells and dims with the flicker: c0 the warm middle, c1 the hot centre, c2 the outer spill.',
  params: { power: 1, grow: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv) / max(p_grow, 0.2);
  if (p_flat > 0.5) {
    float d = r - 0.68;
    vec3 paint = mix(c2, c0, step(r, 0.50));
    paint = mix(paint, c1, step(r, 0.27));
    return vec4(inked(paint, d), fill(d));
  }
  float a = pow(clamp(1.0 - r, 0.0, 1.0), 1.5) * (0.20 + 0.80 * p_power);
  vec3 paint = mix(c2, c0, (1.0 - smoothstep(0.30, 0.80, r)));
  paint = mix(paint, c1, (1.0 - smoothstep(0.05, 0.42, r)));
  return vec4(paint, a);
}`,
});

/** The lamp's glow entering from the left edge of the view. */
export const lampGlow = defineShape({
  name: 'lamp-glow',
  about: 'A flickering lamp glow: c0 the hot core, c1 the halo, c2 the outer falloff.',
  params: { power: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (p_flat > 0.5) {
    float d = r - 0.60;
    vec3 paint = mix(c2, c1, step(r, 0.46));
    paint = mix(paint, c0, step(r, 0.27));
    return vec4(paint, fill(d));
  }
  float a = pow(clamp(1.0 - r, 0.0, 1.0), 2.0) * (0.30 + 0.70 * p_power) * 0.92;
  vec3 paint = mix(c2, c1, (1.0 - smoothstep(0.36, 0.82, r)));
  paint = mix(paint, c0, (1.0 - smoothstep(0.05, 0.46, r)));
  return vec4(paint, a);
}`,
});
