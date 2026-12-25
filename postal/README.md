# POSTAL

A portrait-first dispatch game set in Sweden. Play at [enkel.design/postal/](https://enkel.design/postal/).

## First shift

Start in Sundsvall. Tap a town or a parcel to choose the first stop. Add another parcel, or let **Quick load** propose a trip. A heavy crate fills two slots. Tap a selected parcel to remove it. Only a departure starts the clock.

Pack the van for a full-load bonus, pair adjacent towns and watch the timers. A late drop still counts toward finishing the shift. Three punctual stops charge Turbo. Arm it before a departure or tap an active vehicle to speed up its remaining journey.

Open the depot to prioritise urgent parcels, connections, express work or high-value cargo. Tap a sorting box to help. **Parcels** shows every shipment, including pending transfers and completed stops. Inspect a card for carrier rules, its route and its scan history.

## The network

- Day 2 adds trucks between seven depots in a postal district. On-time hub deliveries open new starting depots.
- Day 3 adds national flights between districts and a lost gift from Chicago. Match the bag number to the scan register, then follow the same parcel from Stockholm to Sundsvall and on to Timrå.
- Day 4 opens overseas flights. Pick one of six circuits when planning tomorrow.
- Later shifts mix up to 26 shipments, up to three legs per job, six service conditions and six carrier contracts. Earn postmarks at 147 Swedish and 36 overseas destinations. The map is a schematic network. Road lengths, districts, timings and companies are game rules.
- Each shift pays stars for completion, meeting the on-time target and perfect service. A perfect Rush shift earns a gold seal once per home depot. Rush tightens deadlines and pays an additional 60% on punctual stops.

Tap the day counter for goals, the coin balance for fleet upgrades or Pause for sound and reduced motion. Menus pause play. Speed cycles through normal, double and half speed. Number keys 1–9 select parcels, T toggles Turbo, P pauses, and Space sends when a control does not have focus.

The game stores a single career per browser in local storage under `postal.routebook.1`. Reopening during a shift starts paused. A fresh career is independent of the retired game.

## Development

Serve the repository over HTTP and open `/postal/`. No build, third-party scripts, network API or package installation is required.

```sh
python3 -m http.server 8000
node --test postal/tests/*.test.mjs
```

- `runtime/atlas.js` contains the network and shipping rules.
- `runtime/game.js` owns serializable state, routing, staff, scoring and progression.
- `runtime/map.js` and `runtime/art.js` render the map and vehicle movement. The two canvases separate static scenery from moving props.
- `main.mjs`, `runtime/pages.js` and `runtime/icons.js` handle controls, dialogs and the dispatch desk.
- `sw.js` retires the previous POSTAL worker and its cache.

The game uses a subset of Montserrat Bold under the SIL Open Font License in `assets/OFL.txt`. Original effects for the stamp, van horn and delivery bell were generated with OpenAI Sound.

## Shared static files

TURN still loads two Kenney CC0 models from the City Kit Commercial and Roads packs at their existing URLs under `postal/assets/kenney/`. Each GLB requires its own `Textures/colormap.png`. TURN tests and the wiki generator import Three.js from `postal/vendor/`. Keep the models, textures, Three.js modules and their licenses in place until the consuming project changes those paths. The new POSTAL runtime does not load them.
