# Pairing results

**One pairing between two real devices is confirmed:** an Android phone with Edge on a Mac, at 20:46 on 2026-12-31. No pairing with an iPhone has been tested. A1 and A3 to A6 were first reported as connected, but Gabe is not sure both phones showed **Connected**, and the one log received shows no connection. Those runs need repeating. Only numbers measured on real phones go in the phone tables. Steps are in [README.md](README.md).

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
| A1 | Shared Wi-Fi | iPhone | | | | | | | |
| A2 | Shared Wi-Fi | Android | | | | | | | |
| A3 | iPhone hotspot | iPhone | | | | | | | |
| A4 | iPhone hotspot | Android | | | | | | | |
| A5 | Android hotspot | iPhone | | | | | | | |
| A6 | Android hotspot | Android | | | | | | | |
| A3, camera later | iPhone hotspot | iPhone | | | | | | | |
| A5, camera later | Android hotspot | iPhone | | | | | | | |

### Android log received 2026-12-31

Edge 159 on the Android phone, all on shared Wi-Fi with the camera first.

| Time | Role | What the log shows |
| --- | --- | --- |
| 13:41:01 | Guest | Scanned a QR code that was not a pairing code. No offer scanned |
| 13:41:46 | Guest | The same |
| 13:42:13 | Guest | The same |
| 14:43:19 | Host | Showed a 184-character offer in 1.1 s. No answer scanned; the page was hidden after 31 s |
| 14:44:32 | Guest | Scanned the offer in 0.6 s and showed a 184-character answer at 0.9 s. No connection logged |
| 14:49:32 | Guest | Scanned the offer in 0.8 s and showed a 184-character answer at 1.0 s. Page hidden after 17 s. No connection logged |

- The Android phone gave five usable addresses: one `192.168.0.x`, one public IPv4 and three global IPv6. That makes a version 10 QR code.
- In the last two runs, the other device gave one `.local` name and no real address.
- The last log ends after the answer was shown. It cannot show whether the host scanned it.
- Gabe later said the host was an iPhone simulator, not a real iPhone. A simulator normally has no camera, which would explain both the `.local` name and the missing second scan. Its own log has not been received. Simulator runs do not count towards the tables above.

### Android log, 14:53 on 2026-12-31

Chrome 159 on the Android phone, guest on shared Wi-Fi, camera first. **Not connected** after 135 s. The host was an iPhone simulator, so this is not counted as A1. Its log has not been received.

- The camera opened after 4.9 s, and the offer was scanned 0.3 s later.
- The answer was 124 characters (QR version 8) with two usable addresses: `192.168.0.x` and one global IPv6.
- The host gave one `.local` name and no real address.
- ICE stayed at `new` for the whole wait, so the phone never began checking a route. That suggests it could not resolve the `.local` name, and that nothing from the host reached it.
- A simulator normally has no camera, so the second scan almost certainly never happened. **This run is incomplete, and is not evidence that the network blocks pairing.**
- It does suggest that a host which only offers a `.local` name depends on the second scan to connect.

### Android log, 15:04 on 2026-12-31 (run M1)

Chrome 159 on the Android phone, guest on shared Wi-Fi. The host was meant to be Safari on the Mac; its log has not been received. **Not connected** after 75 s.

- The offer was scanned in 1.2 s. The answer was 184 characters (QR version 10) with five usable addresses.
- The host gave a real `192.168.0.x` address, not a `.local` name.
- The phone began checking that address straight away, got no usable reply, and reported `failed` 15 s later.
- This does not show whether the host scanned the answer.

### Mac and Android logs, 20:12 on 2026-12-31

The first run with both logs. Edge 159 on the Mac (not Safari) hosted, and Edge 159 on Android was the guest, on shared Wi-Fi, camera first. **Not connected** after 135 s.

