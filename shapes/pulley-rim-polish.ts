import { defineShape } from '../core/define.ts';

// The wheel, the moving line and the rubbing track all use the same axle space.
export const woodenSheave = defineShape({
  name: 'wooden-sheave',
  about: 'Turned wood with three finger holes, a rebated edge and a keyed axle.',
  params: { turn: 0, phase: 0, hub: 0.155 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ca = cos(p_turn), sa = sin(p_turn);
  vec2 q = vec2(ca*uv.x - sa*uv.y, sa*uv.x + ca*uv.y);
  float a = atan(q.y, q.x + 0.00001);
  float segment = mod(a + 1.047198, 2.094395) - 1.047198;
  vec2 local = r * vec2(cos(segment), sin(segment));
  float port = length((local - vec2(0.361, 0.0)) * vec2(1.0, 0.67)) - 0.106;
  float d = max(r - 0.702, -port);
  vec2 burl = (q - vec2(-0.315, 0.045)) * vec2(0.58, 1.36);
  float knot = length(burl);
  float grain = q.y + 0.026*sin(q.x*7.0 + p_phase) + 0.014*sin(13.0*q.x + 5.0*q.y);
  grain += 0.101*burl.y/(knot + 0.018)*exp(-6.5*knot);
  float line = sin(67.0*grain + 1.5*sin(18.0*grain + p_phase));
  line = mix(cos(knot*131.0), line, smoothstep(0.052,0.083,knot));
  float lightness = 0.73 + 0.22*uv.y - 0.14*uv.x;
  vec3 wood = mix(c1, c0, 0.52 + 0.29*line) * lightness;
  wood *= 1.0 - 0.28*smoothstep(0.72, 1.0, line);
  wood *= 1.0 - 0.52*fillw(port - 0.021, 0.03);
  wood *= 1.0 - 0.58*stroke(r-0.509, 0.026);
  wood = mix(wood, c0, 0.65*stroke(r-0.532, 0.014));
  wood *= 1.0 - 0.46*smoothstep(0.62, 0.7, r);
  float h = r / p_hub;
  vec3 boss = mix(c1*0.36, c2, 0.6 + 0.32*(uv.y-uv.x)/p_hub);
  boss *= 1.0 - 0.63*smoothstep(0.76, 0.96, h);
  boss = mix(boss, c1*0.34, fillw(r - 0.51*p_hub, 0.08));
  boss = mix(boss, c0, fillw(max(abs(q.x)-0.33*p_hub, abs(q.y)-0.1*p_hub), 0.03));
  wood = mix(wood, boss, fillw(r - p_hub, 0.1));
  return vec4(inked(wood, d*1.9), fillw(d, 0.22));
}`,
});

export const laidRope = defineShape({
  name: 'laid-pulley-rope',
  about: 'A twisted line travelling continuously up one leg, over a half circle and down the other.',
  params: { travel: 0, radius: 0.068, lays: 25 },
  glsl: `vec4 shape(vec2 uv) {
  float bend = 0.674 + 0.55*p_radius;
  float side = sign(uv.x);
  float across = length(vec2(uv.x, max(uv.y, 0.0))) - bend;
  float along = bend*atan(uv.x, max(0.00001,uv.y)) - side*min(0.0,uv.y);
  float v = across/p_radius;
  float twist = (along - p_travel)*p_lays/bend + 2.1*v;
  float lay = cos(twist);
  float d = abs(across) - p_radius*(0.95 + 0.07*lay);
  float end = -uv.y - (0.84 - side*0.074);
  d = max(d, end + 0.016*v*v);
  float bevel = 1.0 - 0.45*v*v;
  vec3 rope = mix(c1*0.78, c0, smoothstep(-0.87, 0.22, lay));
  rope = mix(rope, c2, 0.69*smoothstep(0.28, 1.0, lay)*(1.0-smoothstep(0.0, 0.95, abs(v-0.26))));
  return vec4(inked(rope*max(0.25,bevel), 2.65*d), fillw(d, 0.08));
}`,
});

export const burnishedTrack = defineShape({
  name: 'burnished-pulley-track',
  about: 'A polished arc with a bright moving reflection and a hairline along its lip.',
  params: { front: 0, width: 0.042, shine: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float a = atan(uv.x, uv.y + 0.00001) + 1.22;
  float x = length(uv) - 0.593;
  float taper = smoothstep(0.0, 0.43, a)*smoothstep(0.0, 0.34, p_front-a);
  float d = max(abs(x) - p_width*taper, max(-a, a-p_front)*0.59);
  float t = x/p_width;
  float spec = exp(-7.0*abs(a-p_front+0.34));
  float shine = 0.19 + 0.47*exp(-3.6*abs(t+0.25)) + 0.82*spec;
  vec3 gloss = mix(c1, c0, clamp(shine*p_shine,0.0,1.0));
  gloss = mix(gloss, c2, smoothstep(0.62,0.94,t));
  return vec4(gloss, fillw(d, 0.062));
}`,
});

