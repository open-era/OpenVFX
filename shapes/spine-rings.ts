import { defineShape } from '../core/index.ts';

// Each half of the hoop is drawn on its own side of the blade. Work in the
// same local space for all the layers, including while they fold away.
export const spineHoops = defineShape({
  name: 'spine-hoops',
  about: 'A train of tipped hoops with a travelling bright crest and narrow rim reflections.',
  params: { count: 5, radius: 0.56, depth: 0.26, width: 0.032, clock: 0, motion: 1, front: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float cover = 0.0;
    vec3 paint = c0;
    for (int i = 0; i < 7; i++) {
      if (float(i) < p_count) {
        float s = float(i) / (p_count - 1.0);
        float y = mix(-0.59, 0.55, s);
        float cycle = 0.5 + 0.5 * cos(6.2831853 * (p_clock - 0.82 * s));
        float beat = mix(0.36, cycle * cycle * cycle, p_motion);
        float r = p_radius * (0.76 + 0.24 * sin(3.141593 * s)) * (0.77 + 0.38 * beat);
        float pitch = 1.14 / (p_count - 1.0);
        float h = min(r * p_depth, pitch * (0.25 + 0.27 * p_depth));
        vec2 q = vec2(uv.x, uv.y - y);
        vec2 v = q / vec2(r, h);
        // Project to the closest quadrant of the ellipse. A radial distance
        // estimate alone grows pointed wings on very shallow hoops.
        vec2 point = abs(q);
        vec2 axis = vec2(r, h);
        vec2 evolute = vec2(1.0, -1.0) * (r * r - h * h) / axis;
        vec2 unit = vec2(0.707107);
        for (int j = 0; j < 3; j++) {
          vec2 pivot = evolute * unit * unit * unit;
          vec2 ray = point - pivot;
          vec2 nextPoint = pivot + ray * length(axis * unit - pivot) / max(0.00001, length(ray));
          unit = normalize(clamp(nextPoint / axis, vec2(0.00001), vec2(1.0)));
        }
        float d = length(point - axis * unit);
        float side = mix(-q.y, q.y, p_front);
        float rim = smoothstep(0.50, 0.92, abs(v.x));
        float width = min(pitch * 0.26, p_width * (0.71 + 0.77 * beat) * (0.73 + 0.44 * p_front + 0.25 * rim));
        float band = stroke(d, width);
        float mask = 1.0 - smoothstep(0.0, max(width * 0.5, PIXEL), side);
        float shine = smoothstep(0.45, 1.0, beat + rim * 0.46);
        vec3 rgb = mix(c0, c1, 0.18 + 0.7 * beat + 0.12 * rim);
        rgb = mix(rgb, c2, shine * stroke(d, width * 0.38));
        float fog = EDGE * (0.26 + 0.48 * beat) * halo(d, width * 2.6);
        float a = max(band, fog) * mask;
        if (a > cover) {
          paint = mix(c0, rgb, band);
          cover = a;
        }
      }
    }
    return vec4(paint, cover);
  }`,
});

export const spineBlade = defineShape({
  name: 'spine-blade',
  about: 'Bevelled spear point with a split shoulder and a small diamond at its heel.',
  params: { breadth: 0.135 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float y = uv.y;
    float w = p_breadth * min(1.0, (0.89 - y) / 0.42);
    w *= 0.9 + 0.1 * smoothstep(-0.56, -0.35, y);
    float edge = max(x - w, -0.75 + x * 0.78 - y);
    float heel = x + 0.72 * abs(y + 0.77) - p_breadth * 0.64;
    float d = min(edge, heel);
    float bevel = smoothstep(0.54, 0.59, x / max(0.001, w));
    vec3 face = mix(c0, c1, 0.12 + 0.34 * step(0.0, uv.x));
    face = mix(face, mix(c1, c2, 0.63 * step(uv.x, 0.0)), bevel);
    face = mix(face, c2, 0.62 * stroke(edge, 0.021));
    return vec4(inked(face, d * 2.4), fillw(d, 0.22));
  }`,
});

