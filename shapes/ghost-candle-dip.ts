import { defineShape } from '../core/define.ts';

/** Turn the pillar, its two wax runs and the bent wick as one batch per candle.
 * Each ring is [centre x, centre away, height, radius, lip ripple, normal lift]. */
export function vigilWax(w: number, h: number, run: number) {
  const positions: number[] = [], normals: number[] = [], indices: number[] = [];
  type Ring = [number, number, number, number, number, number];
  function turn(sides: number, rings: Ring[]) {
    const start = positions.length / 3;
    for (const [row, [x, y, z, radius, ripple, lift]] of rings.entries()) {
      const base = start + row * sides;
      for (let i = 0; i < sides; i++) {
        const angle = 2 * Math.PI * i / sides;
        const c = Math.cos(angle), s = Math.sin(angle);
        positions.push((x + c * radius) * w, (y + s * radius) * w,
          (z + ripple * Math.sin(4.37 * c + run * 8)) * h);
        normals.push(c, s, lift);
        if (row) {
          const a = base + i, b = base + (i + 1) % sides;
          indices.push(a - sides, b - sides, a, a, b - sides, b);
        }
      }
    }
    // The pool and underside are flat, not continuations of the rounded wall.
    for (const end of [0, rings.length - 1]) {
      const cap = positions.length / 3;
      const base = 3 * (start + end * sides);
      positions.push(...positions.slice(base, base + 3 * sides));
      for (let i = 0; i < sides; i++) normals.push(0, 0, end ? 1 : -1);
      for (let i = 1; i < sides - 1; i++) {
        if (end) indices.push(cap, cap + i, cap + i + 1);
        else indices.push(cap, cap + i + 1, cap + i);
      }
    }
  }
  turn(14, [[0, 0, 0, 0.81, 0, 0], [0, 0, 0.912, 0.81, 0.018, 0.12],
    [0, 0, 0.865, 0.46, 0, 5]]);
  function drip(x: number, length: number, radius: number) {
    const y = -Math.sqrt(0.81 ** 2 - x ** 2);
    const tip = 0.812 - 0.57 * length;
    turn(5, [[x, y, tip - 0.33 * radius, radius * 0.45, 0, -1],
      [x, y, tip, radius, 0, 0], [x, y, 0.897 + 0.018 * Math.sin(5.4 * x + run * 8), radius, 0, 1]]);
  }
  drip(-0.37, run, 0.145);
  drip(0.49, 0.19, 0.104);
  turn(4, [[0, 0, 0.85, 0.07, 0, 0], [-0.07, 0, 0.94, 0.07, 0, 0], [-0.117, 0, 1.014, 0.06, 0, 0.5]]);
  return { kind: 'custom' as const, positions, normals, indices };
}

