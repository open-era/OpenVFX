// A masonry seawall face struck by a shell: radial cracks run out across the courses, a ragged breach opens at the
// impact point, and the remaining wall breaks away as `shatter` rises. Colours: c0 lit stone body, c1 shaded stone
// and joints, c2 glowing crack seams and the hot broken rim of the breach.
import { defineShape } from '../core/define.ts';

export const seawallBreach = defineShape({
  name: 'seawall-breach',
  about: 'A coursed masonry wall face that cracks, opens a ragged breach and breaks away completely.',
  params: {
    breach: 0.32,
    crack: 0.4,
    shatter: 0,
    heat: 0.6,
    rows: 4,
  },
  glsl: `vec4 shape(vec2 uv) {
  // Effect units around the quad centre, for an isotropic breach and cracks on a wide wall.
  vec2 q = uv * SIZE;
  float aspectY = SIZE.y / max(SIZE.x, 0.001);
  float rq = length(vec2(uv.x, uv.y * aspectY));

  // Rectangular wall panel, uv units, negative inside.
  float halfX = 0.94;
  float halfY = 0.9;
  float dWall = max(abs(uv.x) - halfX, abs(uv.y) - halfY);

  // Ragged breach opening around the impact point.
  float ang = atan(uv.y * aspectY, uv.x + 0.00001);
  float jag = 0.8 + 0.44 * fbm(vec2(cos(ang), sin(ang)) * 2.4 + vec2(SEED * 19.0, 4.2));
  float holeR = max(p_breach, 0.0) * jag;
  float dHole = rq - holeR;

  // Wall minus the breach hole, then erode the remaining masonry away as shatter rises.
  float d = max(dWall, -dHole);
  float grain = fbm(uv * 5.2 + SEED * 23.0);
  float mottle = vnoise(uv * 15.0 + SEED * 7.0);
  float keep = fbm(uv * 4.4 + SEED * 37.0) * 1.2 + 0.14 - p_shatter * 1.95;
  float dErode = -keep * 0.36;
  d = max(d, mix(-1.0, dErode, step(0.0005, p_shatter)));

  // Coursed masonry with staggered vertical joints.
  float courses = max(2.0, floor(p_rows + 0.5));
  float ch = (2.0 * halfY) / courses;
  float ry = (uv.y + halfY) / ch;
  float rowI = floor(ry);
  float fy = (ry - rowI) * ch;
  float djH = min(fy, ch - fy) - 0.014;
  float bw = (2.0 * halfX) / 3.0;
  float bx = (uv.x + halfX) / bw + 0.5 * mod(rowI, 2.0);
  float fx = fract(bx);
  float djV = min(fx, 1.0 - fx) * bw - 0.014;
  float joint = stroke(min(djH, djV), 0.011);

  // Radial fracture cracks from the impact point, kinked with noise.
  float crack = 0.0;
  float crackGlow = 0.0;
  float reach = max(p_crack, 0.0);
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float h0 = hash21(vec2(SEED * 67.0 + 3.1, fi * 2.7 + 1.0));
    float h1 = hash21(vec2(SEED * 41.0 + 7.3, fi * 1.9 + 2.0));
    float a0 = (fi + 0.15 + 0.55 * h0) * 0.8975979 + SEED * 6.2831853;
    vec2 dir = vec2(cos(a0), sin(a0));
    vec2 perp = vec2(-dir.y, dir.x);
    float len = (0.9 + 0.85 * h1) * reach * 1.5;
    float along = dot(q, dir);
    float off = dot(q, perp);
    float bend = (vnoise(vec2(along * 1.4 + fi * 7.3, SEED * 29.0)) - 0.5) * 0.42 * smoothstep(0.0, 0.8, along);
    float t = clamp(along / max(len, 0.001), 0.0, 1.0);
    float w = 0.085 * (1.0 - t) + 0.012;
    float seg = abs(off + bend) - w;
    seg = max(seg, max(-along - 0.04, along - len));
    seg /= max(SIZE.x, 0.001);
    float live = step(0.02, reach);
    crack = max(crack, fillw(seg, 0.12) * live);
    crackGlow = max(crackGlow, halo(max(seg, 0.0), 0.06) * live);
  }

  // Stone body, mottled and darkened toward its damp base.
  float tone = clamp(0.34 + 0.56 * grain + 0.14 * (mottle - 0.5), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, tone);
  float damp = (1.0 - smoothstep(-0.85, -0.25, uv.y));
  rgb = mix(rgb, c1, damp * 0.68);
  rgb = mix(rgb, c1 * 0.62, joint * 0.92);

  // Broken, shadowed rim around the breach with a hot glowing lip while heat is raised.
  float rimW = 0.12;
  float rim = fill(max(-dHole, dHole - rimW));
  rgb = mix(rgb, c1 * 0.72, rim * 0.6);
  float heat = clamp(p_heat, 0.0, 1.0);
  float rimHot = heat * (1.0 - smoothstep(0.0, rimW, max(dHole, 0.0)));

  // Dark cold crack seams, lit hot along the centre while the strike flashes.
  rgb = mix(rgb, c1 * 0.56, crack * 0.8);
  float lit = clamp(crack * heat + crackGlow * EDGE * heat * 0.75 + rimHot * 0.85, 0.0, 1.0);
  rgb = mix(rgb, c2, lit);

  return vec4(inked(rgb, d), fillw(d, 0.55));
}`,
});
