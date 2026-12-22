import { defineShape } from '../core/define.ts';

export const watchTower = defineShape({
  name: 'shoal-watch-tower',
  about: 'A tapered striped tower with a gallery, lantern room and peaked copper roof.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float wall = max(x - (0.38 - 0.21*y), abs(y+0.24)-0.62);
  float foot = max(x-0.70, abs(y+0.87)-0.07);
  float deck = max(x-0.64, abs(y-0.39)-0.05);
  float house = max(x-0.35, abs(y-0.58)-0.16);
  float rail = max(x-0.60,abs(y-0.53)-0.018);
  float post = max(abs(x-0.57)-0.029,abs(y-0.46)-0.08);
  float roof = max(y + 0.36*x - 0.91, 0.72-y);
  float finial = max(x-0.038,abs(y-0.91)-0.067);
  float d = min(min(min(wall,foot), min(deck,house)),min(min(rail,post),min(roof,finial)));
  float band = step(0.53,fract((y+0.12)*1.95));
  vec3 masonry = mix(c2,c0,band)*(0.47+0.53*smoothstep(-0.20,0.09,uv.x-0.04*y));
  vec3 col = mix(c1*0.59,masonry,fillw(wall,0.18));
  col = mix(col,c0,fillw(roof,0.16));
  col = mix(col,c2,fillw(house+0.022,0.11));
  float door = max(abs(uv.x-0.09)-0.105,abs(y+0.73)-0.14);
  float slit = max(abs(uv.x-0.05)-0.049, abs(abs(y+0.045)-0.245)-0.062);
  col = mix(col,c1*0.3,fillw(min(door,slit),0.09));
  return vec4(inked(col,d*2.3),fillw(d,0.25));
}`,
});

export const marineFan = defineShape({
  name: 'shoal-lantern-fan',
  about: 'A slanting fan of rays from a narrow lens to the waterline.',
  params: { shift: 2, spread: 1, haze: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv*SIZE;
  float t = 0.5-0.62*uv.y;
  float w = max(0.001,0.05*SIZE.y + p_spread*clamp(t,0.0,1.0));
  float x = (q.x - (t-0.5)*p_shift)/w;
  float d = max((abs(x)-1.0)*w, abs(t-0.5)-0.5);
  float streak = 0.5+0.5*cos(17.0*x+0.4*cos(8.0*x));
  float ray = 1.0-smoothstep(0.0,0.18,abs(x+0.24));
  vec3 hue = mix(c0,c1,smoothstep(0.15,1.0,t)*0.78);
  vec3 col = mix(hue,c2,0.76*(1.0-t)+0.19*ray);
  float a = p_haze*(1.0-0.51*t)*(0.8+0.2*streak+0.24*ray);
  if (EDGE < 0.2) {
    col = mix(hue,c2,0.33+0.5*step(0.86,abs(x))+0.17*step(0.62,ray));
    a = 1.0;
  }
  return vec4(col,fillw(d,0.33)*min(a,1.0));
}`,
});

export const tidePool = defineShape({
  name: 'shoal-tide-pool',
  about: 'An elliptical patch of lit sea broken into short dancing reflections along its rim.',
  params: { phase: 0, ripples: 9 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv*1.61;
  float row = q.y*p_ripples;
  float ripple = sin(row*3.14+1.7*sin(7.0*q.x+p_phase)+p_phase);
  float radius = length(q);
  // At the end of the sweep the waves become subpixel; settle them into a smooth oval.
  float detail = smoothstep(0.18,0.72,SIZE.y);
  float d = radius-0.95+detail*(0.043*ripple+0.029*sin(row*7.0-p_phase));
  float band = smoothstep(0.64,0.96,ripple);
  float foam = max(band*smoothstep(0.5,0.89,radius),1.0-smoothstep(0.0,0.05,abs(d+0.09)));
  vec3 col = mix(c2,c0,smoothstep(0.04,0.96,radius));
  col = mix(col,c1,0.14+0.45*smoothstep(0.5,1.0,-q.y));
  col = mix(col,c2,foam*0.84);
  float a = fillw(d,0.38);
  if (EDGE > 0.2) a = max(a*(1.0-0.58*smoothstep(0.6,1.0,radius)),0.28*halo(max(d,0.0),0.14));
  return vec4(inked(col,2.0*d),a*(1.0-smoothstep(1.04,1.20,radius)));
}`,
});

export const swimmer = defineShape({
  name: 'shoal-fork-tail',
  about: 'A fish with a flexing forked tail, swept dorsal fin and a sunlit back, clipped to the passing pool.',
  params: { beat: 0, dx: 0, dy: 0, rx: 1, ry: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y-p_beat*smoothstep(-0.1,0.88,x);
  float body = (length(vec2((x+0.19)/0.69,y/(0.40-0.16*x)))-1.0)*0.45;
  float fork = max(0.30-x, x-0.63-0.48*abs(y));
  float tail = max(fork, max(abs(y)-0.08-1.12*(x-0.30), abs(y)+0.58*x-1.10));
  float fin = max(max(-0.22-x, x-0.27),max(y-0.57-0.72*x,0.21+1.82*(x-0.1)-y));
  float d = min(body,min(tail,fin));
  float r = length(vec2(p_dx,p_dy)+uv*vec2(p_rx,p_ry));
  float edge = smoothstep(0.19,0.4,y+0.11*x);
  vec3 col = mix(c0*0.23,c1,0.68*edge);
  float eye = length(vec2(x+0.61,(y-0.064)*0.58))-0.047;
  col = mix(col,c2,fillw(eye,0.10));
  float lit = EDGE < 0.2 ? fillw(r-0.90,0.18) : 1.0-smoothstep(0.65,0.99,r);
  return vec4(inked(col,d),fillw(d,0.3)*lit);
}`,
});

/**
 * Turned 3D lighthouse tower (footing, tapered shaft, gallery deck, lantern pedestal,
 * sloped roof, finial) resting on z = 0 with its lantern room near z = 0.9.
 * Uses close-spaced rings so architectural edges stay crisp instead of pillowy.
 */
export function lighthouseBaseLathe(): { kind: 'lathe'; profile: [number, number][]; segments: number } {
  return {
    kind: 'lathe',
    segments: 10,
    profile: [
      [0, 0],
      [0.21, 0],
      [0.21, 0.06],
      [0.205, 0.068],
      [0.165, 0.072],
      [0.1, 0.72],
      [0.19, 0.728],
      [0.19, 0.78],
      [0.185, 0.788],
      [0.092, 0.794],
      [0.092, 0.98],
      [0.165, 0.988],
      [0.022, 1.11],
      [0.018, 1.19],
      [0, 1.19],
    ],
  };
}

/**
 * Turned masonry stripe bands and lantern glass cylinder wrapping `lighthouseBaseLathe`
 * in one draw item, joined along an inner spine of radius 0.004 so lathe stays valid.
 */
export function lighthouseBandsLathe(): { kind: 'lathe'; profile: [number, number][]; segments: number } {
  return {
    kind: 'lathe',
    segments: 10,
    profile: [
      [0, 0.19],
      [0.162, 0.194],
      [0.162, 0.2],
      [0.145, 0.35],
      [0.004, 0.356],
      [0.004, 0.484],
      [0.132, 0.49],
      [0.115, 0.64],
      [0.004, 0.646],
      [0.004, 0.796],
      [0.108, 0.802],
      [0.108, 0.978],
      [0, 0.984],
    ],
  };
}
