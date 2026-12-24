# Training the second neural drivers

These are the drivers of the n150cc class. There is one network for each track, plus `any`, a general one. Each has 282 inputs, hidden layers of 128 and 96, and 3 outputs (steer, drift, brake).

`runs/final` holds the eight networks in the game. `js/brain-2.js` is built from them and holds exactly the same numbers.

## How it works

1. `ppo.py` first copies the 150cc planner (`copy=`), then improves by racing itself (proximal policy optimisation). `worker.js` runs the races, `special.sh` holds the settings for one map, and `lane2.sh` trains maps one after another. This needs Node, and Python with `numpy` and `jax`. A run picks up its own `state.pkl`.
2. The latest weights are noisy, and the mean of several snapshots is much better. `ppo.py` keeps a running mean, `avg.js` averages exported files, and `soup.py` turns a mean into a new starting state.
3. `build.js` packs the chosen networks into `brain-2.js`.
4. `eval.js` races drivers against each other, `loophole.js` looks for speed gained unfairly, and `why.js`, `trace.js` and `blame.js` explain crashes. The other scripts are small measuring tools.

`game.js` loads the game from `../../js`, or from the folder in `GAME`.

    node eval.js minds=old,team,planner maps=all races=6 mix=1
    node build.js out=../../js/brain-2.js any=runs/final/any.json redwood=runs/final/redwood.json ...

## Results

Average place when three of each kind share a nine-kart race, over 63 races on all seven tracks:

| Driver | Average place |
| --- | --- |
| Second neural drivers | 3.5 |
| 150cc planner | 3.9 |
| First neural network | 7.6 |

Seeds 5000 to 5011 were used to choose between networks, and 9000 and up only for the final comparison.

## Not in this repository

The logs, earlier snapshots and saved training states (`state.pkl`) are left out because they come to about 145 MB. The final networks can be raced and studied, but picking up a training run exactly where it stopped needs its `state.pkl`.

## Redwood Ramble and Pelican Coast have changed

The networks for these two tracks, and `routes.js`, belong to their old layouts. Redwood's was last in the repository at commit `8a9b889`, and Pelican Coast's at `1984bd9`. The new layouts have no trained networks, so n150cc uses the 150cc driver there.