function pulleyMeshes() {
  const make = () => ({ positions: [] as number[], normals: [] as number[], indices: [] as number[] });
  const push = (m: { positions: number[]; normals: number[]; indices: number[] }, x: number, y: number, z: number, nx: number, ny: number, nz: number): number => {
    const idx = m.positions.length / 3;
    const len = Math.hypot(nx, ny, nz) || 1;
    m.positions.push(x, y, z);
    m.normals.push(nx / len, ny / len, nz / len);
    return idx;
  };
  const ring = (
    m: { positions: number[]; normals: number[]; indices: number[] },
    segs: number, r0: number, y0: number, r1: number, y1: number,
  ): void => {
    const dy = y1 - y0;
    const dr = r1 - r0;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const i00 = push(m, r0 * c0, y0, r0 * s0, dy * c0, -dr, dy * s0);
      const i01 = push(m, r0 * c1, y0, r0 * s1, dy * c1, -dr, dy * s1);
      const i10 = push(m, r1 * c0, y1, r1 * s0, dy * c0, -dr, dy * s0);
      const i11 = push(m, r1 * c1, y1, r1 * s1, dy * c1, -dr, dy * s1);
      m.indices.push(i00, i10, i11, i00, i11, i01);
    }
  };
  const disc = (
    m: { positions: number[]; normals: number[]; indices: number[] },
    segs: number, r: number, y: number, back: boolean,
  ): void => {
    const ny = back ? 1 : -1;
    const c = push(m, 0, y, 0, 0, ny, 0);
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const i0 = push(m, r * Math.cos(a0), y, r * Math.sin(a0), 0, ny, 0);
      const i1 = push(m, r * Math.cos(a1), y, r * Math.sin(a1), 0, ny, 0);
      if (back) m.indices.push(c, i1, i0);
      else m.indices.push(c, i0, i1);
    }
  };

  // Hollow grooved outer rim (r = 0.51..0.692) so the three finger holes stay open in 3D.
  const body = make();
  const bs = 20;
  ring(body, bs, 0.51, -0.135, 0.692, -0.135);
  ring(body, bs, 0.692, -0.135, 0.692, -0.09);
  ring(body, bs, 0.692, -0.09, 0.612, -0.045);
  ring(body, bs, 0.612, -0.045, 0.612, 0.045);
  ring(body, bs, 0.612, 0.045, 0.692, 0.09);
  ring(body, bs, 0.692, 0.09, 0.692, 0.135);
  ring(body, bs, 0.692, 0.135, 0.51, 0.135);
  ring(body, bs, 0.51, 0.135, 0.51, -0.135);

  // Raised keyed axle boss protruding cleanly through both faces of the wheel.
  const boss = make();
  const hs = 14;
  disc(boss, hs, 1, -1.25, false);
  ring(boss, hs, 1, -1.25, 1, 1.25);
  disc(boss, hs, 1, 1.25, true);

  return {
    body: { kind: 'custom' as const, positions: body.positions, normals: body.normals, indices: body.indices },
    boss: { kind: 'custom' as const, positions: boss.positions, normals: boss.normals, indices: boss.indices },
  };
}

const PULLEY_MESHES = pulleyMeshes();
/** Grooved 3D wooden pulley sheave aligned with its axle along the away axis. */
export const pulleyBodyMesh = PULLEY_MESHES.body;
/** Protruding 3D axle boss cylinder scaled by hub radius. */
export const pulleyHubMesh = PULLEY_MESHES.boss;
