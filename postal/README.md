# POSTAL

A portrait-first dispatch game set in Sweden. Play at [enkel.design/postal/](https://enkel.design/postal/).

## First shift

Start in Sundsvall. The crew scans the labels. You decide what to sort, what to load and when to leave.

1. **Sort.** Tap the bay that matches the highlighted parcel, or drag the parcel there. Tap a different box to change the order. The Timrå delivery and starred Söråker pickup both go to **Local**. Every third new sort pays 20 coins.
2. **Load.** Tap the two sorted cards in stop order. A tap uses the bay you chose, even on a different route map. Tap again to unload. A ×2 crate takes two slots.
3. **Send.** The first departure starts the clock. Switch between the depot and **Routes** while vehicles travel. The guide follows the same letter from Söråker back to Sundsvall, then on to Gävle, Stockholm and København. Sort and load it again at each transfer.

On a new standard first shift, the other eight parcels get 20 extra seconds so you can watch this journey. The letter keeps its original deadline across all four legs. The guide starts automatically. **Hide** dismisses it without changing the shift. **Pause → Play depot & delivery tutorial** starts a separate practice run. **Skip** returns to the saved career.

## Running several routes

- Tap the route above the cards to check stop times, the pickup return time and projected bonuses. **Make first** moves one stop to the front. Try swapping the first two stops. Timrå first earns 25 more coins for DLH, and filling the van also earns a Nordpost bonus.
- Each origin and vehicle type keeps its own load. Tap a card marked **Parked** to resume it. When no load is selected, **Fleet** lists vehicles on the road and parked loads. Tap a moving vehicle to inspect a run. Three on-time stops charge Turbo, which halves travel time on a new or active run.
- In **Crew**, choose what to scan first. **Transfers** helps returning parcels get back on the belt quickly. Tap **Scan** to help. New arrivals join the end of the belt.
- On a route map, a dashed parcel leads to the belt. **Parcels** shows every shipment. Inspect a ticket to follow it, see its carrier bonus or check its history.

## When things go wrong

The crew accepts the bay you choose. **Undo sort** puts the most recently sorted parcel back in its place until you load it. It keeps its deadline, case evidence and earned sorting coins. Check the stops against the labels before sending. The info button on a sorted card lets you explicitly load it onto any vehicle with room. A wrong dispatch is discovered at the actual stop. It breaks the streak and opens a case on the same ticket. The original delivery still needs doing.

Tap **!** to investigate. The six types of case involve label fragments, transfer times, cage positions, bin scans, crate weights and seal sequences. Each rejected choice takes four seconds off the parcel’s deadline. First-try solves on incoming cases earn 35 coins.

A parcel you sent astray needs a pickup. Solve the case, load the collection order and dispatch the vehicle. When the vehicle gets back, sort the parcel again for the original destination. The ticket keeps its deadline. Pickups and repeat sorts for the same leg pay no extra coins.

## The network

- All four maps and fleet types are open on day one. Choose from all 21 home depots, six overseas circuits and six carrier contracts between shifts. On-time hub deliveries mark your progress on the network map.
- On day three, investigate the lost birthday gift from Chicago. Follow it from Stockholm to Sundsvall and on to Timrå.
- Shifts grow to 26 shipments with up to four legs each. Collect 147 Swedish and 36 overseas postmarks through six service conditions. The network is schematic. Road lengths, districts, timings and companies are game rules.
- Each shift pays stars for completion, meeting the on-time target and perfect service. A perfect Rush shift earns a gold seal once per home depot. Rush tightens deadlines and pays an additional 60% on punctual stops.

Tap the day counter for goals, the coin balance for fleet upgrades or Pause for sound and reduced motion. Menus pause play. Speed cycles through normal, double and half speed. D switches between depot and routes. Z, X, C and V sort into the four bays. Number keys 1–9 select sorted parcels, T toggles Turbo, P pauses, and Space sends when a control does not have focus.

The game stores one career per browser under `postal.routebook.1`. Reopening during a shift starts paused in the same view. Returning to Routes shows the selected load or the most recent map. Active saves from the previous route game keep their trips, loads, coins and deadlines. An untouched opening shift starts with the new belt.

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
- `runtime/dispatch.js` renders the dispatch desk, route slip and next stop tracker.
- `runtime/map.js` and `runtime/art.js` render the map and vehicle movement. The two canvases separate static scenery from moving props.
- `main.mjs`, `runtime/pages.js` and `runtime/icons.js` handle controls, dialogs and artwork.
- `sw.js` retires the previous POSTAL worker and its cache.

The game uses a subset of Montserrat Bold under the SIL Open Font License in `assets/OFL.txt`. Original effects for the stamp, van horn and delivery bell were generated with OpenAI Sound.

## Shared static files

TURN still loads two Kenney CC0 models from the City Kit Commercial and Roads packs at their existing URLs under `postal/assets/kenney/`. Each GLB requires its own `Textures/colormap.png`. TURN tests and the wiki generator import Three.js from `postal/vendor/`. Keep the models, textures, Three.js modules and their licenses in place until the consuming project changes those paths. The new POSTAL runtime does not load them.
