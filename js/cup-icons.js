/* The emblems of the cups, for the screens where a cup is chosen: CupIcons[id] is an SVG as text */
{
  const INK = '#14233b', line = (w = 4) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`, n = v => v.toFixed(1);
  const at = (x, y, r, a) => [x + r * Math.sin(a), y - r * Math.cos(a)];
  const star = (x, y, r, inner = 0.48) => Array.from({ length: 10 }, (_, i) => at(x, y, i % 2 ? r * inner : r, i * Math.PI / 5));
  const path = points => `M${points.map(p => p.map(n).join(' ')).join('L')}Z`;
  const svg = body => `<svg class="emblem" viewBox="0 0 160 160" aria-hidden="true"><defs>${body[0]}</defs>${body[1]}</svg>`;
  const blend = (id, top, low) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient>`;

  /* Classic: a golden trophy with a chequered band, in a laurel wreath, before a rising sun */
  const rays = Array.from({ length: 16 }, (_, i) => path([[80, 80], at(80, 80, 76, (i - 0.25) * Math.PI / 8), at(80, 80, 76, (i + 0.25) * Math.PI / 8)])).join('');
  const leaf = (side, k) => { const a = (1.02 + k * 0.29) * side, [x, y] = at(80, 82, 61, a); return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="6.5" ry="13" transform="rotate(${n(a * 57.3 + side * -28)} ${n(x)} ${n(y)})"/>`; };
  const wreath = [-1, 1].map(side => [0, 1, 2, 3, 4, 5].map(k => leaf(side, k)).join('')).join('');
  const checks = Array.from({ length: 16 }, (_, i) => (i + (i >> 3)) % 2 ? '' : `<path d="M${46 + (i % 8) * 8.5} ${51 + (i >> 3) * 8}h8.5v8h-8.5z"/>`).join('');
  const classic = svg([
    `${blend('cc-disc', '#58c4ff', '#0f5fd0')}${blend('cc-gold', '#fff08a', '#f5a300')}<clipPath id="cc-bowl"><path d="M47 34h66v24c0 27-14 42-33 42S47 85 47 58z"/></clipPath>`,
    `<circle cx="80" cy="80" r="76" fill="url(#cc-disc)"/><path d="${rays}" fill="#fff" opacity=".22"/><circle cx="80" cy="80" r="76" fill="none" ${line(5)}/>
     <g fill="#3ecb6b" ${line(3)}>${wreath}</g>
     <path d="M48 42H31c0 22 8 34 25 37M112 42h17c0 22-8 34-25 37" fill="none" stroke="${INK}" stroke-width="14"/><path d="M48 42H31c0 22 8 34 25 37M112 42h17c0 22-8 34-25 37" fill="none" stroke="#ffc928" stroke-width="7"/>
     <path d="M70 96h20l5 22H65z" fill="#f5a300" ${line()}/><path d="M55 116h50v18H55z" fill="#d4243a" ${line()}/><path d="M68 122h24v6H68z" fill="#ffe65c"/>
     <path d="M47 34h66v24c0 27-14 42-33 42S47 85 47 58z" fill="url(#cc-gold)"/><g clip-path="url(#cc-bowl)"><path d="M40 51h80v16H40z" fill="#fff"/><g fill="${INK}">${checks}</g><path d="M53 36h9v60h-9z" fill="#fff" opacity=".45"/></g>
     <path d="M47 34h66v24c0 27-14 42-33 42S47 85 47 58z" fill="none" ${line()}/><path d="M42 27h76v11H42z" fill="#ffe65c" ${line()}/>`,
  ]);

  /* Star: a faceted star that flies up from a winged silver cup, on a night sky */
  const big = star(80, 58, 41), facets = big.map((p, i) => `<path d="${path([[80, 58], p, big[(i + 1) % 10]])}" fill="${i % 2 ? '#ffb300' : '#ffe95e'}"/>`).join('');
  const wing = side => { const x = v => n(80 + side * v); return `<path d="M${x(22)} 104C${x(40)} 104 ${x(60)} 92 ${x(70)} 66C${x(74)} 88 ${x(70)} 98 ${x(60)} 105C${x(66)} 106 ${x(66)} 108 ${x(62)} 111C${x(54)} 120 ${x(38)} 123 ${x(20)} 118Z" fill="#fff" ${line()}/><path d="M${x(28)} 111C${x(42)} 111 ${x(52)} 108 ${x(60)} 105" fill="none" ${line(3)}/>`; };
  const tiny = [[34, 40, 7], [126, 38, 8], [22, 66, 4], [139, 62, 4], [50, 20, 4], [112, 17, 4]].map(([x, y, r]) => `<path d="${path(star(x, y, r, 0.38))}"/>`).join('');
  const Star = svg([
    `${blend('sc-disc', '#2a1470', '#a43df0')}${blend('sc-cup', '#ffffff', '#9fb4d6')}`,
    `<circle cx="80" cy="80" r="76" fill="url(#sc-disc)"/><path d="M14 118C44 98 116 98 146 118A76 76 0 0 1 14 118Z" fill="#ff5fb0" opacity=".55"/><circle cx="80" cy="80" r="76" fill="none" ${line(5)}/>
     <g fill="#fff">${tiny}</g>
     <path d="M62 92 52 132M80 96v40M98 92l10 40" stroke="#6ff0ff" stroke-width="5" stroke-linecap="round" opacity=".55"/>
     ${wing(-1)}${wing(1)}
     <path d="M54 94h52c0 22-9 32-20 34v6h12v11H62v-11h12v-6c-11-2-20-12-20-34z" fill="url(#sc-cup)" ${line()}/><path d="M64 100c1 11 4 17 9 20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
     <path d="${path(big)}" fill="#ffd21f" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/>${facets}<path d="M62 50l12-4 4-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>`,
  ]);

  globalThis.CupIcons = { classic, star: Star };
}
