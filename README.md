# Sunway Racers

A bright, cartoony 3D kart racer that runs in the browser. Pick one of twelve characters and one of six vehicles, then race eight computer drivers over two laps on each of three tracks.

It is plain HTML, CSS and JavaScript, drawn with [three.js](https://threejs.org/). There is nothing to build or install.

![A race on Redwood Ramble](docs/screenshot.jpg)

## Run it

Download or clone this repository and open `index.html` in a browser with WebGL. If you would rather use a local web server, run this in the project folder and go to <http://localhost:8000>:

```sh
python3 -m http.server 8000
```

You need an internet connection, because three.js (version 0.160.0) and the fonts load from the web.

## Controls

| Action | Keys |
| --- | --- |
| Accelerate | <kbd>↑</kbd> or <kbd>W</kbd> |
| Steer | <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> |
| Brake, reverse | <kbd>↓</kbd> or <kbd>S</kbd> |
| Drift | Hold <kbd>Space</kbd> or <kbd>Shift</kbd> in a bend, and let go for a boost |
| Use a power-up | <kbd>Q</kbd> |
| Throw it behind you | <kbd>Q</kbd> while holding <kbd>↓</kbd> or <kbd>E</kbd> |
| Look behind | <kbd>E</kbd> |
| Pause | <kbd>P</kbd> or <kbd>Esc</kbd> |
| Mute | <kbd>M</kbd> |

When you finish, the computer takes over your kart and roaming cameras follow the rest of the race. Choose **Watch race** to put the scoreboard away.

Touchscreens get on-screen buttons, and the kart accelerates by itself.

A longer drift gives a bigger boost. Driving close behind another kart builds up a windstream that raises your top speed.

## Speed classes

| Class | Speed | Rivals |
| --- | --- | --- |
| 50cc | 80% | Follow simple rules, and ease off when you fall behind |
| 100cc | 90% | Follow a smooth line, drift, and dodge bananas |
| 150cc | 100% | Plan about two seconds ahead, several times a second |
| n150cc | 100% | Driven by a trained neural network |

## Tracks

The tracks are raced in this order.

| Track | Lap | What to expect |
| --- | --- | --- |
| Redwood Ramble | 3.3 km | A plaza town, a two-way highway through redwoods, roadworks, and a farm valley with crossing cows |
| Pelican Coast | 3.0 km | A seaside town at sunset, a cliff highway with slow traffic, tunnels, a bridge and a pier |
| Sunway Loop | 1.7 km | A sunny island circuit with no traffic |

Redwood Ramble has two places where you choose your way:

- **The alley** runs behind the houses on the way out of town. It is narrow, but has no traffic and a row of five boost strips.
- **The open field** in the farm valley has several dirt paths, with boost strips and item boxes along them. Grass slows you a little and mud slows you a lot. A boost carries you over grass, and a star over both. Hit a knoll fast and you take off.

## Power-ups

Drive through an item box to get one.

| Power-up | What it does |
| --- | --- |
| Banana | Stays on the road and spins out whoever hits it |
| Rocket | Flies along the road and bounces off the rails |
| Red rocket | Arcs over the karts and explodes where it lands. The blast can catch you too |
| Shield | Sends rockets and cannonballs back for 8 seconds |
| Cannon | Four bouncing, exploding shots to fire within 10 seconds. Only from 4th place or lower |
| Star | More speed and protection from spin-outs for 7.5 seconds, and you knock other karts aside. Only from 6th place or lower |

## How the code is laid out

`index.html` holds the screens and loads the scripts in order. `css/style.css` styles them. The scripts are ordinary (non-module) files that share a few global objects, such as `Track` and `Race`, so their order matters.

| Files in `js/` | Job |
| --- | --- |
| `main.js` | Screens, input, cameras, on-screen display and the main loop |
| `race.js` | Race rules, driving physics, collisions and power-up behaviour, in fixed 60 Hz steps with no drawing |
| `track.js` | The shape of each track, its boost strips and item boxes, and Redwood Ramble's alley and field |
| `ways.js` | Which way each rival takes through the alley and the field |
| `traffic.js`, `highway.js` | Slow traffic, two-way traffic and cows |
| `original.js`, `cruiser.js`, `planner.js` | The 50cc, 100cc and 150cc rivals |
| `driver.js`, `brain.js` | The neural network rivals: the code that runs the network, and its trained weights |
| `brain-early.js` | Weights from an earlier network, kept for reference. The game does not load them |
| `tactics.js` | When rivals use their power-ups |
| `world.js`, `coast.js`, `redwood.js` | Scenery for Sunway Loop, Pelican Coast and Redwood Ramble |
| `kit.js`, `characters.js`, `vehicles.js` | The modelling kit, and the characters and vehicles built with it |
| `items.js`, `powerups.js` | Power-up models and visual effects |
| `alert.js`, `pins.js` | Warnings about shots from behind, and faces on the minimap |
| `cinema.js` | The cameras that film the race after you finish |
| `audio.js` | Sound effects and music, all generated in code |

The network has 64 inputs, one hidden layer of 48 and 3 outputs (steer, drift, brake), which makes 3,267 weights. It uses the same controls as a player. Hand-written code steers it around traffic and through the alley.

[`training/`](training/README.md) has the code that trained the network, the saved weights and logs, and the game's tests.
