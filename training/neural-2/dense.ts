// y[to] = W[0..to) + sum x[i]*W[(i+1)*to ..]; pointers in bytes
export function dense(x: usize, from: i32, to: i32, W: usize, y: usize): void {
  memory.copy(y, W, to << 2);
  const n: usize = to << 2;
  for (let i = 0; i < from; i++) {
    const v = load<f32>(x + (i << 2)); if (v == 0) continue;
    const s = f32x4.splat(v); const w = W + <usize>(i + 1) * n;
    for (let o: usize = 0; o < n; o += 16) v128.store(y + o, f32x4.add(v128.load(y + o), f32x4.mul(s, v128.load(w + o))));
  }
}
