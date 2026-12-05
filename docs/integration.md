# Frontend integration contracts

Next.js forwards same-origin account and room requests to the backend. MongoDB stores accounts, sessions, preferences, wallets, rooms and round receipts. During multiplayer, the browser draws both kites and strings on animation frames, predicting their motion for up to 400 ms between authoritative snapshots. Solo flights run locally.

## Locations

`game/catalog.ts` defines `Location = { city: CityId; area: string }`. Display names map to these IDs.

| City ID   | Display name  | Area ID       |
| --------- | ------------- | ------------- |
| ahmedabad | Maninagar     | maninagar     |
| ahmedabad | Navrangpura   | navrangpura   |
| ahmedabad | Vastrapur     | vastrapur     |
| ahmedabad | Bopal         | bopal         |
| ahmedabad | Shahpur       | shahpur       |
| jaipur    | Johari Bazaar | johari-bazaar |
| jaipur    | Raja Park     | raja-park     |
| jaipur    | Malviya Nagar | malviya-nagar |
| jaipur    | Mansarovar    | mansarovar    |
| jaipur    | Bapu Nagar    | bapu-nagar    |

The atlas progresses from city pins to rooftop pins to a mode selection. Returning to the cities clears the previous area. Ahmedabad and Jaipur each have a bundled environment painting. The area index changes wind phase, amplitude and frequency. The opening view uses Maninagar. A persistent display canvas is shared by the menu scene painter and flight renderer. Semantic buttons, labels and HUD readouts sit over it, and an offscreen buffer caches static scenery.

## Inventory

| Item ID | Kind | Name          |       Price in coins |
| ------- | ---- | ------------- | -------------------: |
| suraj   | kite | Suraj Patang  | 0, permanent starter |
| mor     | kite | Peacock Blue  |                   10 |
| gulabi  | kite | Gulabi Paper  |                   20 |
| jamun   | kite | Jamun Wing    |                   30 |
| cotton  | reel | Cotton Manjha | 0, permanent starter |
| indigo  | reel | Indigo Manjha |                   10 |
| kesari  | reel | Kesari Manjha |                   15 |

`ShopItem` contains `id`, `name`, `kind`, `price` and a three-color palette. Purchase adds ownership and deducts the displayed price. Equip updates the matching loadout slot. The rule engine receives no equipment attributes.

## Simulation and input

`game/rules.ts` owns the duel rules, bot and local match transport. `game/input.ts` combines held keyboard keys and active pointer IDs into one sample per simulation step.

```ts
type Axis = -1 | 0 | 1;
interface FlightInput {
  steer: Axis;
  line: Axis;
}
interface MatchSpec {
  id: string; // Unique per launch, including rematches
  mode: "guide" | "free" | "duel" | "preview";
  location: { city: "ahmedabad" | "jaipur"; area: string };
}
```

Steer values are left, neutral and right. Positive line pulls in, negative line lets out. Opposing directions cancel. Both axes may be nonzero. Keyboard blur, pointer cancellation, lost capture and flight teardown clear held inputs.

The renderer uses requestAnimationFrame with a fixed 1/60-second rules step. Time is active flight time. App dialogs and hidden tabs pause the simulation. Positions use normalized playfield coordinates with the origin at the top left. In portrait flight, the renderer reserves space below the playfield for the HUD and touch controls. Player and rival anchors are (0.17, 0.84) and (0.85, 0.84). Device pixel ratio affects drawing resolution only.

A geometric intersection must be beyond 15% of each anchored segment. In a crossing, inclusive tension from 0.47 through 0.75 fills progress in 1.35 seconds for the player and 1.8 seconds for the local rival. Leaving the crossing or falling below the lower bound clears progress. Above the band, progress decays. Tension above 0.90 for 0.85 continuous seconds snaps the affected line. The practice rival flies near the middle with deliberately low tension so the first cut is reproducible.

Scores are ordered `[player, rival]`. The cutter scores once for a cut. The opponent scores once for a snap. A 1.65-second drift locks scoring until relaunch. Solo practice has no rival or points. At 90 seconds, the higher score wins and equality is a draw. A Bot Duel win pays 25, 50, or 100 coins for Easy, Medium, or Hard. Draws, losses, early exits, guide flights and Free Flight pay zero.

The playground uses `FlightGuide` in `game/guide.ts` with the standard `MatchTransport` interface. Its `lesson()` snapshot supplies the current step and feedback phase. The four control lessons use solo physics, followed by a guide-mode encounter with the low-tension rival. Only the prompted input counts. A real cut marks completion immediately. When practice is opened during a flight, the original transport stays paused in memory and resumes on Continue or Skip.

## Profile and shop adapters

`game/profile.ts` exports the following contracts.

```ts
interface ProfileAdapter {
  read(): Profile;
  update(change: (current: Profile) => Profile): void;
  subscribe(listener: () => void): () => void;
}
interface ShopAdapter {
  purchase(id: string): void;
  equip(id: string): void;
}
```

