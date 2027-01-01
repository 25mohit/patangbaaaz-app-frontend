# PATANGBAAAZ

Official website: [patangbaaaz.in](https://patangbaaaz.in/) · [Contribute](#contributing) · [Open issues](https://github.com/25mohit/patangbaaaz-app-frontend/issues)

A rooftop kite game built with Next.js App Router, strict TypeScript, Canvas 2D and Web Audio. Phase 1 includes ten rooftops, a hands-on guide, Free Flight, 90-second Bot Duels, a cosmetic shop and online multiplayer for two to five pilots.

This repository contains the game frontend. The account, persistence and multiplayer backend is maintained separately and is not included under this repository's license.

## Run locally

Use Node.js 22.20 or newer and npm. From this repository's root:

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Guest play is intended to keep progress on the device. Start with the guide, Free Flight or Bot Duel; verify the behavior in your local browser. Sign-in, shared wallets, leaderboards and multiplayer require a compatible backend. For backend-dependent work, configure `BACKEND_URL` to a local or explicitly authorized test API; do not use production credentials or accounts.

## Fly

Choose **Play**, drag the city atlas a short distance with a mouse or finger, then select a city and a rooftop marker. Pick a mode and choose **Launch flight**. Arrow keys move through menu choices, Enter selects, and Escape goes back in menus. During flight, select **Exit** or press **Esc** to pause and open the exit confirmation. Choose **Keep flying** to resume or **Leave flight** to return to **Choose your flight** at the same rooftop. Every pilot starts with Suraj Patang and Cotton Manjha. Choose **How to play** for the untimed rooftop playground. Follow the highlighted controls to steer left, steer right, pull in and let out. Each successful action earns a checkmark. The final challenge is to cross the blue kite’s string and cut it. A signed-in pilot’s first launch also offers this skippable guide. Open **How to play** during a flight to pause it for practice, then continue or skip to resume. Open **Player settings** from the title screen or flight menu to preview a sky, dress your pilot in a kurta or Gujarati kediyu, equip owned kites and manjha, and adjust sound. Changes save automatically. In the Avatar, Patang, and Manjha previews, drag to turn the model. You can also focus the model, rotate with the arrow keys, and press Home to reset the view.

| Action  | Keyboard              | Touch                   |
| ------- | --------------------- | ----------------------- |
| Steer   | A / D or Left / Right | Hold a left-thumb arrow |
| Pull in | W or Up               | Hold Pull in            |
| Let out | S or Down             | Hold Let out            |

Cross the rival’s string, then hold tension inside the green 47–75% band. Release the line button to maintain tension with minor wind drift. Slack clears cut progress. Staying above 90% can snap your line. A cut or a rival snap earns one point. In Bot Duel, both kites relaunch after a short drift.

Select Easy, Medium, or Hard before launching a Bot Duel. A win pays 25, 50, or 100 coins respectively. Draws, losses and early exits pay zero. In the Kite Shop, use the arrows to preview items, buy one and then choose **Equip**. Cosmetics share identical flight physics.

To play multiplayer, sign in, select a rooftop, choose **Multiplayer** and create a room. Share its six-character code with up to four other signed-in players on the same game deployment. Pilots already in the lobby hear a chime when someone joins. When everyone is ready, the host can start a shared 10-second countdown. Each number sounds a tick, and the launch tone starts the flight. Steer with A/D and adjust tension with W/S or use the touch controls. Only the cutter earns the cut reward. Self-snaps earn zero. Each successive cut pays five coins per starting pilot times the cut ordinal. The two finalists each earn ten coins per starting pilot, and the winner earns another fifteen per pilot. The backend records rewards when the match ends. The host can return the players to the lobby for a rematch.

## Checks

```sh
npm run typecheck
npm run lint
npm run test:logic
npm run build
```

After `npm ci`, run `npm run test:logic` to check startup recovery, guide steps, input handling and duel rules.
Playwright runs the specs listed in `playwright.logic.config.ts` in Node. No browser installation,
running app, backend, database or credentials are needed. Account and multiplayer scenarios
stay in the integration suite.

The integration review script (`npm run test:review`) requires the separately maintained backend, a dedicated MongoDB test instance and Playwright Chromium. It is not a standalone frontend test. Do not point it at a production database.

See [integration contracts](docs/integration.md) for catalog IDs, room states, match inputs, scoring and the versioned save.

## Contributing

First-time and experienced contributors are welcome. Start with the [open issues](https://github.com/25mohit/patangbaaaz-app-frontend/issues) and [open pull requests](https://github.com/25mohit/patangbaaaz-app-frontend/pulls) to avoid duplicating work. Issues marked **good first issue** or **help wanted** are useful starting points when available.

**Where to help:** Accessible keyboard/touch controls; deterministic game-logic tests; browser compatibility and frontend-only development; isolated multiplayer UI tests.

1. Read [CONTRIBUTING.md](CONTRIBUTING.md) and fork the repository from `master`.
2. Reproduce the issue locally, or explain your proposed improvement and how to test it. For larger changes, discuss the scope first.
3. Open a focused PR targeting `master`, with relevant tests and concise verification evidence. Note any limitations and disclose material AI assistance.

If you would like to collaborate on a task, describe the part you can contribute in the relevant issue. Agree on the scope with your collaborator, credit actual shared work using GitHub's [co-author guidance](https://docs.github.com/en/pull-requests/how-tos/commit-changes/creating-a-commit-with-multiple-authors), and keep reviews constructive. Use local or authorized demo data and do not access production accounts or credentials.

## Contributors

Thank you to everyone who has contributed to this project!

[![GitHub contributors](https://contrib.rocks/image?repo=25mohit/patangbaaaz-app-frontend)](https://github.com/25mohit/patangbaaaz-app-frontend/graphs/contributors)

Want to contribute? See [open issues](https://github.com/25mohit/patangbaaaz-app-frontend/issues) and [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Original software and software documentation are licensed under [MIT](LICENSE). See [LICENSE-SCOPE.md](LICENSE-SCOPE.md) for exclusions, including branding and non-code media.
