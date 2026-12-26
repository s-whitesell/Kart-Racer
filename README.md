<h1 align="center"><img src="css/logo.svg" width="560" alt="Kart Racer Rivals"></h1>

A bright, cartoony 3D kart racer that runs in the browser. Pick one of seventeen characters and one of fifteen vehicles, choose a whole cup or a single track, and race eight computer drivers. There are three cups and ten tracks.

It is plain HTML, CSS and JavaScript, drawn with [three.js](https://threejs.org/). There is nothing to build or install.

![A race on Redwood Ramble](docs/screenshot.jpg)

## Run it

Download or clone this repository and open `index.html` in a browser with WebGL. If you would rather use a local web server, run this in the project folder and go to <http://localhost:8000>:

```sh
python3 -m http.server 8000
```

The web server is the better choice on a slow computer, because browsers only let the game use a second processor core for the rivals that way.

You need an internet connection, because three.js (version 0.160.0) and the fonts load from the web.

## Controls

| Action | Keys |
| --- | --- |
| Accelerate | <kbd>↑</kbd> or <kbd>W</kbd> |
| Steer | <kbd>←</kbd> <kbd>→</kbd> or <kbd>A</kbd> <kbd>D</kbd> |
| Brake, reverse | <kbd>↓</kbd> or <kbd>S</kbd> |
| Drift | Hold <kbd>Space</kbd> or <kbd>Shift</kbd> in a bend, and let go for a boost |
| Use a power-up | <kbd>Q</kbd>, <kbd>C</kbd> or left click |
| Throw it behind you | The same, while holding <kbd>↓</kbd> or <kbd>E</kbd> |
| Look behind | <kbd>E</kbd> |
| Pause, or switch between km/h and mi/h | <kbd>P</kbd> or <kbd>Esc</kbd> |
| Mute | <kbd>M</kbd> |

When you finish, the computer takes over your kart and roaming cameras follow the rest of the race. Choose **Watch race** to put the scoreboard away.

Touchscreens get on-screen buttons, and the kart accelerates by itself.

A longer drift gives a bigger boost. Driving close behind another kart builds up a windstream that raises your top speed.

## Power-ups

<picture>
  <source media="(max-width: 600px)" srcset="docs/power-ups-phone.webp">
  <img src="docs/power-ups.webp" alt="Power-up guide: what each of the nine power-ups does, which places can get it, and the chances of each by place. The same rules are written out in docs/details.md.">
</picture>

The full rules are in [docs/details.md](docs/details.md).

## How the code is laid out

`index.html` holds the screens and loads the scripts in order. `css/style.css` styles them. The scripts are ordinary (non-module) files that share a few global objects, such as `Track` and `Race`, so their order matters.

| Files in `js/` | Job |
| --- | --- |
| `main.js` | Screens, input, cameras, on-screen display and the main loop |
| `cup-icons.js` | The emblems of the Classic Cup and the Star Cup |
| `race.js` | Race rules, driving physics, collisions and power-up behaviour, in fixed 60 Hz steps with no drawing |
| `track.js` | The cups, the shape of Sunway Loop, and the maths every track shares |
| `coast-track.js`, `redwood-track.js` | The shape, routes and moving hazards of Pelican Coast and Redwood Ramble. They load right after `track.js` |
| `tokyo-plan.js`, `iceland-track.js`, `bayou-track.js`, `canyon-track.js`, `keys-track.js`, `columbia-track.js`, `fontana-track.js` | The shape and moving hazards of each Prototype Cup and Star Cup track |
| `elements.js` | Geysers, ice, waves and lava bombs |
| `ways.js` | Which route each rival takes where there is a choice |
| `traffic.js`, `highway.js` | Slow traffic, two-way traffic and cows |
| `planner.js` | The driver behind every rival in 50cc, 100cc and 150cc |
| `planner-helper.js` | Works out those rivals' plans on a second processor core. `planner.js` starts it, so it has no line in `index.html` |
| `skill.js` | Turns a level into better or worse driving |
| `coach.js` | Judges the player and moves each rival's level within its own range |
| `neural.js`, `brain-2.js` | The n150cc rivals: the code that runs their networks, and the trained weights |
| `driver.js` | What a rival does each step, in order: drive, skill, the course's dangers, items |
| `tactics.js` | When rivals use their power-ups |
| `world.js` | Scenery for Sunway Loop |
| `coast-cliffs.js`, `coast.js` | Scenery for Pelican Coast |
| `redwood-fountain.js`, `redwood-city.js`, `redwood-farms.js`, `redwood.js` | Scenery for Redwood Ramble. The first three load between `coast.js` and `redwood.js` |
| `tokyo.js`, `iceland.js`, `bayou.js`, `canyon.js`, `keys.js`, `columbia.js`, `fontana.js`, `fontana-range.js` | Scenery for the Prototype Cup and Star Cup tracks. `fontana-range.js` holds the real mountain heights round Fontana |
| `kit.js`, `characters.js`, `vehicles.js` | The modelling kit, and the characters and vehicles built with it |
| `items.js`, `powerups.js` | Power-up models and visual effects |
| `drift.js` | The sparks, flames and streaks of a drift |
| `alert.js`, `pins.js` | Warnings about shots and star riders from behind, and faces on the minimap |
| `points.js` | Cup points and standings |
| `racelog.js` | On the game's claude.ai page only: saves a record of each finished race to the page's private database, for balancing. Does nothing in this copy |
| `session.js` | On the game's claude.ai page only: notes in the page's private database, once a minute, that the game is open, so that updates can wait until it is closed. Does nothing in this copy |
| `hits.js` | The x1, x2 or x3 shown as one of your power-ups catches racers |
| `smooth.js` | Keeps the game at 60 frames a second: lowers the picture's sharpness, or how far the rivals think, only when that helps |
| `cinema.js`, `orbit.js` | The cameras that film a race by themselves, and the one a spectator turns |
| `audio.js` | Sound effects and music, generated in code |
| `traffic-models.js` | The models of all road traffic, and where each vehicle has its lamps |
| `traffic-lights.js` | How those lamps look from every side, and the light they throw on the road, the karts and each other |
| `traffic-sound.js` | Which traffic, trains, planes and boats are near enough to hear |
| `engines.js`, `engines/` | Recorded engine sounds, one for each vehicle and more for the traffic. See [Credits](#credits) |

Each n150cc network has 282 inputs, hidden layers of 128 and 96, and 3 outputs (steer, drift, brake). It does all the driving with the same controls as a player, and no extra speed. `ways.js` picks its route and `tactics.js` uses its power-ups.

[`training/`](training/README.md) has the code that trained the networks, the final weights, and the game's tests.

The characters, vehicles, speed classes, tracks and power-ups are described in [docs/details.md](docs/details.md).

## Credits

The lovely engine sounds come from **[Firing Order](https://github.com/Meenic/firing-order) by [Meenic](https://github.com/Meenic)**, a program that simulates engines live, with no audio samples. Every vehicle and much of the traffic use short loops recorded from it.

Firing Order is copyright (c) 2026 Meenic and shared under the [MIT license](licenses/firing-order-LICENSE.txt).
