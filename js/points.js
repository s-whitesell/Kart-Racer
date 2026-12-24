/* Cup scoring. Every race pays points by place; the cup goes to the most points after its last race */
{
  const TABLE = [15, 12, 10, 8, 6, 4, 3, 2, 1];
  const worth = place => TABLE[place - 1] || 0;
  /* sheets holds one finishing order for each race run so far, best first, as character numbers.
     Level on points: the better place in the latest race goes ahead */
  function standings(sheets) {
    const last = sheets[sheets.length - 1] || [];
    return last.map((character, i) => ({ character, gain: worth(i + 1), total: sheets.reduce((sum, s) => sum + worth(s.indexOf(character) + 1), 0) }))
      .sort((a, b) => b.total - a.total || last.indexOf(a.character) - last.indexOf(b.character))
      .map((r, i) => ({ ...r, place: i + 1 }));
  }
  globalThis.Points = { TABLE, worth, standings };
}
