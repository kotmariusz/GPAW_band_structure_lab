// Eigenvalues of a real symmetric matrix: Householder reduction, then implicit QL steps.

/** a: n x n matrix as a flat array (it is overwritten). Returns the eigenvalues in ascending order. */
export function eigenvalues(a, n) {
  const d = new Float64Array(n), e = new Float64Array(n);
  for (let i = n - 1; i > 0; i--) {                // turn row i into a single off-diagonal element
    let h = 0, scale = 0;
    for (let k = 0; k < i; k++) scale += Math.abs(a[i * n + k]);
    if (i === 1 || scale === 0) { e[i] = a[i * n + i - 1]; continue; }
    for (let k = 0; k < i; k++) { a[i * n + k] /= scale; h += a[i * n + k] ** 2; }
    let f = a[i * n + i - 1], g = f >= 0 ? -Math.sqrt(h) : Math.sqrt(h);
    e[i] = scale * g;
    h -= f * g;
    a[i * n + i - 1] = f - g;
    f = 0;
    for (let j = 0; j < i; j++) {
      g = 0;
      for (let k = 0; k <= j; k++) g += a[j * n + k] * a[i * n + k];
      for (let k = j + 1; k < i; k++) g += a[k * n + j] * a[i * n + k];
      e[j] = g / h;
      f += e[j] * a[i * n + j];
    }
    const s = f / (h + h);
    for (let j = 0; j < i; j++) {
      f = a[i * n + j];
      e[j] = g = e[j] - s * f;
      for (let k = 0; k <= j; k++) a[j * n + k] -= f * e[k] + g * a[i * n + k];
    }
  }
  for (let i = 0; i < n; i++) d[i] = a[i * n + i];
  for (let i = 1; i < n; i++) e[i - 1] = e[i];
  e[n - 1] = 0;
  for (let l = 0; l < n; l++) {                    // rotate the off-diagonal elements away
    for (let round = 0; round < 60; round++) {
      let m = l;
      while (m < n - 1 && Math.abs(e[m]) > 1e-14 * (Math.abs(d[m]) + Math.abs(d[m + 1]))) m++;
      if (m === l) break;
      let g = (d[l + 1] - d[l]) / (2 * e[l]), r = Math.hypot(g, 1), s = 1, c = 1, p = 0, i;
      g = d[m] - d[l] + e[l] / (g + (g >= 0 ? r : -r));
      for (i = m - 1; i >= l; i--) {
        const f = s * e[i], b = c * e[i];
        e[i + 1] = r = Math.hypot(f, g);
        if (r === 0) { d[i + 1] -= p; e[m] = 0; break; }
        s = f / r; c = g / r;
        g = d[i + 1] - p;
        r = (d[i] - g) * s + 2 * c * b;
        p = s * r;
        d[i + 1] = g + p;
        g = c * r - b;
      }
      if (r === 0 && i >= l) continue;
      d[l] -= p; e[l] = g; e[m] = 0;
    }
  }
  return d.sort();
}
