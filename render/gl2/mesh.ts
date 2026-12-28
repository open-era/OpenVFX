import type { Frame, MeshItem } from '../../core/frame.ts';
import { meshUniforms } from '../../core/glsl-mesh.ts';
import { meshGeometry } from '../../core/mesh-geometry.ts';
import type { MeshKind } from '../../core/mesh-geometry.ts';

export function meshBuffers(gl: WebGL2RenderingContext) {
  const buffers = new Map<MeshKind | 'silhouette', { vao: WebGLVertexArrayObject; points: WebGLBuffer }>();
  let uploaded: Float32Array | undefined;
  let transforms: WebGLBuffer | null = gl.createBuffer();
  const data = new Float32Array(48);
  const zero = new Float32Array(12);
  function bind(kind: MeshItem['geometry'], instances: Float32Array): number {
    if (gl.isContextLost()) return 0;
    transforms ??= gl.createBuffer();
    if (!transforms) return 0;
    const key = typeof kind === 'string' ? kind : 'silhouette';
    const vertices = meshGeometry(kind, true);
    const cached = buffers.get(key);
    if (!cached) {
      const vao = gl.createVertexArray(), points = gl.createBuffer();
      if (!vao || !points) {
        if (vao) gl.deleteVertexArray(vao);
        if (points) gl.deleteBuffer(points);
        return 0;
      }
      buffers.set(key, { vao, points });
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, points);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, key === 'silhouette' ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      if (key === 'silhouette') uploaded = vertices;
      for (let i = 0; i < 2; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, transforms);
      for (let i = 0; i < 3; i++) {
        gl.enableVertexAttribArray(i + 2);
        gl.vertexAttribPointer(i + 2, 4, gl.FLOAT, false, 48, i * 16);
        gl.vertexAttribDivisor(i + 2, 1);
      }
    } else {
      gl.bindVertexArray(cached.vao);
      if (key === 'silhouette' && uploaded !== vertices) {
        gl.bindBuffer(gl.ARRAY_BUFFER, cached.points);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
        uploaded = vertices;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, transforms);
    }
    gl.bufferData(gl.ARRAY_BUFFER, instances, gl.DYNAMIC_DRAW);
    return vertices.length / 6;
  }
  return {
    draw(frame: Frame, item: MeshItem, location: WebGLUniformLocation | null) {
      const count = bind(item.geometry, item.instances);
      if (!count) return;
      meshUniforms(frame, item, data);
      gl.uniform4fv(location, data);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, count, item.count);
    },
    prime() {
      if (!bind('shards', zero)) return;
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, 1);
    },
    dispose() {
      for (const { vao, points } of buffers.values()) { gl.deleteVertexArray(vao); gl.deleteBuffer(points); }
      buffers.clear();
      if (transforms) gl.deleteBuffer(transforms);
      transforms = null;
      uploaded = undefined;
    },
  };
}
