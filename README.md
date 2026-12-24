# Sunway Racers

A bright, cartoony 3D kart racer that runs in the browser. Pick one of thirteen characters and one of six vehicles, choose a cup, and race eight computer drivers on each of its tracks. There are three cups and nine tracks.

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

## Characters

Characters differ only in looks. Speed, acceleration, handling and weight come from the vehicle.

| Character | |
| --- | --- |
| Puddles | Duck in a propeller beanie |
| Sprocket | Boxy little repair robot |
| Needles | Cactus with a prize-winning bloom |
| Mochi | Rabbit, owns the hat now |
| Bruno | Bull, china shop owner |
| Inka | Octopus, eight hands on the wheel |
| Orbit | Astronaut on shore leave |
| Fizzwick | Wizard, licence pending |
| Ember | Fox with a getaway tail |
| Historia | Queen bee, expects you to move |
| Scuttle | Ghost pirate, went down with the ship |
| Hemlock | Witch, out of potion volunteers |
| Riff | Skeleton rockstar on an afterlife tour |

## Speed classes

| Class | Speed | Rivals |
| --- | --- | --- |
| 50cc | 80% | Levels 15 to 50: careful in bends, few drifts, slow with items |
| 100cc | 90% | Levels 45 to 80: drift more, with some mistakes |
| 150cc | 100% | Level 100: always at their best |
| n150cc | 100% | Driven by neural networks, one trained for each Classic and Prototype Cup track. A general network drives on Key Lime Causeway, and the 150cc driver on Columbia Cloudburst |

In 50cc, 100cc and 150cc the rivals are the same driver, which plans about two seconds ahead several times a second. A level from 0 to 100 says how well it drives. No rival ever has a slower or faster kart than you could.

**Rivals mode** is a checkbox under the classes. With it on, the game judges your driving as you race, and the rivals' levels move to match, within 0 to 60 in 50cc, 25 to 85 in 100cc and 50 to 100 in 150cc and n150cc. They also drive a little better when they are behind their place in the race, and worse when they are too far ahead, until the last fifth. Press <kbd>L</kbd> in a race to see everybody's level, highest first, with their place in the race.

### Spectate

Every class has a **Spectate** button. Pick any track and watch nine of that class's rivals race.

| Action | Keys |
| --- | --- |
| Look around | Move the mouse, or drag a finger |
| Zoom | Mouse wheel |
| Go back behind the racer | Double-click |
| Switch racer | <kbd>A</kbd> <kbd>D</kbd> or <kbd>←</kbd> <kbd>→</kbd>, or click a name in the race order |
| Cinematic cameras on or off | <kbd>C</kbd> or the eye button |

## Cups and tracks

A cup is one race on each of its tracks, in the order shown, against the same eight rivals throughout. From first to last, each race pays 15, 12, 10, 8, 6, 4, 3, 2 and 1 points. The most points after the last race wins the cup, and a tie goes to whoever did better in that race. If you replay a race, the new result counts.

### Classic Cup (two laps each)

| Track | Lap | What to expect |
| --- | --- | --- |
| Redwood Ramble | 3.3 km | A town with blocks of houses to weave between, a two-way highway through redwoods, roadworks, and an open farm field with crossing cows |
| Pelican Coast | 3.0 km | A seaside town at sunset, a cliff highway with slow traffic, tunnels, a bridge and a pier |
| Sunway Loop | 1.7 km | A sunny island circuit with no traffic |

### Prototype Cup (one lap each)

| Track | Lap | What to expect |
| --- | --- | --- |
| Tokyo Afterglow | 2.9 km | Neon streets after rain, an arcade that is one big pinball table, a level crossing with trains, and an expressway through two skyscrapers |
| Frostfire Fjord | 3.0 km | A volcanic island on a winter night, with geysers, a slippery glacier cave, falling lava bombs and waves on a black beach |
| Gaslight Bayou | 2.6 km | An old quarter at dusk, a haunted cemetery, a paddle steamer to drive through, an alligator swamp and a carnival parade |
| Copperhead Canyon | 3.1 km | A desert town, freight trains, a mine with runaway carts, a slot canyon, tumbleweeds and a dust devil |

### Star Cup (one lap each)

| Track | Lap | What to expect |
| --- | --- | --- |
| Key Lime Causeway | 3.2 km | The Florida Keys: a pastel town, a long highway bridge, a beach, a glass tunnel under the reef, mangroves and an open drawbridge, with sailboats and a city across the water |
| Columbia Cloudburst | 3.3 km | Downtown Vancouver, Washington in the rain, two-way highway traffic, two Columbia River bridges, and Portland airport with taxiing planes, takeoffs and landings |

### Choosing your way

Some tracks let you pick a route, and the rivals choose for themselves each lap:

