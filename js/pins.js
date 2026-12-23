/* Where the faces go on the minimap (no drawing). Spread-out racers sit exactly where they are. A bunch lines up along the road
   in running order, two abreast with the second of each pair half a step back, centred on where the bunch really is */
{
  const { mod } = Track;
  let L, point, first = -1; Track.follow(t => { L = t.L; point = t.point; first = -1; });

  /* racers; fit: world to map; scale: map pixels per metre; size(r): radius in pixels; dt. Returns [{ r, x, y, size }] from first to last */
  function layout(racers, fit, scale, size, dt) {
    const n = racers.length, round = racers.map(r => ({ r, s: r.s, size: size(r) })).sort((a, b) => b.s - a.s || a.r.id - b.r.id);
    // Start behind the longest empty stretch of road; with everyone on the same lap that is the leader, so order here is order in the race
    let start = 0, best = -1;
    round.forEach((q, i) => { const gap = n > 1 ? mod(round[(i + n - 1) % n].s - q.s, L) || (i ? 0 : L) : L, g = gap * (q.r.id === first ? 1.25 : 1); if (g > best) { best = g; start = i; } });
    const row = [...round.slice(start), ...round.slice(0, start)]; first = row[0].r.id;
    row.forEach((q, i) => { q.u = i ? row[i - 1].u - mod(row[i - 1].s - q.s, L) * scale : 0; });

    // Closest arrangement that keeps the order and leaves each at least half a step behind the one before
    const need = (a, b) => (a.size + b.size) * 0.98, blocks = [];
    let push = 0;
    row.forEach((q, i) => {
      if (i) push += need(row[i - 1], q) * 0.52; q.push = push;
      let b = { sum: q.u + push, n: 1 }; 
      while (blocks.length && blocks.at(-1).sum / blocks.at(-1).n < b.sum / b.n) { const a = blocks.pop(); b = { sum: a.sum + b.sum, n: a.n + b.n }; }
      blocks.push(b);
    });
    let k = 0; for (const b of blocks) for (let j = 0; j < b.n; j++, k++) row[k].to = b.sum / b.n - row[k].push;
    // Step aside only as far as the neighbours in front and behind make necessary
    const aside = (a, b) => { const D = need(a, b), g = a.to - b.to; return g >= D ? 0 : Math.sqrt(D * D - g * g) / 2; };
    row.forEach((q, i) => {
      const side = (i % 2 ? -1 : 1) * Math.max(i ? aside(row[i - 1], q) : 0, i < n - 1 ? aside(q, row[i + 1]) : 0);
      const s = mod(q.s + (q.to - q.u) / scale, L), reach = q.size * 1.2 / scale, [x, y] = fit(point(s, q.r.d)), [x1, y1] = fit(point(s + reach, 0)), [x0, y0] = fit(point(s - reach, 0)), len = Math.hypot(x1 - x0, y1 - y0) || 1;
      q.x = x + (y1 - y0) / len * side; q.y = y - (x1 - x0) / len * side;
    });
    // On the inside of a tight bend there is less room: ease neighbours apart
    for (let pass = 0; pass < 12; pass++) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = row[i], b = row[j], dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy) || 0.01, over = need(a, b) * 0.95 - dist; if (over <= 0) continue;
      const ux = dx / dist * over / 2, uy = dy / dist * over / 2; a.x -= ux; a.y -= uy; b.x += ux; b.y += uy;
    }
    // Everyone moves with their own kart; only the step aside glides, so changing places never jumps
    const ease = 1 - Math.exp(-16 * dt);
    for (const q of row) {
      const [x, y] = fit(q.r), pin = q.r.pin ||= { x: q.x - x, y: q.y - y };
      pin.x += (q.x - x - pin.x) * ease; pin.y += (q.y - y - pin.y) * ease; q.x = x + pin.x; q.y = y + pin.y;
    }
    return row;
  }
  globalThis.Pins = { layout };
}
