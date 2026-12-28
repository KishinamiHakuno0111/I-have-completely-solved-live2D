// Shared by the public mesh inspector and the full R1 player.
// Keep the sampling pitch in *master pixels*, independent of camera zoom.
const gridSteps = [14, 14, 14, 6, 15, 8, 8, 5, 7, 7, 7, 9, 5, 9, 3];
function makeGrid({ id, rect }) {
  const step = gridSteps[id];
  const nx = Math.ceil(rect[2] / step),
    ny = Math.ceil(rect[3] / step);
  const pts = new Float32Array((nx + 1) * (ny + 1) * 2),
    tri = new Uint32Array(nx * ny * 6);
  let n = 0,
    t = 0;
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      pts[n++] = i / nx;
      pts[n++] = j / ny;
      if (!i || !j) continue;
      let a = j * (nx + 1) + i,
        b = a - nx - 1;
      tri[t++] = b - 1;
      tri[t++] = b;
      tri[t++] = a;
      tri[t++] = b - 1;
      tri[t++] = a;
      tri[t++] = a - 1;
    }
  return { pts, tri, nx, ny };
}
if (typeof module !== 'undefined') module.exports = { makeGrid, gridSteps };
