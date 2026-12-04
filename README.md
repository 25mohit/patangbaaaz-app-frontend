# PATANGBAAAZ

Official website: [patangbaaaz.in](https://patangbaaaz.in/).

A local-first rooftop kite game built with Next.js App Router, strict TypeScript, Canvas 2D and Web Audio. Phase 1 includes ten rooftops, a hands-on guide, Free Flight, 90-second Bot Duels, a cosmetic shop and a simulated multiplayer room.

## Run

From the project root, with Node.js 22.20 or newer and npm installed, run the following.

```sh
cd frontend
npm ci
npm run dev
```

Open the [local game](http://localhost:3000). One canvas fills the viewport from the title screen through flight. On supported browsers, the expand button enters device fullscreen. The game bundles its painted scenery and fonts, animates the kites and strings locally, and synthesizes its soundtrack. Browser storage holds your progress for the current origin. Free Flight and Bot Duel work with only the frontend running.

## Fly

Choose **Play**, drag the city atlas a short distance with a mouse or finger, then select a city and a rooftop marker. Pick a mode and choose **Launch flight**. Arrow keys move through menu choices, Enter selects, and Escape goes back or pauses a flight. Every pilot starts with Suraj Patang and Cotton Manjha. Choose **How to play** for the untimed rooftop playground. Follow the highlighted controls to steer left, steer right, pull in and let out. Each successful action earns a checkmark. The final challenge is to cross the blue kite’s string and cut it. The first launch also offers this skippable guide. Open **How to play** during a flight to pause it for practice, then continue or skip to resume. Open **Player settings** from the title screen or flight menu to preview a sky, dress your pilot in a kurta or Gujarati kediyu, equip owned kites and manjha, and adjust sound. Changes save automatically.

| Action  | Keyboard              | Touch                   |
| ------- | --------------------- | ----------------------- |
| Steer   | A / D or Left / Right | Hold a left-thumb arrow |
| Pull in | W or Up               | Hold Pull in            |
| Let out | S or Down             | Hold Let out            |

Cross the rival’s string, then hold tension inside the green 47–75% band. Release the line button to maintain tension with minor wind drift. Slack clears cut progress. Staying above 90% can snap your line. A cut or a rival snap earns one point. After a short drift, both kites relaunch.

Finish a Bot Duel for 10 coins plus 5 per successful cut. In the Kite Shop, use the arrows to preview items, buy one and then choose **Equip**. Cosmetics share identical flight physics.

To review multiplayer, select **Multiplayer preview** and create a room, or join using **PATANG**. Mark yourself ready and launch with the simulated guest. Preview matches and practice pay zero coins.

## Checks

```sh
npm run typecheck
npm run lint
npm run build
```

For the desktop and phone browser suite, leave the dev server running at port 3000. In a separate terminal inside this folder, run the following. The desktop test plays one full 90-second duel.

```sh
npx playwright install chromium
npm run test:review
```

[Phase 2 integration contracts](docs/integration.md) cover catalog IDs, room states, match inputs, scoring and the versioned save.
