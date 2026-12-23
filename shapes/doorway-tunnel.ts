import { defineShape } from '../core/define.ts';

/**
 * A tunnel of successive doorway frames standing on a floor and receding along +z, drawn from a perspective camera.
 * The same geometry is drawn two ways by `mode`: 0 the frames themselves (an object), 1 the light pouring through
 * each opening (glowing rims inside each opening, a core of light, a bright far opening and a pool on the floor at
 * each threshold). Everything is computed in effect units inside the quad, so the drawing is the perspective
 * projection of a real 3D corridor: doors at depths z0 + k * spacing, world half-width `span`, height `height`,
 * standing on the floor at y = 0, camera at height `horizon` looking along +z, each opening narrowing by `narrow`
 * per step.
 */
export const doorwayTunnel = defineShape({
  name: 'doorway-tunnel',
  about: 'Successive doorway frames receding in perspective, or the light rims, glow, far opening and floor pools inside them.',
  params: {
    cam: 1.55,
    horizon: 0.58,
    z0: 0.3,
    spacing: 0.95,
    doors: 4,
    open: 0.84,
    narrow: 0.9,
    span: 0.86,
    height: 1.62,
    front: -0.4,
    mode: 0,
    bloom: 1,
  },
  glsl: `float sdRect(vec2 q, vec2 h) {
  vec2 d = abs(q) - h;
  return max(d.x, d.y);
}
float doorPulse(float zk) {
  float w = 0.16 + 0.30 * p_spacing;
  float dz = (zk - p_front) / w;
  return 0.26 + 0.74 * exp(-dz * dz);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  float invS = 1.0 / max(SIZE.x, 1e-4);
  float doors = floor(p_doors + 0.5);
  float gloss = smoothstep(0.12, 0.55, EDGE);
  vec3 accC = vec3(0.0);
  float accA = 0.0;
  if (p_mode < 0.5) {
    for (int i = 0; i < 6; i++) {
      float kf = float(i);
      if (kf < doors - 0.01) {
        float zk = p_z0 + kf * p_spacing;
        float fk = p_cam / max(p_cam + zk, 1e-3);
        float ak = p_open * pow(p_narrow, kf);
        float ow = p_span * fk;
        float ocy = (p_height * 0.5 - p_horizon) * fk;
        float oh = p_height * 0.5 * fk;
        float iw = ow * ak;
        float icy = (p_height * ak * 0.5 - p_horizon) * fk;
        float ih = p_height * ak * 0.5 * fk;
        float yw = p_horizon + p.y / max(fk, 1e-3);
        float flare = (1.0 - smoothstep(0.03, 0.26, yw)) * 0.05 * fk;
        float dOut = sdRect(p - vec2(0.0, ocy), vec2(ow + flare, oh));
        float dIn = sdRect(p - vec2(0.0, icy), vec2(iw, ih));
        float dBand = max(dOut, -dIn);
        float bandCov = fillw(dBand * invS, 0.18);
        float bw = max(0.02, 0.5 * ((ow - iw) + (oh - ih)));
        float t = clamp(dIn / max(bw, 1e-3), 0.0, 1.0);
        float pulse = doorPulse(zk);
        vec3 body = mix(c1 * 1.0, c0 * 0.84, smoothstep(0.02, 0.64, t));
        body = mix(body, c1, 0.55 * (1.0 - smoothstep(0.0, 0.26, t)));
        float detail = clamp((bw - 2.4 * PIXEL * SIZE.x) / max(bw, 1e-3), 0.0, 1.0);
        float gW = max(0.009 * fk, 0.5 * PIXEL * SIZE.x);
        float gd = abs(dIn - bw * 0.56) - gW;
        body = mix(body, body * 0.56, fillw(gd * invS, 0.06) * detail * 0.85);
        float lipW = 0.026 * (0.45 + 0.55 * fk) * (1.0 + 0.35 * pulse);
        float lipD = max(-dIn, dIn - lipW);
        float lipCov = fillw(lipD * invS, 0.10);
        vec3 lipCol = mix(c2, c1, 0.22 * (1.0 - pulse));
        vec3 fc = mix(body, lipCol, lipCov);
        fc = inked(fc, dBand * invS);
        fc *= 0.82 + 0.24 * pulse;
        float outD = max(dBand, 0.0);
        float glowA = gloss * 0.36 * p_bloom * pulse * halo(outD, 0.07) * step(0.0, dBand);
        float cov = max(bandCov, glowA);
        vec3 col = mix(fc, c2, clamp(glowA / max(bandCov + glowA, 1e-3), 0.0, 1.0));
        float vis = cov * (1.0 - accA);
        accC += col * vis;
        accA += vis;
      }
    }
  } else {
    for (int i = 0; i < 6; i++) {
      float kf = float(i);
      if (kf < doors - 0.01) {
        float zk = p_z0 + kf * p_spacing;
        float fk = p_cam / max(p_cam + zk, 1e-3);
        float ak = p_open * pow(p_narrow, kf);
        float ow = p_span * fk;
        float iw = ow * ak;
        float icy = (p_height * ak * 0.5 - p_horizon) * fk;
        float ih = p_height * ak * 0.5 * fk;
        float pulse = doorPulse(zk);
        vec2 q = p - vec2(0.0, icy);
        float dIn = sdRect(q, vec2(iw, ih));
        float inside = fillw(dIn * invS, 0.5);
        vec2 oc = q / vec2(max(iw, 1e-3), max(ih, 1e-3));
        float g = clamp(length(oc), 0.0, 1.0);
        float coreA = gloss * inside * p_bloom * (0.30 + 0.70 * pulse) * halo(g, 1.15) * 0.72;
        vec3 coreCol = mix(c0, c2, smoothstep(0.0, 0.9, g));
        float rimW = 0.010 + 0.022 * fk;
        float rimD = max(dIn, -(dIn + rimW));
        float rimCov = fillw(rimD * invS, 0.10);
        float tr = clamp(-dIn / max(rimW, 1e-3), 0.0, 1.0);
        vec3 rimCol = mix(c0, c1, 0.8 * tr) * (0.60 + 0.50 * pulse);
        float lastDoor = step(doors - 1.5, kf);
        float farA = lastDoor * inside;
        vec3 farCol = mix(c0, c1, smoothstep(0.0, 0.85, g)) * (0.80 + 0.24 * pulse);
        float fpool = p_cam / max(p_cam + zk - 0.18 * p_spacing, 1e-3);
        vec2 pc = vec2(0.0, -p_horizon * fpool);
        float rx = max(p_span * ak * 0.95 * fpool, 1e-3);
        float ry = max(0.11 * fpool + 0.02, 1e-3);
        vec2 pq = (p - pc) / vec2(rx, ry);
        float poolD = (length(pq) - 1.0) * min(rx, ry);
        float poolCov = fillw(poolD * invS, 0.28);
        vec3 poolCol = mix(c1, c0, clamp(length(pq), 0.0, 1.0)) * (0.58 + 0.44 * pulse);
        vec3 lc = coreCol * coreA;
        float la = coreA;
        lc = farCol * farA + lc * (1.0 - farA);
        la = farA + la * (1.0 - farA);
        lc = rimCol * rimCov + lc * (1.0 - rimCov);
        la = rimCov + la * (1.0 - rimCov);
        lc = poolCol * poolCov + lc * (1.0 - poolCov);
        la = poolCov + la * (1.0 - poolCov);
        float farGlow = lastDoor * gloss * p_bloom * (0.40 + 0.60 * pulse) * 0.5 * halo(max(dIn, 0.0), 0.16);
        lc += c0 * farGlow * (1.0 - la);
        la = min(1.0, la + farGlow * (1.0 - la));
        float vis = 1.0 - accA;
        accC += lc * vis;
        accA += la * vis;
      }
    }
  }
  return vec4(accC / max(accA, 1e-3), clamp(accA, 0.0, 1.0));
}`,
});
