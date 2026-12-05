# PATANGBAAAZ

Official website: [patangbaaaz.in](https://patangbaaaz.in/).

A rooftop kite game built with Next.js App Router, strict TypeScript, Canvas 2D and Web Audio. Phase 1 includes ten rooftops, a hands-on guide, Free Flight, 90-second Bot Duels, a cosmetic shop and online multiplayer for two to five pilots.

## Run

From the project root, with Node.js 22.20 or newer and npm installed, run the following.

```sh
# Set MONGODB_URI in backend/.env first.
docker compose up -d --build
cd frontend
npm ci
npm run dev
```

Open the [local game](http://localhost:3000). One canvas fills the viewport from the title screen through flight. On supported browsers, the expand button enters device fullscreen. The game bundles its painted scenery and fonts, animates the kites and strings locally, and synthesizes its soundtrack. Guest progress stays on the device. Signed-in wallets and settings sync through the API. The opening loader prepares the scenery, fonts, 3D preview code, and local profile before showing the first painted scene. Guests can launch Free Flight and Bot Duel from Maninagar (Ahmedabad) and Johari Bazaar (Jaipur). Guests can also practice in the guide, read the flight rules, browse the shop, preview cosmetics, and adjust sound. Sign in to buy or equip gear, save cosmetic choices, fly from the remaining rooftops, or enter multiplayer.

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

## Accounts and deployment

The backend owns authentication and stores accounts, sessions, and pilot wallets in the configured MongoDB database. The Next.js server forwards same-origin requests to the backend. Signed-in pilots’ controls, sky, outfit and owned equipment selections sync across devices. Guests use a device-local wallet. An account receives the 1,000-coin welcome grant once, including accounts first opening a wallet after the upgrade.

Open **Flight menu → Pilot profile** to verify an email (+100), add an international mobile number (+50), or submit a social post URL (+75). The game validates the post URL format. Each step pays once.

The public **Leaderboard** is available from the main menu and at `/leaderboard`. Rankings use gameplay coins earned before purchases and exclude welcome and profile grants. The backend computes multiplayer results and verifies signed-in Bot Duels by replaying their controls. Each account has one seat per online match.

Set `BACKEND_URL` on the Next.js server if the backend is somewhere other than `http://127.0.0.1:4000`. Configure Google, GitHub, email delivery and the public game origin in `backend/.env`. For per-client rate limits behind a CDN, set `TRUSTED_CLIENT_IP_HEADER` on the Next server and the same server-only `PATANG_PROXY_SECRET` on both services. The ingress must overwrite the selected header and restrict direct access to the origin. See the [backend deployment settings](../backend/README.md#security-settings-for-deployment).

Players can choose **Forgot password?** at login. The emailed link works once for 30 minutes. After resetting their password, players sign in again.

## Checks

```sh
npm run typecheck
npm run lint
npm run build
```

Run the browser suite from this folder with a MongoDB test instance available. The runner builds and starts its own API and game, allocates a unique database, and drops it after the run.

```sh
npx playwright install chromium
TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm run test:review
```

[Phase 2 integration contracts](docs/integration.md) cover catalog IDs, room states, match inputs, scoring and the versioned save.