export const spineChannel = defineShape({
  name: 'spine-channel',
  about: 'A narrow luminous fuller with a widening pulse moving from heel to point.',
  params: { breadth: 0.135, clock: 0, motion: 1, width: 0.04 },
  glsl: `vec4 shape(vec2 uv) {
    float s = (uv.y + 0.59) / 1.14;
    float phase = 0.5 + 0.5 * cos(6.2831853 * (p_clock - 0.82 * s));
    float beat = mix(0.4, phase * phase * phase, p_motion);
    float taper = clamp(min((0.79 - uv.y) * 3.0, (uv.y + 0.73) * 7.0), 0.0, 1.0);
    float w = min(p_breadth * 0.55, p_width * (0.62 + 0.92 * beat)) * taper;
    float d = max(abs(uv.x) - w, abs(uv.y - 0.03) - 0.76);
    float band = fillw(d, 0.08);
    float endFade = 1.0 - smoothstep(0.62, 0.83, abs(uv.y - 0.03));
    float glow = halo(max(0.0, d), p_breadth * (0.5 + 0.68 * beat)) * EDGE * endFade;
    vec3 lit = mix(c1, c2, 0.28 + 0.72 * beat);
    return vec4(mix(c0, lit, band), max(band, glow * 0.82));
  }`,
});

export type SpineSolid = { kind: 'custom'; positions: readonly number[]; indices: readonly number[] };

/** Faceted 3D spear blade and heel diamond in upright XY space with ridge depth along Z. */
export function spineBladeSolid(breadth: number, ridge = 0.036): SpineSolid {
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (x: number, y: number, z: number) => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    return idx;
  };
  const tri = (a: number, b: number, c: number) => { indices.push(a, b, c); };
  const bladeW = (y: number) => {
    const t = Math.min(1, Math.max(0, (y + 0.56) / 0.21));
    const s = t * t * (3 - 2 * t);
    return breadth * Math.min(1, (0.89 - y) / 0.42) * (0.9 + 0.1 * s);
  };
  const yBot = -0.75;
  const wSh = bladeW(-0.56);
  const ySh = yBot + wSh * 0.78;
  const levels: readonly number[] = [ySh, -0.35, 0.47];
  const tip = add(0, 0.89, 0);
  const bot = add(0, yBot, 0);
  const rows = levels.map(y => {
    const w = bladeW(y);
    return [add(-w, y, 0), add(0, y, ridge), add(w, y, 0), add(0, y, -ridge)] as const;
  });
  // Lower tapered shoulder pyramid.
  const r0 = rows[0]!;
  for (let i = 0; i < 4; i++) {
    const k = (i + 1) % 4;
    tri(bot, r0[k]!, r0[i]!);
  }
  // Diamond blade body bands.
  for (let j = 0; j < rows.length - 1; j++) {
    const a = rows[j]!, b = rows[j + 1]!;
    for (let i = 0; i < 4; i++) {
      const k = (i + 1) % 4;
      tri(a[i]!, a[k]!, b[k]!);
      tri(a[i]!, b[k]!, b[i]!);
    }
  }
  // Upper spear point pyramid.
  const rL = rows[rows.length - 1]!;
  for (let i = 0; i < 4; i++) {
    const k = (i + 1) % 4;
    tri(tip, rL[i]!, rL[k]!);
  }
  // Diamond heel octahedron centred at y = -0.77.
  const hx = breadth * 0.64;
  const hy = hx / 0.72;
  const hz = ridge * 0.75;
  const hcY = -0.77;
  const px = add(hx, hcY, 0), nx = add(-hx, hcY, 0);
  const py = add(0, hcY + hy, 0), ny = add(0, hcY - hy, 0);
  const pz = add(0, hcY, hz), nz = add(0, hcY, -hz);
  tri(px, py, pz); tri(py, nx, pz); tri(nx, ny, pz); tri(ny, px, pz);
  tri(py, px, nz); tri(nx, py, nz); tri(ny, nx, nz); tri(px, ny, nz);
  return { kind: 'custom', positions, indices };
}

/** Horizontal unit-radius torus lying in the XZ plane around the vertical Y blade axis. */
export function spineHoopSolid(tubeRatio: number): SpineSolid {
  const majorSegs = 18;
  const minorSegs = 5;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < majorSegs; i++) {
    const u = (i / majorSegs) * Math.PI * 2;
    const cu = Math.cos(u), su = Math.sin(u);
    for (let j = 0; j < minorSegs; j++) {
      const v = (j / minorSegs) * Math.PI * 2;
      const cv = Math.cos(v), sv = Math.sin(v);
      const r = 1 + tubeRatio * cv;
      positions.push(r * cu, tubeRatio * sv, r * su);
    }
  }
  for (let i = 0; i < majorSegs; i++) {
    const ni = (i + 1) % majorSegs;
    for (let j = 0; j < minorSegs; j++) {
      const nj = (j + 1) % minorSegs;
      const a = i * minorSegs + j;
      const b = ni * minorSegs + j;
      const c = ni * minorSegs + nj;
      const d = i * minorSegs + nj;
      // Outward normals point radially away from the ring centreline.
      indices.push(a, c, b, a, d, c);
    }
  }
  return { kind: 'custom', positions, indices };
}