/** A rolled pillar, with a pool of wax cut into the top and two runs down the side. */
export const vigilPillar = defineShape({
  name: 'vigil-pillar',
  about: 'A pillar candle with a curled wick and a scalloped lip of melting wax.',
  params: { heat: 1, run: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  // Leave space on every side for the filtered edge as the pillar contracts.
  float x = uv.x * 1.45;
  float y = uv.y * 1.45;
  float roundness = sqrt(max(0.0, 1.0 - x*x*1.52));
  float top = 0.66 + 0.032*sin(5.4*x + p_run*8.0);
  float column = max(abs(x)-0.81, max(y-top-0.09*roundness, -0.78-y-0.085*roundness));
  float lip = top - 0.095*roundness;
  float drip = min(length(vec2((x+0.37)*0.72, max(0.0, lip-y-p_run)))-0.105,
                   length(vec2((x-0.49)*0.72, max(0.0, lip-y-0.19)))-0.075);
  float glaze = min(lip-y+0.09, drip);
  float face = 0.16 + 0.57*roundness - 0.23*x;
  vec3 wax = mix(c1, c0, clamp(face*(0.67+0.23*y+0.19*p_heat),0.0,1.0));
  wax = mix(wax, c2, 0.24*fillw(abs(x+0.49)-0.068,0.13));
  wax = mix(wax, c1, 0.52*stroke(glaze,0.048));
  wax = mix(wax, mix(c0,c2,0.26+0.5*p_heat), fillw(glaze,0.16));
  wax = mix(wax, mix(c1,c0,0.46*p_heat), fillw(length(vec2(x*0.82,(y-top)*6.0))-0.48,0.16));
  float wick = max(abs(x+0.12*sin((y-0.65)*7.0))-0.07,abs(y-0.78)-0.14);
  float d = min(column,wick);
  return vec4(inked(mix(wax,c1,fillw(wick,0.1)),d*1.4),fillw(d,0.26));
}`,
});

export const vigilTongue = defineShape({
  name: 'vigil-tongue',
  about: 'A flame curling away from a fixed wick, with a bright inner tongue.',
  params: { lean: 0, curl: 0 },
  glsl: `vec4 shape(vec2 point) {
  vec2 uv = point*1.55;
  float t = clamp((uv.y+0.86)/1.71,0.0,1.0);
  float x = uv.x - p_lean*t*t - p_curl*sin(6.28*t)*t;
  float radius = 0.86*sqrt(t)*(1.0-t)*(1.21-0.65*t);
  float d = max(abs(x)-radius,abs(uv.y-0.005)-0.855);
  float inner = length(vec2((x+0.023)*2.55,uv.y+0.44))-0.41;
  vec3 fire = mix(c0,c1,smoothstep(0.18,0.93,t));
  fire = mix(fire,c2,fillw(inner,0.4));
  float light = 0.53*EDGE*halo(max(0.0,d),0.26);
  return vec4(inked(fire,d*1.8),max(fillw(d,0.34),light));
}`,
});

export const vigilGlints = defineShape({
  name: 'vigil-glints',
  about: 'Two solid diamonds of reflected light bracketing a taper in flat styles.',
  params: { offset: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(abs(uv.x)-p_offset,uv.y-0.14*sign(uv.x));
  float d = abs(p.x)+0.56*abs(p.y)-max(0.062,0.53*PIXEL);
  return vec4(c0,fillw(d,0.1));
}`,
});

export const vigilSpirit = defineShape({
  name: 'vigil-spirit',
  about: 'A hollow-eyed wisp with a floating hood and a divided, windblown train.',
  params: { wave: 0, drift: 1 },
  glsl: `vec4 shape(vec2 point) {
  vec2 uv = point*1.4;
  float t = clamp((0.26-uv.x)/1.21,0.0,1.0);
  float y = uv.y + t*(0.53 + 0.16*p_drift*sin(t*7.6+p_wave));
  vec2 head = vec2((uv.x-0.24)*1.18,uv.y-0.16);
  float hood = length(head)-0.62;
  float tail = max(abs(y+0.095)-0.46*(1.0-t),uv.x-0.28);
  float streamer = max(abs(y+0.48-0.29*t)-0.12*(1.0-t),uv.x-0.18);
  float d = max(-0.93-uv.x,min(hood,min(tail,streamer)));
  vec2 face = vec2((uv.x-0.31)*1.25,uv.y-0.17);
  float mask = length(face)-0.445;
  float eyes = length(vec2(abs(face.x)-0.182,face.y*0.56))-0.106;
  vec3 cloth = mix(c1,c0, smoothstep(-0.49,0.42,y));
  cloth = mix(cloth,c2,0.82*fillw(mask,0.35));
  cloth = mix(cloth,c1,fillw(eyes,0.08));
  cloth = mix(cloth,c2,0.72*stroke(d+0.046,0.065));
  float a = mix(1.0,0.64+0.36*fillw(eyes,0.08),EDGE);
  return vec4(inked(cloth,d*1.8),max(fillw(d,0.33)*a,0.32*EDGE*halo(max(d,0.0),0.22)));
}`,
});
