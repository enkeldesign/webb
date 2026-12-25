# POSTAL

A portrait-first dispatch game set in Sweden. Play at [enkel.design/postal/](https://enkel.design/postal/).

## First shift

Start on the belt in Sundsvall. The crew scans labels. You sort the highlighted parcel by tapping its bay or dragging it there. Tap any other box to change the order. Every third new sort in a row pays a larger bonus. The crew accepts the bay you choose, even if it is wrong.

1. Match the Timrå delivery and the starred Söråker pickup to **Local**. Choose what to scan first. **Transfers** helps returning parcels get back on the belt quickly. Tap **Scan** to help the crew.
2. Tap each sorted card in stop order, then **Send**. At the depot the card loads onto the vehicle for its bay. On a route map an unclaimed card from that hub loads onto the vehicle you are viewing. A crate marked ×2 needs two slots. Tap a loaded card to remove it. Only a departure starts the clock.
3. Send the van, then sort and plan other loads while it travels. Each depot and route type keeps its own load. Tap a card marked **P** to resume a parked load.
4. Follow **P01-02** from Söråker. It reaches Sundsvall when the van returns. Sort it for the regional truck to Gävle, the national lorry to Stockholm and the jet to København. Each connection keeps the original deadline.
5. On the maps, tap a dashed card to locate a parcel on the belt. **Parcels** shows every shipment. Inspect a ticket to follow it, see its carrier bonus or check its history. Tap a moving vehicle to inspect a run. Three on-time stops charge Turbo, which halves travel time on a new or active run.

The guide starts automatically and shows one action at a time. Tap **Hide** to play on your own. If you already have a shift in progress from the previous release, you get a one-time practice run. **Skip** returns to the saved career. **Pause → Play depot & delivery tutorial** runs a practice shift separately from your career. **Pause → Return to career** takes you back.

## When things go wrong

Check the stop list against the label before sending. Tap the info button on a sorted card to change vehicles. A wrong dispatch is discovered at the actual stop. It breaks the streak and opens a case on the same ticket. The original delivery still needs doing.

Tap **!** to investigate. The six types of case involve label fragments, transfer times, cage positions, bin scans, crate weights and seal sequences. Each rejected choice takes four seconds off the parcel’s deadline. First-try solves on incoming cases earn 35 coins.

A parcel you sent astray needs a pickup. Solve the case, load the collection order and dispatch the vehicle. When the vehicle gets back, sort the parcel again for the original destination. The ticket keeps its deadline. Pickups and repeat sorts for the same leg pay no extra coins.

## The network

- All four maps and fleet types are open on day one. Choose from all 21 home depots, six overseas circuits and six carrier contracts between shifts. On-time hub deliveries mark your progress on the network map.
- On day three, investigate the lost birthday gift from Chicago. Follow it from Stockholm to Sundsvall and on to Timrå.
- Shifts grow to 26 shipments with up to four legs each. Collect 147 Swedish and 36 overseas postmarks through six service conditions. The network is schematic. Road lengths, districts, timings and companies are game rules.
- Each shift pays stars for completion, meeting the on-time target and perfect service. A perfect Rush shift earns a gold seal once per home depot. Rush tightens deadlines and pays an additional 60% on punctual stops.

Tap the day counter for goals, the coin balance for fleet upgrades or Pause for sound and reduced motion. Menus pause play. Speed cycles through normal, double and half speed. D switches between depot and routes. Z, X, C and V sort into the four bays. Number keys 1–9 select sorted parcels, T toggles Turbo, P pauses, and Space sends when a control does not have focus.

The game stores one career per browser under `postal.routebook.1`. Reopening during a shift starts paused. Active saves from the previous route game keep their trips, loads, coins and deadlines. An untouched opening shift starts with the new belt.

## Development

Serve the repository over HTTP and open `/postal/`. No build, third-party scripts, network API or package installation is required.

```sh
python3 -m http.server 8000
node --test postal/tests/*.test.mjs
```

- `runtime/atlas.js` contains the network and shipping rules.
- `runtime/game.js` owns serializable state, routing, staff, scoring and progression.
- `runtime/cases.js` generates the investigation reports and rotates case types across shifts.
- `runtime/depot.js` renders the sorting controls and follows live parcel state for the tutorial.
- `runtime/map.js` and `runtime/art.js` render the map and vehicle movement. The two canvases separate static scenery from moving props.
- `main.mjs`, `runtime/pages.js` and `runtime/icons.js` handle controls, dialogs and the dispatch desk.
- `sw.js` retires the previous POSTAL worker and its cache.

The game uses a subset of Montserrat Bold under the SIL Open Font License in `assets/OFL.txt`. Original effects for the stamp, van horn and delivery bell were generated with OpenAI Sound.

## Shared static files

TURN still loads two Kenney CC0 models from the City Kit Commercial and Roads packs at their existing URLs under `postal/assets/kenney/`. Each GLB requires its own `Textures/colormap.png`. TURN tests and the wiki generator import Three.js from `postal/vendor/`. Keep the models, textures, Three.js modules and their licenses in place until the consuming project changes those paths. The new POSTAL runtime does not load them.
