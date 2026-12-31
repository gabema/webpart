# Pairing results

**Runs A1 and A3 to A6 connected, as reported by Gabe.** Their measurements are still to come, and A2 has not been reported. Only numbers measured on real phones go in the phone tables. Steps are in [README.md](README.md).

## Phones

| | iPhone | Android |
| --- | --- | --- |
| Model | | |
| System version | | |
| Browser version | | |
| Prompts seen | | |

## A: pairing

| Run | Network | Host | Connected? | Tries | Host candidates | Guest candidates | Largest QR (characters) | First QR to connected | Median round trip |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A1 | Shared Wi-Fi | iPhone | Yes | | | | | | |
| A2 | Shared Wi-Fi | Android | | | | | | | |
| A3 | iPhone hotspot | iPhone | Yes | | | | | | |
| A4 | iPhone hotspot | Android | Yes | | | | | | |
| A5 | Android hotspot | iPhone | Yes | | | | | | |
| A6 | Android hotspot | Android | Yes | | | | | | |
| A3, camera later | iPhone hotspot | iPhone | | | | | | | |
| A5, camera later | Android hotspot | iPhone | | | | | | | |

## B: offline

| Question | iPhone | Android |
| --- | --- | --- |
| Page loads with no network? | | |
| Pairs with the website unreachable? | | |

## C: time to pair again (limit 60 s)

| Try | Who | Stopwatch | Page: first QR to connected |
| --- | --- | --- | --- |
| 1 | | | |
| 2 | | | |
| 3 | | | |

## D: lock and app switch

| Run | Phone and action | Recovered without scanning? | Longest silence |
| --- | --- | --- | --- |
| D1 | iPhone, lock 5 s | | |
| D2 | iPhone, lock 30 s | | |
| D3 | iPhone, other app 10 s | | |
| D4 | Android, lock 5 s | | |
| D5 | Android, lock 30 s | | |
| D6 | Android, other app 10 s | | |

## Computer checks, 2026-12-31

Two tabs of one browser on one Mac, in a Chromium browser pane and in Chrome. These show that the page works, and say nothing about phones or networks.

- Paired through the page's own scanning loop, using a simulated camera that showed each tab the other's QR code.
- Each code was 115 characters (QR version 7) with one `.local` address. The full SDP was 563 to 587 characters.
- The channel opened after the host held back its scan, 41 s after the guest scanned the offer.
- With the web server stopped, the page loaded from its cache and paired using pasted codes.
- A wrong code was refused, and closing one tab's connection was reported on the other.
- The live GitHub Pages copy matched these files. In Chrome it loaded with the network off, and two tabs paired on it with the network on.
- With the camera allowed, Chrome gave a real `192.168.0.x` address instead of a `.local` name, and the code shrank to 99 characters.
- Chrome's simulated offline mode also blocks WebRTC, so it cannot test offline pairing. The stopped-server check above did.
- Not checked: Safari, a real camera, or two devices.

## Recommendation

Waiting for the phone results.
