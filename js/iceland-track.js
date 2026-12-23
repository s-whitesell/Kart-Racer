/* Frostfire Fjord as pure maths: a winter night on a volcanic island. Out of a harbour town, past sheep to a field of geysers below a cliff
   shelf, up a glacier and through a cave in it, behind a waterfall, across a lava field under a live volcano, and home along a black beach.
   `shelf` is the high road (track.js); geysers, slick, surf and bombs are run by elements.js. The sea is on the left. Loads after track.js. */
Track.add({ id: 'iceland', name: 'Frostfire Fjord', cup: 'prototype', order: 11, plan: () => {
  const { build, streets, keyed } = Track;
  return build({
    id: 'iceland', name: 'Frostfire Fjord',
    dense: streets([
      [120, -260], [-60, -260, 40], [-60, -176, 34], [-196, -176, 36], [-196, -268, 36], [-340, -262, 60], [-430, -140, 80], [-410, 170, 75], [-290, 215, 50], [-330, 330, 48], [-200, 395, 60], [-70, 325, 90], [60, 400, 90], [190, 345, 80],
      [330, 385, 55], [400, 250, 60], [300, 170, 55], [400, 70, 60], [310, -20, 58], [450, -130, 80], [420, -270, 95], [260, -300, 160],
    ].map(([x, y, r]) => [-x, y, r])),
    height: keyed([[0, 3.2], [330, 5], [520, 8], [660, 13], [1030, 14], [1130, 21], [1260, 32], [1390, 42], [1560, 44], [1720, 41], [1850, 37], [2010, 31], [2130, 24], [2270, 18], [2430, 15], [2520, 9], [2610, 1.3], [2870, 1.3], [2930, 3]]),
    half: keyed([[0, 13], [90, 13], [120, 12], [600, 12], [680, 20], [1030, 20], [1090, 12.5], [1330, 12.5], [1370, 14], [1720, 14], [1760, 12.5], [2020, 12.5], [2070, 17], [2440, 17], [2520, 22], [2790, 22], [2940, 13]]),
    pads: [[40, 4], [390, 0], [505, -4], [625, 3], [935, -12], [1215, -4], [1325, 3], [1465, -8], [1630, 8], [1740, 0], [1880, -3], [1992, 4], [2130, -7], [2255, 8], [2350, -8], [2500, 0], [2640, 15], [2690, 16], [2740, 15], [2810, 16], [2872, -8],
      [858, 13], [884, 13], [912, 10], [940, 16], [968, 13]],
    rows: [290, 700, 905, 1190, 1530, 1850, 2200, 2470, 2780],
    zones: { town: [2925, 610], falls: [1946, 2036], cave: [1376, 1716], lava: [2070, 2450], beach: [2590, 2900], geysers: [700, 1010] },
    cows: [[655, 3], [1110, 2]],
    shelf: { from: 842, to: 988, lead: 40, edge: 5.5, half: 20, high: 8.5 },
    // s, d, and when in the round it goes off
    geysers: [[766, 13, 0], [778, 4, 1.5], [790, 14.5, 3]],
    slick: [[1288, -4, 12, 4.5], [1408, -5, 15, 5], [1445, 6, 15, 5], [1492, -3, 19, 5.5], [1550, 6, 16, 5], [1594, -6, 15, 5], [1645, 1, 19, 6], [1694, -6, 13, 4.5], [1796, 4, 15, 4.5]],
    surf: { from: 2606, to: 2886 },
    bombs: { from: 2092, to: 2436, count: 9 },
  });
} });
