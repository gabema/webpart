# Rampart-style phone game design

Dec 31, 2026 · @Gabe

## Pairing: Wi-Fi instead of Bluetooth

Build it as a web app that connects phones over local Wi-Fi or a hotspot, paired by scanning a QR code. A browser cannot pair two phones over Bluetooth:

- Web Bluetooth only lets a page [act as the central device](https://lists.w3.org/Archives/Public/public-web-bluetooth-log/2022May/0007.html), so neither phone can be the peripheral the other connects to.
- Safari on iPhone and iPad [does not support Web Bluetooth](https://caniuse.com/web-bluetooth) natively.

| Option | Connection | Works on | Trade-off |
| --- | --- | --- | --- |
| Web app + WebRTC (recommended) | Same Wi-Fi or hotspot | iPhone and Android browsers | Not Bluetooth |
| Wrapped app (Capacitor + Bluetooth plugin with peripheral mode) | Bluetooth Low Energy | iPhone and Android, installed | App install, native code, more device testing |

**Decided:** same-network play over WebRTC. If Bluetooth ever becomes a requirement, take the second row. The game code stays the same and only the network layer changes.

## Gameplay

Two to four players hold territories separated by rivers, and the last one able to enclose a castle wins. The working title is **Bastion**, with original art and sound. The numbers below are starting values to tune in playtests.

1. **Claim (10 s, once):** pick one of three castles. A starting wall appears around it. If time runs out, the host picks one at random.
2. **Arm (10 s):** place cannons inside enclosed land. You get 2 if your home castle is enclosed and 1 for each other enclosed castle. Cannons you have no room for are lost.
3. **Battle (15 s):** tap enemy tiles to fire. Each cannon has one ball in the air at a time, and a hit destroys one wall tile and leaves rubble. Every ball flies for 2 s. Balls in the air when time runs out still land and count, and Rebuild starts after the last one.
4. **Rebuild (25 s):** place random wall pieces of 1 to 5 tiles. Rotate them to close gaps around at least one castle. Pieces cannot cover rubble, walls, cannons, castles or water.
5. **Check:** a player with no enclosed castle is out. Otherwise, return to Arm.

- **Enclosed** means a flood fill from the edge of the player's own 16 by 20 grid cannot reach the tile, counting diagonal movement. Walls must therefore join edge to edge at corners. Only walls stop the fill: water, rubble, cannons and castles do not.
- **Cannons** cover 2 by 2 tiles, survive between rounds and cannot be destroyed. They only fire while all four tiles are enclosed.
- **Rubble** blocks building during the next Rebuild, then clears before Check. Players must route around a hole instead of patching it.
- **Map rule:** every starting wall has at least 2 buildable tiles outside it on all sides, so a detour is always possible.
- **Pieces:** everyone gets the same random sequence and works through it at their own pace. A piece that fits nowhere is replaced automatically.
- **Score:** 1 point per enclosed non-wall tile at each Check, plus 2 points per enemy wall tile destroyed. Points add up over the match.
- **Round cap:** after 8 rounds, the surviving player with the highest score wins.
- **Everyone out at once:** if all remaining players fail the same Check, the highest score among them wins.
- **Ties:** most walls destroyed wins, otherwise the match is a draw.

**Three or four players**

- The map has four quadrants. With three players, the fourth is open water.
- Everyone arms, fires and rebuilds at the same time, and can fire at any opponent.
- An eliminated player’s walls and cannons turn to rubble for show, their land can no longer be targeted, and they watch the rest of the match.

## Screens and touch controls

Each phone is held upright and shows its owner’s territory large, so fingers have room. The grid is 16 tiles wide by 20 tall per side, about 22 px per tile on a typical phone.

| Screen | Main view | Controls |
| --- | --- | --- |
| Lobby | Host or Join, player names | QR code display and camera scanner |
| Arm | Your land, enclosed area shaded | Tap to place a cannon, tap a cannon placed this phase to remove it |
| Battle | One opponent’s land, thumbnails of all players | Tap a thumbnail to switch opponent, tap a target to fire |
| Rebuild | Your land, opponent thumbnails | Drag the piece and let go to leave it hovering, tap Rotate, tap Place |
| Result | Winner and round stats | Rematch |

- **Aim assist:** 22 px tiles are smaller than a fingertip, so a shot snaps to the nearest wall tile within 1 tile of the tap.
- The dragged piece floats 2 tiles above the finger so it stays visible.
- Tiles turn green or red before Place is tapped to show whether the piece fits.
- A phase banner, countdown and vibration (where supported) mark each change.

## Architecture and networking

One phone is the authority, so the screens cannot disagree about a wall or a hit.

![Diagram: The host phone runs the game and guests send moves (host and guest phone architecture)](images/chart-71ca50c6c1da6439.png)

+ Host phone · Runs rules and timers · Validates every move · Picks random wall pieces · Draws its own screen
+ Each guest phone (1 to 3) · Reads touch input · Previews piece placement · Animates cannonballs · Draws state from the host
+ One WebRTC data channel per guest
+ Each guest phone (1 to 3) → Host phone: moves: fire, place, rotate
+ Host phone → Each guest phone (1 to 3): accepted events and state

**Pairing steps**

1. All phones open the app on the same Wi-Fi or hotspot.
2. The host shows a QR code containing a connection offer for one guest.
3. That guest scans it and shows an answer QR code.
4. The host scans the answer, then repeats steps 2 to 4 for each further guest.
5. The host starts the game once 2 to 4 players are in the lobby.

- **Stack:** TypeScript, Vite, HTML Canvas, and a service worker so the installed app loads without internet.
- **Modules:** a pure rules engine (grid, pieces, flood fill), a renderer, input handling and a swappable transport.
- **Messages:** send events, not frames. A shot carries origin, target and fire time, and each phone animates it.
- **Clock:** the host's clock is the match clock. Each guest estimates its offset with a few pings on joining and at each phase change, keeping the sample with the shortest round trip.
- **Late moves:** the host judges moves by arrival time and accepts them up to 250 ms after a phase's displayed end. It sets the official fire time when it accepts a shot.
- **Recovery:** the host sends a full snapshot at each phase change and on reconnect.
- **First load:** each phone must open the app over HTTPS with internet once. After that it works offline.
- **Risk:** some networks block phone-to-phone traffic. The first version tells players to use a hotspot instead. A later fallback is a small online signaling and relay server with room codes, which needs internet.

**When a phone drops out**

1. After 3 s without a heartbeat, the match pauses for everyone for up to 60 s. Timers and balls in the air freeze.
2. If the connection does not recover by itself, the host and guest repeat the two QR scans. A saved player ID gives the guest their seat back.
3. When everyone is back, the host sends a snapshot and play resumes after a 3 s countdown.
4. After 60 s, a missing guest is eliminated. A missing host ends the match with no winner.

Phones ask to keep the screen awake during a match, so locking by accident is rare.

## Build plan and decisions

Prove the pairing early, since it carries the most risk.

- [ ] Pairing spike: QR exchange between an iPhone and an Android phone, including over a hotspot
- [ ] Rules engine with tests for enclosure, placement and elimination
- [ ] Single-phone prototype of all phases against a dummy opponent
- [ ] Two-phone play over the data channel, then three and four phones
- [ ] Offline install, reconnect, sound and vibration
- [ ] Playtest and tune timers, grid size and cannon counts

**Decisions (Dec 31, 2026)**

| Question | Decision | Status |
| --- | --- | --- |
| Internet | Offline first, paired by QR code with no server | Decided by Gabe |
| Dropouts | Pause up to 60 s, then eliminate the guest or end the match | Decided by Gabe |
| Rubble | Blocks building for one Rebuild | Decided by Gabe |
| Cannons | Cannot be destroyed | Decided by Gabe |
| Bluetooth | Not required | Proposed default |
| Room codes and server | Not in the first version, revisit after the pairing spike | Proposed default |
| Solo mode | Not in the first version | Proposed default |
| All other rules and timings above | Starting values | Proposed default, tune in playtests |

**For the pairing spike to answer**

- Can two QR scans finish comfortably inside the 60 s pause?
- Does a connection survive a brief screen lock or app switch?
