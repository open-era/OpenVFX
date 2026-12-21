import { defineShape } from '../core/define.ts';

export const patBed = defineShape({
  name: 'pat-bed',
  about: 'A clod-studded cross section of topsoil whose shoulders spread as the crown packs down.',
  params: { packed: 0, salt: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = uv + vec2(p_salt, 0.0);
    float x = abs(uv.x);
    float crumb = vnoise(vec2(p.x * 13.0, p_salt)) - 0.5;
    float top = 0.71 - mix(0.96, 0.34, p_packed) * x * x - (0.85 + p_packed) * pow(x, 6.0);
    top += (0.43 - 0.34 * p_packed) * crumb;
    float base = -0.74 + x*x * 0.14 + 0.13 * (vnoise(p*14.0) - 0.5);
    float d = max(uv.y - top, max(base - uv.y, (x - 0.92) * 2.0));
    vec2 q = p * vec2(12.0, 3.6);
    q.x += 0.42 * floor(q.y);
    vec2 cell = floor(q);
    float h = hash21(cell);
    vec2 local = fract(q) - vec2(0.36 + 0.28*h, 0.55 - 0.18*h);
    float fleck = length(local * vec2(0.93, 1.22)) - 0.09 - 0.23*h;
    float ridge = top - uv.y + 0.15 * crumb;
    vec3 col = mix(c1, c0, smoothstep(-0.5, 0.2, uv.y + crumb * 0.44));
    col = mix(col, c2, 0.78 * (1.0 - smoothstep(0.11, 0.23, ridge)));
    vec3 grain = mix(c1, c2, step(0.58, h));
    col = mix(col, grain, 0.88 * fillw(fleck, 0.15));
    return vec4(inked(col, d), fillw(d, 0.19));
  }`,
});

export const patGlove = defineShape({
  name: 'pat-glove',
  about: 'A gloved palm held flat, with overlapping fingers, a curled thumb and a ribbed wrist band.',
  params: {},
  glsl: `float patSegment(vec2 p, vec2 a, vec2 b, float r) {
    vec2 v = b - a;
    return length(p - a - v * clamp(dot(p - a,v)/dot(v,v),0.0,1.0)) - r;
  }
  vec4 shape(vec2 uv) {
    float farFinger = patSegment(uv, vec2(-0.64,0.04), vec2(0.02,0.08),0.15);
    float middle = patSegment(uv, vec2(-0.78,-0.17), vec2(-0.04,-0.10),0.16);
    float nearFinger = patSegment(uv, vec2(-0.68,-0.36),vec2(0.12,-0.33),0.14);
    float palm = length((uv - vec2(0.1,-0.04))*vec2(0.78,1.0)) - 0.45;
    float hand = min(min(palm,nearFinger),min(farFinger,middle));
    vec2 w = uv - vec2(0.63,0.16);
    w = vec2(0.95*w.x + 0.31*w.y, 0.95*w.y - 0.31*w.x);
    float cuff = length(max(abs(w) - vec2(0.095,0.36),0.0)) - 0.083;
    float thumb = patSegment(uv,vec2(-0.31,-0.18),vec2(0.11,0.02),0.17);
    float d = min(hand,cuff);
    vec3 col = mix(c0,c2,0.68 * smoothstep(-0.23,0.37,uv.y));
    float fold = min(abs(nearFinger),abs(middle));
    col = mix(col,c1,fillw(fold-0.023,0.04)*(1.0-smoothstep(-0.49,-0.26,uv.x)));
    col = mix(col,c1,0.64 * (1.0-smoothstep(-0.44,-0.32,uv.y)));
    col = mix(col,c1,fillw(thumb-0.036,0.12));
    col = mix(col,mix(c0,c2,0.45),fillw(thumb,0.12));
    vec3 band = mix(c1,c2,0.82*fillw(abs(w.x+0.07)-0.036,0.06));
    band = mix(band,c0,0.66*step(0.04,w.x)*step(0.52,fract(w.y*8.0)));
    col = mix(col,band,fillw(cuff,0.18));
    return vec4(inked(col,d),fillw(d,0.24));
  }`,
});