- The offer was shown after 3.4 s: 115 characters (QR version 7) with one address.
- The camera opened at 1280×720, but no QR code of any kind was read from it. The second scan never happened, so the two devices never tried a route. **This run says nothing about the network.**
- The phone opened its camera in 0.8 s, scanned the offer at 1.9 s and showed its answer at 2.2 s. It kept the answer up for at least 78 s.
- The answer was 184 characters (QR version 10) with five addresses.
- Gabe confirmed that only the first scan was done: the phone's code was not held in front of the Mac's camera. So this was not a camera or reading failure.
- **Usability finding:** the need for a second scan back to the host was not clear from the page. The real feature must make it obvious. The wording was changed in `pairing-7` and `pairing-8`.
- Edge gave a hidden `.local` name although the camera was open. Chrome on the same Mac gave a real address. The reason is not known.
- This is not the other half of the 15:04 run: the time differs, and that host gave a real address.
- Logs from page version `pairing-6` also give the page version, the number of camera pictures checked and how many held a QR code.

### Mac and Android logs, 20:21 on 2026-12-31

Edge 159 on the Mac hosted, and Edge 159 on Android was the guest (page `pairing-7`), on shared Wi-Fi, camera first. **Both scans worked, but the devices did not connect.** This is the first failure that is not an incomplete run.