- **Redwood Ramble:** any street through the town, including a narrow alley with boost strips, and several dirt paths across the field. Grass slows you a little and mud slows you a lot. Ramps in the field launch you over muddy pits.
- **Tokyo Afterglow:** a lantern lane beside the avenue.
- **Frostfire Fjord:** a geyser can throw you onto a high road along the cliff.
- **Gaslight Bayou:** the back row between the tombs, then two boardwalks through the swamp or the mud between them.
- **Copperhead Canyon:** a wash under the railway, a crystal shaft beside the mine, and a jump across the canyon. Use a boost on the jump, or you may fall short.
- **Key Lime Causeway:** the old railway bridge beside the highway, with no traffic but two missing spans to jump; surf, boardwalk or dunes along the beach; and a narrow boardwalk through the mangroves, where big crabs nap.
- **Columbia Cloudburst:** a track through Fort Vancouver, the empty bike path down the middle of the I-205 bridge, the airport terminal and its teal carpet, and a boardwalk over the river. The left half of each highway is oncoming traffic. A plane on the ground knocks you into a hop.

## Power-ups

Drive through an item box to get one.

| Power-up | What it does |
| --- | --- |
| Banana | Stays on the road and spins out whoever hits it |
| Rocket | Flies along the road and bounces off the rails |
| Red rocket | Arcs over the karts and explodes where it lands. Thrown behind, it goes up steeply and comes down just behind you. The blast can catch you too |
| Shield | Sends rockets and cannonballs back for 8 seconds. Only from 1st to 3rd place |
| Golden shield | Does the same, and also takes two bumps from karts or one from traffic. Only from 4th to 6th place |
| Cannon | Four bouncing, exploding shots to fire within 10 seconds. Only from 4th to 6th place |
| Star | More speed and protection from spin-outs for 7.5 seconds, and you knock other karts aside. From 7th place back, the boxes turn gold and always hold one |

When you hit somebody you hear it, and catching several racers with one power-up shows a count such as x2 or x3.

A sign behind your kart warns you about shots coming from behind, and about star riders catching up.

## Bumping

When two karts collide, the lighter or slower one takes more of the hit. Speed counts for more than weight.

## How the code is laid out

`index.html` holds the screens and loads the scripts in order. `css/style.css` styles them. The scripts are ordinary (non-module) files that share a few global objects, such as `Track` and `Race`, so their order matters.

| Files in `js/` | Job |
| --- | --- |
| `main.js` | Screens, input, cameras, on-screen display and the main loop |
| `race.js` | Race rules, driving physics, collisions and power-up behaviour, in fixed 60 Hz steps with no drawing |
| `track.js` | The cups, the Classic Cup's track shapes, and the maths every track shares |
| `tokyo-plan.js`, `iceland-track.js`, `bayou-track.js`, `canyon-track.js`, `keys-track.js`, `columbia-track.js` | The shape and moving hazards of each Prototype Cup and Star Cup track |
| `elements.js` | Geysers, ice, waves and lava bombs |
| `ways.js` | Which route each rival takes where there is a choice |
| `traffic.js`, `highway.js` | Slow traffic, two-way traffic and cows |
| `planner.js` | The driver behind every rival in 50cc, 100cc and 150cc |
| `skill.js` | Turns a level into better or worse driving |
| `coach.js` | Rivals mode: judges the player and moves the levels |
| `neural.js`, `brain-2.js` | The n150cc rivals: the code that runs their networks, and the trained weights |
| `driver.js` | What a rival does each step, in order: drive, skill, the course's dangers, items |
| `tactics.js` | When rivals use their power-ups |
| `world.js`, `coast.js`, `redwood.js` | Scenery for Sunway Loop, Pelican Coast and Redwood Ramble |
| `tokyo.js`, `iceland.js`, `bayou.js`, `canyon.js`, `keys.js`, `columbia.js` | Scenery for the Prototype Cup and Star Cup tracks |
| `kit.js`, `characters.js`, `vehicles.js` | The modelling kit, and the characters and vehicles built with it |
| `items.js`, `powerups.js` | Power-up models and visual effects |
| `alert.js`, `pins.js` | Warnings about shots and star riders from behind, and faces on the minimap |
| `points.js` | Cup points and standings |
| `racelog.js` | On the game's claude.ai page only: saves a record of each finished race to the page's private database, for balancing. Does nothing in this copy |
| `hits.js` | The x2 or x3 shown when one power-up catches several racers |
| `cinema.js`, `orbit.js` | The cameras that film a race by themselves, and the one a spectator turns |
| `audio.js` | Sound effects and music, all generated in code |

Each n150cc network has 282 inputs, hidden layers of 128 and 96, and 3 outputs (steer, drift, brake). It does all the driving with the same controls as a player, and no extra speed. `ways.js` picks its route and `tactics.js` uses its power-ups.

[`training/`](training/README.md) has the code that trained the networks, the final weights, and the game's tests.
