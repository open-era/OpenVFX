import { defineShape } from '../core/define.ts';

// Two floor shapes for the beacon route: the light the beam throws on the floor (a swept wedge and the spot where
// it touches down) and the dotted path laid across the floor, whose dots flare as the beam crosses them.
// Both lie in the ground plane and work in quad coordinates: uv -1..1 spans the quad (SIZE units), so the effect
// passes lengths as shares of the quad half-size (about the square's radius) and a quad that shrinks closes it
// cleanly. The 2D drawing is the same design projected flat. Colour comes from the theme roles only.

/** The light thrown across the floor: a wedge trailing behind the sweeping beam and a pool where it lands. */
export const beaconSpill = defineShape({
  name: 'beacon-spill',
  about:
    'The beam\'s throw on the floor: a swept wedge behind the rotating beam and a bright contact pool at its reach. ' +
    'c0 the body of the wedge, c1 its faded far tail, c2 the leading ray and the contact pool. All lengths are shares ' +
    'of the quad half-size; placed in ground space.',
  params: {
    /** Beam direction on the floor, radians from +x; animate it to rotate the wedge. */
    beam: 0,
    /** Reach of the light along the floor, as a share of the quad half-size. */
    reach: 0.8,
    /** Length of the swept tail behind the beam, radians. */
    trail: 1.6,
    /** Inner radius cleared round the beacon foot, as a share of the quad half-size. */
    hub: 0.15,
    /** Radius of the contact pool where the beam meets the floor, as a share of the quad half-size. */
    pool: 0.13,
    /** 1 on flat themes (solid sector and pool), 0 on glowing themes. */
    solid: 0,
  },
  thin: 'pool',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float delta = mod(ang - p_beam + 3.14159265, 6.2831853) - 3.14159265;
  float tl = max(p_trail, 0.02);
  float behind = clamp(-delta / tl, 0.0, 1.0);
  float live = step(0.001, p_reach) * step(0.001, p_pool);
  vec2 contact = p_reach * vec2(cos(p_beam), sin(p_beam));
  vec2 dq = uv - contact;
  float poolD = length(dq) - p_pool;
  float radial = smoothstep(p_hub, p_hub + min(0.055, p_reach * 0.35), r) * (1.0 - smoothstep(p_reach * 0.86, p_reach, r));
  float trail = delta <= 0.0 ? pow(1.0 - behind, 1.55) : 0.0;
  float lead = exp(-abs(delta) / 0.045);
  float softWedge = (trail * 0.68 + lead * 0.8) * radial;
  float softPool = exp(-dot(dq, dq) / max(p_pool * p_pool * 0.45, 1e-6));
  vec3 softC = mix(c2, c0, smoothstep(0.0, 0.16, behind));
  softC = mix(softC, c1, smoothstep(0.42, 0.95, behind));
  softC = mix(softC, c2, clamp(softPool * 0.85 + lead * radial * 0.4, 0.0, 1.0));
  float softA = clamp(softWedge + softPool * 0.9, 0.0, 1.0) * live;
  // Flat themes: a shorter solid wedge in two shades and a smaller solid pool.
  float tlF = tl * 0.55;
  float flatPoolD = length(dq) - p_pool * 0.82;
  float arc = (delta <= 0.0 ? max(delta, -delta - tlF) : delta) * r;
  float wedgeD = max(arc, max(r - p_reach, p_hub - r));
  float flatD = min(wedgeD, flatPoolD);
  float flatBehind = clamp(-delta / max(tlF, 0.02), 0.0, 1.0);
  vec3 flatC = mix(c2, c0, smoothstep(0.0, 0.16, flatBehind));
  flatC = mix(flatC, c1, smoothstep(0.55, 0.92, flatBehind));
  flatC = mix(flatC, c2, fillw(flatPoolD, 0.14));
  float flatA = fillw(flatD, 0.2) * live;
  vec3 rgb = mix(softC, flatC, S);
  float a = mix(softA, flatA, S);
  return vec4(inked(rgb, mix(1.0, flatD, S) * 2.4), a);
}`,
});

/** The dotted route on the floor: dots along a bowed arc that flare as the rotating beam sweeps over them. */
export const dottedRoute = defineShape({
  name: 'dotted-route',
  about:
    'A dotted path laid on the floor in ground space: c0 the resting dots, c1 the warm afterglow and halo, c2 the ' +
    'hot core of a dot the beam is on. beam is the beam direction (radians); dots, span, radius, wander, dot, trail ' +
    'and start shape the route and its highlight; lengths are shares of the quad half-size.',
  params: {
    /** Beam direction on the floor, radians from +x; animate it with the spill so the dots flare in step. */
    beam: 0,
    /** Number of dots along the route (rounded, 6 to 16). */
    dots: 12,
    /** Angular length of the route, radians. */
    span: 4.2,
    /** Mean distance of the route from the beacon, as a share of the quad half-size. */
    radius: 0.78,
    /** How far the route bows inward toward the beacon, as a share of radius. */
    wander: 0.22,
    /** Radius of one dot, as a share of the quad half-size. */
    dot: 0.05,
    /** How long a dot keeps glowing after the beam passes it, radians. */
    trail: 1.6,
    /** Angle where the route starts, radians. */
    start: 0,
    /** 1 on flat themes (solid dots with a hard edge), 0 on glowing themes. */
    solid: 0,
  },
  thin: 'dot',
  glsl: `vec3 routeDot(float k, float n, vec2 uv, float grow) {
  float s = n > 1.5 ? k / (n - 1.0) : 0.5;
  float th = p_start + s * p_span;
  float rr = p_radius * (1.0 - p_wander * sin(3.14159265 * s));
  vec2 c = rr * vec2(cos(th), sin(th));
  float g = mod(th - p_beam + 3.14159265, 6.2831853) - 3.14159265;
  float after = clamp(-g / max(p_trail, 0.02), 0.0, 1.0);
  float glowT = g <= 0.0 ? pow(1.0 - after, 1.15) * 0.95 : 0.0;
  float spike = exp(-abs(g) / 0.085);
  float lit = clamp(glowT + spike, 0.0, 1.0);
  float r = p_dot * (1.0 + grow * lit);
  float d = length(uv - c) - r;
  return vec3(d, lit, spike);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float n = floor(p_dots + 0.5);
  float grow = mix(0.8, 1.15, S);
  float best = 1e9;
  float lit = 0.0;
  float spike = 0.0;
  for (int i = 0; i < 8; i++) {
    for (int j = 0; j < 2; j++) {
      float k = float(i * 2 + j);
      if (k < n) {
        vec3 t = routeDot(k, n, uv, grow);
        if (t.x < best) { best = t.x; lit = t.y; spike = t.z; }
      }
    }
  }
  float dotR = p_dot * (1.0 + grow * lit);
  float vis = step(0.6 * px, dotR) * step(0.5, n) * step(0.0004, p_dot);
  float share = max(dotR, 0.015);
  vec3 hotC = mix(c1, c2, clamp(spike * 0.85 + lit * 0.45, 0.0, 1.0));
  vec3 softC = mix(c0, hotC, clamp(lit * 1.25, 0.0, 1.0));
  float softGlow = EDGE * 0.7 * halo(max(best, 0.0), share * 2.0) * (0.45 + 0.55 * lit);
  float softA = max(fillw(best, share), softGlow * 0.8) * vis;
  vec3 flatC = mix(c0, mix(c1, c2, clamp(spike * 0.8 + lit * 0.4, 0.0, 1.0)), clamp(lit * 1.25, 0.0, 1.0));
  float flatA = fillw(best, share) * vis;
  vec3 rgb = mix(softC, flatC, S);
  float a = mix(softA, flatA, S);
  return vec4(inked(rgb, mix(1.0, best, S) * 3.2), a);
}`,
});
