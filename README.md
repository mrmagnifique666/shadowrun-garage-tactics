# Garage Run

An original, unofficial single-player turn-based cyberpunk tactics game inspired by the user-provided garage scene. It runs as a static website: no account, backend, external library, or server-side save is required.

## Play
- Select an operative from the crew rail.
- **Move**: choose Move, then click a free tile (up to 3 grid spaces; blocked tiles are marked in the game board).
- **Fire**: choose Fire, then click a hostile within the equipped weapon's range.
- **Ability**: choose Ability, then target a hostile; class abilities cost 2 AP.
- **Reload** costs 1 AP; **End Turn** gives hostiles their phase and refreshes crew AP.
- Complete contracts to earn ¥ and XP. Level-ups grant skill points. Gear, cyberware, field look and progress are saved in this browser's local storage.

## Contracts
Three escalating contracts: Garage Breach, Dead Relay, and Skyhook. Crew: Nico (Rigger), Mara (Street Samurai), and Byte (Decker). Weapons, upgrades, and appearances are editable in the Operations rail.

## Run locally
Open `site/index.html` from any static web server, for example:

```sh
python -m http.server 4173 --directory site
```

Then visit `http://127.0.0.1:4173/`.

## Tests

```sh
npm test
```

The GitHub Pages workflow deploys only the `site/` directory. No secrets are used by this game.

Unofficial fan-made work; not affiliated with or endorsed by Shadowrun or any rights holder.
