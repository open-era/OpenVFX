import { defineShape } from '../core/define.ts';

/** A plump wall cushion with gathered corners, a buttoned middle and corded seams. */
export const fortCushion = defineShape({
  name: 'pillow-fort-cushion',
  about: 'A puffed cushion with pinched corners, a sunken button and corded piping round its edge.',
  params: { air: 1, cord: 0.045, tuft: 0.115 },
  glsl: `vec4 shape(vec2 point) {
  float air = clamp(p_air, 0.0, 1.3);
  vec2 uv = point * 1.08;
  vec2 a = abs(uv);
  float pinch = 0.17 + 0.08 * (1.0 - air);
  float slack = (1.0 - air) * 0.08 * cos(4.6 * uv.x);
  vec2 c = abs(vec2(uv.x, uv.y + slack));
  vec2 q = vec2(c.x - pinch * c.y * c.y, c.y - pinch * c.x * c.x) - vec2(0.68, 0.61);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.1;
  float r = length(uv * vec2(1.0, 1.08));
  float spoke = (1.0 - smoothstep(0.0, 0.055 + 0.03 * (1.0 - air), abs(a.x - a.y)))
              * smoothstep(0.22, 0.62, r) * (1.0 - smoothstep(0.78, 0.94, r));
  float shade = smoothstep(-0.62, 0.55, -uv.y + 0.28 * uv.x + 0.34 * dot(uv, uv));
  float sheen = 1.0 - smoothstep(0.0, 0.64, length((uv - vec2(-0.22, 0.25)) * vec2(0.86, 1.42)));
  vec3 cloth = mix(c0, c1, 0.66 * shade);
  cloth = mix(cloth, c2, (0.3 + 0.26 * air) * sheen);
  cloth = mix(cloth, c1, 0.8 * spoke);
  float seam = stroke(d + 0.062, max(p_cord, PIXEL * 0.7));
  cloth = mix(cloth, c2, 0.88 * seam);
  float br = length(uv * vec2(1.24, 1.0));
  float ring = stroke(br - p_tuft * 1.18, max(p_cord * 0.85, PIXEL * 0.6));
  float button = 1.0 - smoothstep(p_tuft * 0.62, p_tuft * 1.05, br);
  cloth = mix(cloth, c1, 0.82 * ring);
  cloth = mix(cloth, c2, 0.92 * button);
  return vec4(inked(cloth, d), fill(d));
}`,
});

/** An overhead quilted canopy cushion, arching between two supports with puffy humps and a drape. */
export const fortCanopy = defineShape({
  name: 'pillow-fort-canopy',
  about: 'A wide quilted roof cushion arching between two ends, with humps, seams, a hanging lower edge and piping.',
  params: { air: 1, arch: 0.3, cord: 0.045, quilt: 3 },
  glsl: `vec4 shape(vec2 point) {
  float air = clamp(p_air, 0.0, 1.3);
  vec2 uv = point * 1.06;
  float u = uv.x;
  float v = uv.y;
  float n = clamp(floor(p_quilt + 0.5), 2.0, 6.0);
  float cell = fract((u * 0.5 + 0.5) * n);
  float seg = abs(cell - 0.5) * 2.0;
  float hump = (1.0 - seg * seg) * (0.06 + 0.09 * air);
  float cl = p_arch * (1.0 - u * u);
  float th = (0.24 + 0.18 * air) * (1.0 - 0.16 * u * u * u * u);
  float drape = (0.06 + 0.07 * (1.0 - air)) * (1.0 - seg * seg) + 0.04;
  float top = cl + th + hump;
  float bot = cl - th - drape;
  float cy = 0.5 * (top + bot);
  float hh = 0.5 * (top - bot);
  float dx = abs(u) - 0.93;
  float dy = abs(v - cy) - hh;
  float d = length(max(vec2(dx, dy), vec2(0.0))) + min(max(dx, dy), 0.0) - 0.05;
  float hrel = clamp((v - cl) / max(th, 0.04), -1.3, 1.3);
  float s = smoothstep(-1.0, 0.75, hrel + 0.3 * (1.0 - seg * seg));
  vec3 cloth = mix(c1, c0, s);
  float ridge = smoothstep(0.38, 0.95, hrel);
  cloth = mix(cloth, c2, (0.3 + 0.26 * air) * ridge);
  float valley = smoothstep(0.74, 1.0, seg);
  cloth = mix(cloth, c1, 0.58 * valley);
  float seamX = (1.0 - seg) / n;
  float bh = length(vec2(seamX * ASPECT, v - cl));
  float endFade = 1.0 - smoothstep(0.86, 0.95, abs(u));
  float bDimple = (1.0 - smoothstep(0.1, 0.24, bh)) * endFade;
  float bRing = stroke(bh - 0.32, max(p_cord * 0.8, PIXEL * 0.5)) * endFade;
  cloth = mix(cloth, c1, 0.6 * bRing);
  cloth = mix(cloth, c2, 0.86 * bDimple);
  float seam = stroke(d + 0.056, max(p_cord, PIXEL * 0.7));
  cloth = mix(cloth, c2, 0.86 * seam);
  float trim = stroke(d + 0.112, max(p_cord * 0.62, PIXEL * 0.5));
  cloth = mix(cloth, c1, 0.72 * trim);
  return vec4(inked(cloth, d), fill(d));
}`,
});

/** The arched opening under the fort, deep inside with a lighter floor pool and pleated lining. */
export const fortEntry = defineShape({
  name: 'pillow-fort-entry',
  about: 'An arched doorway opening into the shelter, shaded deep under the roof with a lit patch on the floor.',
  params: { folds: 3, trim: 0.045 },
  glsl: `vec4 shape(vec2 point) {
  vec2 uv = point * 1.08;
  float w = 0.62;
  float ax = abs(uv.x);
  float low = max(ax - w, -0.8 - uv.y);
  float up = length(vec2(uv.x, max(uv.y, 0.0))) - w;
  float d = mix(low, up, step(0.0, uv.y));
  float v01 = clamp((uv.y + 0.8) / 1.42, 0.0, 1.0);
  vec3 inner = mix(c0, c1, 0.72 * (1.0 - smoothstep(0.15, 0.92, v01)));
  inner = mix(inner, c0, 0.5 * smoothstep(0.34, 0.62, ax));
  float pool = 1.0 - smoothstep(0.0, 0.42, length((uv - vec2(0.0, -0.6)) * vec2(1.1, 2.5)));
  inner = mix(inner, c2, 0.55 * pool);
  float folds = max(floor(p_folds + 0.5), 1.0);
  float pleat = 0.5 + 0.5 * cos(uv.x * 18.0 / folds + uv.y * 2.0);
  inner = mix(inner, c0, 0.16 * (1.0 - pleat) * smoothstep(0.35, 0.85, v01));
  float trimline = stroke(d + 0.05, max(p_trim, PIXEL * 0.6));
  inner = mix(inner, c2, 0.7 * trimline);
  return vec4(inked(inner, d), fill(d));
}`,
});
