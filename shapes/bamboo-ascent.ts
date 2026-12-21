import { defineShape } from '../core/define.ts';

/** Single-draw-item 3D grove of turned fluted bamboo canes with raised node collars and smooth radial normals. */
export function makeBambooGroveSolid(
  canes: readonly { x: number; z: number; girth: number; height: number }[],
  joints: number,
) {
  const n = Math.max(2, Math.round(joints));
  const segs = canes.length > 1 ? 6 : (n >= 7 ? 8 : 10);
  const pos: number[] = [];
  const norm: number[] = [];
  const idx: number[] = [];

  for (const cane of canes) {
    const baseR = (h: number): number => cane.girth * 0.68 * (1.04 - 0.18 * h);
    const rings: [number, number, number, number][] = [[baseR(0), 0, 1, 0]];
    for (let j = 0; j < n; j++) {
      if (j < n - 1) {
        const hJ = (j + 1) / n;
        const gap = Math.min(0.032, 0.25) / n;
        rings.push([baseR(hJ) * 0.96, (hJ - gap) * cane.height, 0.9, -0.44]);
        rings.push([baseR(hJ) * 1.18, hJ * cane.height, 1, 0]);
        rings.push([baseR(hJ) * 0.96, (hJ + gap) * cane.height, 0.9, 0.44]);
      }
    }
    rings.push([baseR(1) * 0.96, cane.height, 1, 0]);

    const rows: number[][] = [];
    for (const [r, h, nr, nz] of rings) {
      const row: number[] = [];
      for (let i = 0; i < segs; i++) {
        const a = (i * Math.PI * 2) / segs;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        row.push(pos.length / 3);
        pos.push(cane.x + r * ca, cane.z + r * sa, h);
        norm.push(ca * nr, sa * nr, nz);
      }
      rows.push(row);
    }
    for (let r = 0; r < rows.length - 1; r++) {
      const a = rows[r]!;
      const b = rows[r + 1]!;
      for (let i = 0; i < segs; i++) {
        const k = (i + 1) % segs;
        idx.push(a[i]!, a[k]!, b[k]!, a[i]!, b[k]!, b[i]!);
      }
    }
    const cBot = pos.length / 3;
    pos.push(cane.x, cane.z, 0);
    norm.push(0, 0, -1);
    const first = rows[0]!;
    for (let i = 0; i < segs; i++) idx.push(cBot, first[(i + 1) % segs]!, first[i]!);
    const cTop = pos.length / 3;
    pos.push(cane.x, cane.z, cane.height);
    norm.push(0, 0, 1);
    const last = rows[rows.length - 1]!;
    for (let i = 0; i < segs; i++) idx.push(cTop, last[i]!, last[(i + 1) % segs]!);
  }
  return { kind: 'custom' as const, positions: pos, normals: norm, indices: idx };
}

export const bambooCane = defineShape({
  name: 'bamboo-cane',
  about: 'A fluted bamboo stem with curved collars and a moving band of reflected light.',
  params: { joints: 5, front: 0.5, width: 0.65, shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float h = uv.y * 0.5 + 0.5;
  float x = uv.x;
  float z = h * p_joints + 0.045 * (1.0 - x*x);
  float joint = abs(fract(z + 0.5) - 0.5);
  float rim = 1.0 - smoothstep(0.034, 0.079, joint);
  float radius = p_width * (1.04 - 0.18*h + 0.16*rim + 0.08*cos(6.283*z));
  float d = max(abs(x)-radius, (abs(uv.y)-0.976)*6.0);
  float side = x / max(radius,0.001);
  float lit = 1.0 - smoothstep(0.0, 0.94, abs(side+0.32));
  float stripe = 1.0 - smoothstep(0.02,0.10,abs(side+0.57));
  float band = 1.0 - smoothstep(0.0,0.165,abs(h-p_front));
  vec3 stem = mix(c0, c1, 0.12 + 0.56*lit + 0.19*stripe);
  stem = mix(stem, c0, 1.0-smoothstep(0.01,0.027,abs(joint-0.06)));
  stem = mix(stem, c2, rim*0.76 + 0.12*stripe);
  return vec4(inked(mix(stem, c2, band*p_shine), d), fill(d));
}`,
});
