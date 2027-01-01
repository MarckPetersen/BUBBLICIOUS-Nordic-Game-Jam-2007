# BUBBLICIOUS

![The title Bubblicious above a smiling air bubble, a seahorse and a red fish](assets/preview.png)

**[Play it in your browser](https://marckpetersen.github.io/BUBBLICIOUS-Nordic-Game-Jam-2007/)**, on a computer or a phone.

You are a bubble of air on the sea floor, and you want to reach the surface. Air is your life, your fuel and your size. It leaks all the time, and boosting uses more. Collect bubbles to get air back, but choose your route: a big bubble has more air, and does not fit through the narrow cracks.

This is an unofficial recreation of a small game made in 48 hours at Nordic Game Jam 2007. The original was built in Game Maker and ran on Windows.

## Controls

| | Keyboard | Phone or tablet |
|---|---|---|
| Turn | Left and Right, or A and D | The arrow buttons |
| Boost, which costs air | Up, or W | The Boost button |
| Pause | P or Escape | The pause button |
| Sound on or off | M, or the speaker button | The speaker button |
| Start and restart | Space or Enter | Tap Play |

## What to look out for

- **Seahorses** cost 15 air if you touch them, but they blow bubbles you can collect.
- **Sea urchins** cost 20 air.
- **Red fish** cost 15 air.
- **Rocks** only bounce you back.
- **Small bubbles** give 8 air, and **large bubbles** give 20.

Your score depends on your time and how much air you have left.

## What is original, and what is a guess

The goal, leaking air, collecting air, boosting at the cost of air and the one-handed controls come from the game's 2007 page. The look is inspired by its screenshots.

We do not know the original levels, costs or scoring, or what the seahorses did. The level, the numbers, the score, the red fish and the seahorses' double role are this recreation's own ideas.

## Credits

> BUBBLICIOUS was originally created at Nordic Game Jam 2007, IT University of Copenhagen, 2-4 February 2007, by:
> Michael Frost, Gorm Lai, Brajesh Lal, Marck Øberg Petersen, Allan Schiøtz and Kasper Skovgaard Kristensen.
>
> This is an unofficial recreation made in 2027 by Marck Øberg Petersen with AI-assisted tooling. The look is inspired by screenshots of the original Game Maker version. All code and artwork here is new.

## How to run locally

The game has no build step, but it must be opened through a small local web server. Opening `index.html` directly does not work.

1. Download the code: **Code → Download ZIP**, and unpack it.
2. Open a terminal in the unpacked folder and start a server. With [Node.js](https://nodejs.org) installed:

   ```bash
   npx http-server -c-1
   ```

   Or with Python:

   ```bash
   python3 -m http.server 8080
   ```

3. Open <http://localhost:8080>.

Run the automated tests (Node.js 20 or newer):

```bash
node --test
```

## Changing the balance

Every number that affects the difficulty is in [`src/config.js`](src/config.js), with a short comment. Change a number, save, and reload the page. Some tests check the agreed values, so they may need the same change.

## How the code is organised

| File | What it does |
|---|---|
| `src/config.js` | Balance values |
| `src/level.js` | The level: rocks, bubbles, creatures |
| `src/rules.js` | The rules of the game, with no drawing or sound |
| `src/render.js`, `src/lettering.js` | All graphics, drawn in code |
| `src/sound.js` | All sounds, made in code |
| `src/input.js`, `src/touch.js` | Keyboard and touch |
| `src/main.js` | Connects it all |

The game uses no cookies or tracking and loads nothing from other sites. The best score and the sound choice are stored in your own browser.
