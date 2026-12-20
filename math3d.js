/* Minimal allocation-friendly 3D math helpers for Direkita 3D */
(function (root) {
  'use strict';

  const DEG = Math.PI / 180;

  function mat4Identity(out) {
    const m = out || new Float32Array(16);
    m.fill(0);
    m[0] = 1; m[5] = 1; m[10] = 1; m[15] = 1;
    return m;
  }

  function mat4Multiply(a, b, out) {
    const r = out || new Float32Array(16);
    for (let col = 0; col < 4; col++) {
      const c4 = col * 4;
      const b0 = b[c4], b1 = b[c4 + 1], b2 = b[c4 + 2], b3 = b[c4 + 3];
      r[c4]     = a[0] * b0 + a[4] * b1 + a[8]  * b2 + a[12] * b3;
      r[c4 + 1] = a[1] * b0 + a[5] * b1 + a[9]  * b2 + a[13] * b3;
      r[c4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      r[c4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return r;
  }

  function mat4FromTRS(tx, ty, tz, rxDeg, ryDeg, rzDeg, sx, sy, sz, out) {
    const m = out || new Float32Array(16);
    const rx = rxDeg * DEG;
    const ry = ryDeg * DEG;
    const rz = rzDeg * DEG;

    const cx = Math.cos(rx), sxr = Math.sin(rx);
    const cy = Math.cos(ry), syr = Math.sin(ry);
    const cz = Math.cos(rz), szr = Math.sin(rz);

    // Intrinsic / compositional order: R_y * R_x * R_z
    const r00 = cy * cz + syr * sxr * szr;
    const r10 = cx * szr;
    const r20 = -syr * cz + cy * sxr * szr;

    const r01 = -cy * szr + syr * sxr * cz;
    const r11 = cx * cz;
    const r21 = syr * szr + cy * sxr * cz;

    const r02 = syr * cx;
    const r12 = -sxr;
    const r22 = cy * cx;

    const ux = sx === undefined ? 1 : sx;
    const uy = sy === undefined ? 1 : sy;
    const uz = sz === undefined ? 1 : sz;

    m[0] = r00 * ux; m[1] = r10 * ux; m[2]  = r20 * ux; m[3]  = 0;
    m[4] = r01 * uy; m[5] = r11 * uy; m[6]  = r21 * uy; m[7]  = 0;
    m[8] = r02 * uz; m[9] = r12 * uz; m[10] = r22 * uz; m[11] = 0;
    m[12] = tx;      m[13] = ty;      m[14] = tz;       m[15] = 1;
    return m;
  }

  function mat4Perspective(fovRad, aspect, near, far, out) {
    const m = out || new Float32Array(16);
    m.fill(0);
    const f = 1 / Math.tan(fovRad * 0.5);
    const nf = 1 / (near - far);
    m[0] = f / aspect;
    m[5] = f;
    m[10] = (far + near) * nf;
    m[11] = -1;
    m[14] = 2 * far * near * nf;
    return m;
  }

  function mat4LookAt(eye, target, up, out) {
    const m = out || new Float32Array(16);
    let zx = eye[0] - target[0];
    let zy = eye[1] - target[1];
    let zz = eye[2] - target[2];
    const zLen = Math.hypot(zx, zy, zz) || 1;
    zx /= zLen; zy /= zLen; zz /= zLen;

    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    const xLen = Math.hypot(xx, xy, xz) || 1;
    xx /= xLen; xy /= xLen; xz /= xLen;

    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    m[0] = xx; m[1] = yx; m[2]  = zx; m[3]  = 0;
    m[4] = xy; m[5] = yy; m[6]  = zy; m[7]  = 0;
    m[8] = xz; m[9] = yz; m[10] = zz; m[11] = 0;
    m[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    m[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    m[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    m[15] = 1;
    return m;
  }

  function mat4NormalMat3(m, out) {
    const n = out || new Float32Array(9);
    const a00 = m[0], a01 = m[1], a02 = m[2];
    const a10 = m[4], a11 = m[5], a12 = m[6];
    const a20 = m[8], a21 = m[9], a22 = m[10];

    const b01 = a22 * a11 - a12 * a21;
    const b11 = -a22 * a10 + a12 * a20;
    const b21 = a21 * a10 - a11 * a20;

    let det = a00 * b01 + a01 * b11 + a02 * b21;
    if (!det) {
      n[0] = 1; n[1] = 0; n[2] = 0;
      n[3] = 0; n[4] = 1; n[5] = 0;
      n[6] = 0; n[7] = 0; n[8] = 1;
      return n;
    }
    det = 1 / det;
    n[0] = b01 * det;
    n[1] = (-a22 * a01 + a02 * a21) * det;
    n[2] = (a12 * a01 - a02 * a11) * det;
    n[3] = b11 * det;
    n[4] = (a22 * a00 - a02 * a20) * det;
    n[5] = (-a12 * a00 + a02 * a10) * det;
    n[6] = b21 * det;
    n[7] = (-a21 * a00 + a01 * a20) * det;
    n[8] = (a11 * a00 - a01 * a10) * det;
    return n;
  }

  function transformPoint(m, x, y, z, out) {
    const r = out || [0, 0, 0];
    r[0] = m[0] * x + m[4] * y + m[8]  * z + m[12];
    r[1] = m[1] * x + m[5] * y + m[9]  * z + m[13];
    r[2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    return r;
  }

  function damp(cur, target, speed, dt) {
    return cur + (target - cur) * (1 - Math.exp(-speed * dt));
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  root.PranaMath = {
    DEG,
    mat4Identity,
    mat4Multiply,
    mat4FromTRS,
    mat4Perspective,
    mat4LookAt,
    mat4NormalMat3,
    transformPoint,
    damp,
    clamp
  };
})(window);
