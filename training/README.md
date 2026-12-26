# How the Kart Racer Rivals neural networks were trained

The n150cc rivals now use a second generation of networks, which has its own folder: [`neural-2`](neural-2/README.md).

The rest of this folder is about the first one, a small network (64 inputs, 48 hidden units, 3 outputs, 3,267 numbers) that they used before. It has the code, saved weights and logs behind it, and the game's tests. Plain Node.js, no packages needed except for the browser tests.

## Which file is which
- `js/brain.js` is `runs/rA.best.json`, rounded to 3 decimals. The saved runs keep 4 decimals, which is the most precise copy there is.
- `js/brain-early.js` is `runs/z.json`: `runs/eA.best.json` with the senses it was never trained on switched off by `zero.js`. Neither file is in the game any more (see [Older drivers](#older-drivers)).

## How it was trained
1. `bc.js` teaches a new network to copy a hand-written planner (`hand.js`). Results: `runs/bc*`, `runs/tr*`.
2. `es.js` improves it by evolution: first alone on the track (`eA`, `eB`), then in nine-kart races against frozen rivals (`rA`, `rB`).
3. `brain.sh` rounds the weights and writes a `brain.new.js`.

The logs show the results of each run. The exact command lines were not saved, so a run can be continued but not repeated number for number.

## Running it
    node es.js mode=race init=runs/rA.best.json pool=runs/eA.best.json workers=4 min=10 out=runs/new
    node bc.js 1 runs/new-copy 75
    bash brain.sh runs/new.best.json

Training runs on `game-snapshots/final`, the game as it was then: one track, no traffic, three power-ups. The live game has changed a lot since. Set `GAME=/some/js/folder/` to use another copy; newer versions also need the files between `track.js` and `race.js` in `index.html` added to the load list in `common.js`.
`frozen` and `frozen2` are earlier snapshots. `hand_*.js`, `tune.js`, `opt*.sh`, `field.js`, `solo2.js`, `meas.js`, `cost.js`, `v1.js` and `railpack.js` are small measuring and tuning scripts, kept as they were; some may need their paths adjusted.

## Older drivers

The first network, and the hand-written drivers that 50cc and 100cc used, are no longer in the game. They were last in it at commit `4d80ac9`. To use them as opponents again (`old`, `cruiser` and `original` in the scripts), check that commit out and point `GAME` at its `js` folder.

## Tests
They load the game from the folder above this one.

    node tests/rules/test.js
    node tests/rules/powerups.js ..
    node tests/simulations/wrong-way.js
    node tests/airport.js
    node tests/napalm/unit4.js
    node tests/golden-star/unit6.js ..
    node tests/golden-star/unit7.js ..
    node tests/golden-star/unit8.js ..
    node tests/redwood/sim.js .. <seed> 1 1 1 1 1
    node tests/redwood/human.js .. redwood 1 2
    node tests/redwood/gates.js ..
    node tests/fontana/sim.js .. 1 1 2
    node tests/fontana/human.js ..
    node tests/fontana/traffic.js ..
    node tests/fontana/boost.js .. 1 .9 0 1
    node tests/coast/sim.js coast 2 2
    node tests/coast/boulders.js
    node tests/reverse-boost/rev.js ..
    node tests/reverse-boost/wild.js .. coast,redwood
    node tests/steady-60/smooth.js ..
    node tests/steady-60/dip.js ..
    node tests/steady-60/luck.js ..
    node tests/steady-60/simn.js <older copy of the game> ..

`tests/browser` drives the real page with Playwright (`npm install playwright three@0.160.0` there first, and make an `out` folder). These are working scripts, not a polished suite.

The other scripts in `tests/fontana` draw Inland Empire 500 in a page (`three.min.js` next to the folder, Playwright installed). `range.py` made the mountain heights in `js/fontana-range.js` from public elevation tiles.

`tests/engine-load` measures how much work the engine sounds are (`sound.js`, and `fox.js` in Firefox) and compares how two versions sound (`hear.js <older copy of the game> ..`).

`tests/steady-60` came with `js/smooth.js`. `smooth.js` tries the quality control on made-up slow computers, and `simn.js` checks that two versions of the game race identically. The others drive the page, and need Playwright and `three.min.js` in `package/build/` beside them.
