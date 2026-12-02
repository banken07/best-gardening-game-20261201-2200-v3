# RAIN-BET GARDEN — Morning Market & Storm Wagers

A 28-day gardening game for the make.fun bounty "Make the best gardening game".

## The game

28 days, 4 seasons, 12 plots in 3 beds. Goal: **1,000 coins before the Harvest Festival**.

Three systems make every day a real decision:

1. **Morning Market** — every morning the market opens 3 orders (crop × qty × price × deadline). Order deadlines follow the crop's grow time (deadline = grow + 1 day), so orders can actually be filled. Deliver for 1.5–2x the spot price, or sell at the spot price. Miss the deadline and the order is gone.
2. **Storm Wagers** — the forecast shows the TRUE rain probability for the next 3 days, taken from a seeded weather table (28 days: 10 rain, 6 drought, 12 cloudy). Rain crops (Stormberry, Monsoon Melon) pay **3x when harvested in the rain** — but a ripe rain crop **wilts to 0 if drought dawns**. Drought is common here. The bet is visible: a big "READY 3x!" banner on ripe rain crops, and the daily-choice panel prints the risk in plain words.
3. **The Kitchen** — 6 recipes (one per crop pair + a Festival Feast). Cook harvested crops (1 energy, sells on the spot) for ~2.2x the crop value. Recipes unlock progressively as you cook — that is the progression; there is no upgrade shop.

Also in the mix: a scarce water tank (12, refills 5/day, rain refills it free and waters for you), 12 energy a day, weeds and aphids overnight, favourite-season 2x growth, and a celebrating Harvest Festival end screen — bunting, fireworks, a trophy — with every number computed from the real seeded weather table.

## Controls

- Click a plot to plant / water / harvest (tools 1–4, or click the tool buttons).
- Click an order card to deliver it. Click a recipe card to cook it. Click a basket cell to sell a crop.
- Q/E change the selected seed. S sells the selected crop. C cooks the first recipe. Space ends the day. R restarts. M mutes.

## Determinism

`GAME_SEED = 20261203`, mulberry32, seeded 28-day weather table. The same
seed always produces the same forecast, the same orders and the same
festival. No randomness is claimed that the table does not deliver: the
forecast shows probabilities, the outcome follows the table.

## Run it

```sh
node serve.ts 8080   # then open http://127.0.0.1:8080/
```

## Layout

- `game/` — the game (`index.html`, `style.css`, `src/*.js`)
- `screenshots/` — 4 staged screenshots (1024×640 JPEG)
- `main.ts` — build entrypoint: stages game + screenshots, writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's build helper (unmodified copy from the kit)
- `.makefun/` — freshness anchor (`freshness.json`) and owner (`owner.json`)

## License

MIT