- The Mac showed a 99-character offer after 0.3 s and read the phone's answer at 26.1 s. A real camera has now read a phone's code.
- Each side gave one `192.168.0.x` address.
- The Mac checked that route for 15 s, then reported `failed`. It was still failed at 115 s.
- The Mac was running a page older than `pairing-6`. The connection code has not changed since, so that does not explain the failure.
- The phone scanned the offer at 20:21:35.9 and showed a 99-character answer 0.2 s later, down from 184. It checked the route until 20:21:51, then reported `failed`, and was still failed 109 s later.
- The Mac checked from 20:21:41 to 20:21:56, so both were trying for about 10 s, by their own clocks. Neither got a usable reply.
- In the computer checks, a `failed` guest recovered as soon as the host's packets arrived. This phone never did, so probably nothing from the Mac reached it.
- Checks on the Mac: its firewall is off, no VPN is configured, and four of five other addresses on the Wi-Fi answered a ping. It is not known which, if any, is the phone.
- **macOS blocking Edge: unlikely.** The system's settings file holds mixed Local Network records for Edge, but Edge on the Mac opens the router's page (Gabe's check).
- **The browser's own local network permission: ruled out on the Mac.** Microsoft says [Chromium applies it to WebRTC from version 146](https://learn.microsoft.com/ecdn/how-to/configure-local-network-access-policy). In headless Chrome 159 and Edge 159 on the live page, the same 81 packets reached a `192.168.0.x` address on this Mac with the permission unanswered, denied or granted. Not tested on Android.
- **The router and Wi-Fi: ruled out.** At 20:30 the phone opened a plain page served by a script on the Mac. WebRTC route checks from the phone's browser reached the script and its replies got back (`connected` in about 1 s), and the phone answered 4 of 4 pings. That page was served from the Mac's own address, not the live site.
- **Still possible:** the phone's browser treating the live site differently from a local page, or Edge on the Mac not exchanging this traffic with the phone.

### Mac and Android logs, 20:46 on 2026-12-31: connected

Edge 159 on the Mac hosted (page `pairing-8`), on shared Wi-Fi, camera first. Edge 159 on Android was the guest (also `pairing-8`). Both logs show **connected**, by scanning both codes, with no STUN, TURN or signaling server.

| Measure | Result |
| --- | --- |
| Codes | 99 characters each way (QR version 6) |
| Guest's tap to offer scanned | 0.9 s |
| Guest's tap to connected | 34.6 s |
| Host's first QR to answer scanned | 41.3 s |
| Answer scanned to connected | 0.2 s |
| Host's first QR to connected | 41.5 s |
| Route | `192.168.0.x` to `192.168.0.x`, direct |
| Round trip, Mac | median 34 ms, 95% under 386 ms, worst 542 ms (108 pings) |
| Round trip, phone | median 24 ms, 95% under 373 ms, worst 531 ms (60 pings) |

- The phone's route checks reached the Mac 8 s after the code was shown, so about 33 s of the 41.5 s was spent getting the phone's code in front of the Mac's camera.
- After about 29 s connected, the Mac heard nothing for 3 s and logged a pause at 20:47:30, then `disconnected` at 20:47:33. The phone's copy has only 60 pings, so it was probably copied about 15 s after connecting, before the silence. Gabe confirmed switching apps on the phone after copying, which is the likely cause. The time of the switch was not logged.
- **The Mac answered the phone this time.** The phone had a working route 15 ms after it began checking, before the Mac scanned anything. At 20:21 the Mac showed no sign of the phone's checks, and the phone got no reply. So the difference was there from the first packets, not in the scanning.
- **Why this run worked and 20:21 did not is not known.** In between, the Mac's page was reloaded to a newer version and Edge on the Mac opened the router's page. One success after one failure does not show that the problem is gone.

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

Seen in the Android logs, not as a planned test: with the page hidden, Edge kept running it for about 60 s and then froze it (three times: 60, 61 and 61 s). None of those runs was connected.

In the 20:46 run, Gabe switched apps on the phone while connected. The Mac then heard nothing, logged a pause after 3 s and `disconnected` about 3 s later. Its log ends there, so **whether the connection recovers on return is not known**. D6 still needs a planned run.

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
- **A late second scan still works.** With a simulated host that did not reply, a Chrome guest reported `failed` after 15 s, as the Android phone did. It connected within about 0.1 s of the host accepting the answer, at 25 s and at 35 s.
- **Reading size matters.** In simulated 1280-pixel camera pictures, a 184-character code read reliably only from about 400 pixels wide when the page shrank the picture to 800, and from about 200 at full size. The page shrank it until version `pairing-5`.
- From `pairing-7`, a phone with a local network address sends only that one. In simulated pictures 140 pixels wide, 99-character codes read 6 times in 6, and 184-character codes 1 in 6. From 200 pixels up, both always read. Two Chrome tabs still paired.
- Not checked: Safari, a real camera, or two devices.

## Testing paused, 2026-12-31

Gabe stopped testing here so that app work can start, and decided to keep ADRs 0002 and 0003 as Proposed. Still to test, most important first:

1. Any run with a real iPhone.
2. Both phones' hotspots.
3. Repeat pairings, to see whether the 20:21 failure comes back.
4. Recovery after an app switch or screen lock.
5. Loading and pairing offline on a phone.

## Interim recommendation, 2026-12-31

No real iPhone is available, and only one pairing between two real devices has finished (Android with a Mac, shared Wi-Fi). Leave every ADR status as it is.

| ADR | Recommendation | Why |
| --- | --- | --- |
| 0002, WebRTC web app | Stay Proposed | It asks for an iPhone and an Android phone on Wi-Fi and both hotspots. None of that is measured |
| 0003, QR pairing | Stay Proposed | One two-scan pairing worked, in 41.5 s, with a Mac as host. None with an iPhone |
| 0007, 60 s pause | Stay Accepted, 60 s unconfirmed | The one timed pairing took 41.5 s. That fits, with little to spare. Re-pairing and screen lock are not measured |

Most failed runs never had the second scan. The 20:21 run did, and still failed on shared Wi-Fi, though the same devices connected at 20:46. Its cause is not known, so reliability is an open question.

### Still possible without an iPhone

These use Safari on the Mac in place of the iPhone. They are partial evidence and do not fill in tables A to D for the iPhone.

| Run | Test | Result |
| --- | --- | --- |
| M1 | Shared Wi-Fi, Mac hosts | **Connected at 20:46** (Edge), 41.5 s from first QR. Earlier tries at 15:04, 20:12 and 20:21 did not connect; 20:21 is unexplained. Repeat to see if it is reliable |
| M2 | Shared Wi-Fi, Android hosts | |
| M3 | Android hotspot, Mac hosts | |
| M4 | Android hotspot, Android hosts | |
| M5 | Three timed re-pairings (test C) | |
| D4 to D6 | Android lock and app switch, paired with the Mac | |
| B | Android loads the page in airplane mode | |

### Only a real iPhone can show

- Whether its hotspot lets the two phones reach each other.
- Whether Safari gives a real address once the camera is allowed.
- Whether a connection survives an iPhone screen lock or app switch.
- Whether the page loads offline on it.
