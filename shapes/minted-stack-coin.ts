import { defineShape } from '../core/define.ts';

// Orthographic view of a cylinder in its projected axle frame. The front
// edge of the cap and the outer wall share exactly the same ellipse.
export const mintedStackCoin = defineShape({
  name: 'minted-stack-coin',
  about: 'A milled coin with a chased rim and a raised diamond on its face.',
  params: { facing: 0.45, half: 0.14, die: 0, glint: 0, relief: 0.45, custom: 0, pair: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * vec2(1.08, 0.95 + 0.22*p_pair);
    float f = p_facing;
    float h = p_half * sqrt(max(0.0, 1.0-f*f));
    // At a given x the higher cylinder hides the one below it down to
    // the front lip. Two touching coins can thus share a single quad.
    float lip = -f * sqrt(max(0.0, 1.0-q.x*q.x));
    float upper = step(lip, q.y);
    float outside = max(0.0, abs(q.y) - h * (1.0+p_pair)) / f;
    float edge = (length(vec2(q.x, outside))-1.0) * mix(f, 1.0, q.x*q.x);
    q.y -= p_pair * h * (2.0*upper-1.0);
    vec2 cap = vec2(q.x, (q.y-h)/f);
    vec2 wall = vec2(q.x, max(0.0, abs(q.y)-h)/f);
    float d = (length(wall)-1.0) * mix(f, 1.0, q.x*q.x);
    float r = length(cap);
    float a = asin(clamp(q.x, -1.0, 1.0));
    float reed = smoothstep(0.25, 0.85, cos(36.0*a + p_die));
    float streak = exp(-32.0 * pow(abs(a+0.42-p_glint), 2.0));
    float bounce = exp(-65.0 * pow(abs(a-0.82-p_glint), 2.0));
    vec3 shade = mix(c0*0.37, c1*0.76, p_custom);
    vec3 shine = mix(c0, c2, 0.64);
    vec3 metal = mix(shade, c0, 0.17 + 0.17*reed + 0.21*cos(a*4.0+0.8));
    metal = mix(metal, shine, 0.86*streak + 0.58*bounce);
    metal *= 0.61 + 0.39*smoothstep(0.01, 0.13, -d);
    float ray = cap.x*0.76 + cap.y*0.42 - p_glint;
    float band = 1.0-smoothstep(0.08, 0.27, abs(ray+0.24));
    vec3 face = mix(c0, shade, 0.22 + 0.12*cap.x);
    face = mix(face, shine, 0.5*band);
    float rim = smoothstep(0.79, 0.83, r);
    face = mix(face, mix(c0, shine, 0.5-0.46*cap.x), rim);
    face = mix(face, shade, 0.88*(1.0-smoothstep(0.018,0.052,abs(r-0.774))));
    float cs = cos(p_die);
    float sn = sin(p_die);
    vec2 stamp = vec2(cs*cap.x-sn*cap.y, sn*cap.x+cs*cap.y);
    float diamond = abs(stamp.x)*1.28 + abs(stamp.y) - p_relief;
    face = mix(face, shade, 1.0-smoothstep(-0.02,0.035,diamond));
    float bevel = max(0.105, min(0.26, PIXEL * 2.25));
    face = mix(face, mix(c0,shine,step(0.0,stamp.y-stamp.x)), 1.0-smoothstep(-bevel-0.025,-bevel+0.025,diamond));
    vec3 coin = mix(metal, face, 1.0-smoothstep(0.98,1.018,r));
    coin = mix(coin, shade*0.55, 0.96*smoothstep(-0.045,-0.012,d));
    return vec4(inked(coin, edge), fillw(edge, 0.2));
  }`,
});