`profiles` caches a stable snapshot for React subscriptions. Changes write local storage and notify subscribers. Storage events refresh other open tabs. `shop` validates ownership, balance and equipment kind through the catalog. Member purchases and match receipts use conditional MongoDB writes in the backend account runtime. Repeating an owned purchase or a settled match leaves the balance intact.

Guest preferences use `patang-league.profile.v1`; signed-in preferences use a local cache suffixed with the account ID and sync individual field changes with the authenticated preferences endpoint. A fresh save has this shape.

```json
{
  "version": 1,
  "settings": { "muted": false, "music": 0.45, "effects": 0.65 },
  "sky": "sunset",
  "outfit": "kurta",
  "guide": "new",
  "coins": 0,
  "owned": ["suraj", "cotton"],
  "loadout": { "kite": "suraj", "reel": "cotton" },
  "lastReward": null
}
```

Sky choices are `sunset`, `blue` and `dusk`. Outfit choices are `kurta`, `kediyu` and `banyan`. Older saves default to sunset and kurta.

Guide states are `new`, `dismissed` and `complete`. Settings volumes range from 0 to 1. `lastReward` stores the most recently credited duel ID, guarding repeated delivery of its finish callback. Corrupt JSON or an unsupported version loads defaults. The reader restores starter items, checks loadout ownership, and normalizes volume and balance. Storage write failure leaves the active session playable in memory.

## Match and room adapters

```ts
interface MatchTransport {
  snapshot(): MatchState;
  step(input: FlightInput, seconds: number): MatchState;
}

```

`localMatch(spec)` returns the current synchronous transport. A `MatchState` contains the spec, elapsed and round time, wind, player and rival positions, horizontal velocities, line lengths, tension, strain and cut progress. It also carries the optional intersection, score tuple, successful player cut count, round number, cut/snap event, lost side, drift countdown and finished flag. The canvas, effects and HTML HUD read this same state.

`game/onlineRoom.ts` sends room commands and inputs to `/api/auth/pilot/room`. The API admits one seat per account, tracks readiness, advances the simulation at 30 steps per second, and returns snapshots with the latest pilot controls. Control changes, cuts, match completion and periodic checkpoints are written to MongoDB. Intermediate polls with unchanged controls can read a recent checkpoint without rewriting the room. Two to five ready players can start a match. Each new arrival triggers a lobby chime for existing pilots. The host schedules a shared ten-second countdown, with a tick per number and a launch tone. The API starts the 90-second simulation at the scheduled time. If fewer than two pilots remain before launch, the room returns to the lobby. Active seats can reconnect. Host departure transfers lobby control to the next pilot. Disconnected pilots expire after 45 seconds.

`game/freeForAll.ts` tracks each kite and each directed string crossing. After 1.35 seconds of eligible crossing tension, the earliest completed cut earns its cutter one point. Exact simultaneous completions use roster order. A self-snap earns zero points. A cut or self-snap eliminates that kite. The last remaining pilot wins; at the 90-second limit scores decide among surviving pilots and ties share the lead. Each actual cut pays its cutter five times the starting roster size times the cut ordinal. Both finalists earn ten times the starting size and a winning finalist earns another fifteen times. Coins settle once per participating human seat and round in the backend account store. The results screen displays the amount credited to each pilot from the room’s settled receipts. Wallet balances and public rankings include those same receipts.

## Scene artwork

The map is schematic. Its pins select the catalog IDs listed above. A portrait map and a landscape map share the same interaction model. Choosing a city zooms into its settlement. The title kite responds to pointer motion and dragging. Matches use the two-axis flight input.

The built-in image generator produced the scenery bundled under `public/`. Labels, map pins, equipment colors, moving kites, strings and effects are composed at runtime.

| Asset                      | Generation prompt direction                                                                                                                                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ahmedabad-sunset.webp      | Widescreen golden-hour Ahmedabad terraces, water tanks, laundry and temple spire. Teal-to-apricot sky, angular gouache shapes, sunlit rim highlights and a wooden kite spool on the right. Leave open sky for the kite and title. |
| jaipur-sunset.webp         | Widescreen Jaipur rooftop panorama with pink sandstone parapets, arched windows, chhatris, a distant ridge fort and soft lilac haze. Open central sky and dark terraces framing the lower corners.                                |
| flight-atlas.webp          | Antique landscape game atlas on honey parchment with olive groves, ochre paths and a teal river. Miniature golden Ahmedabad and a bridge in the lower left, pink Jaipur palace and ridge fort in the upper right.                 |
| flight-atlas-portrait.webp | Portrait atlas with sandy hills in the upper quarter, miniature Jaipur in the upper right and riverfront Ahmedabad in the lower left. Fine ink contours, isometric architecture and restrained gouache color.                     |
