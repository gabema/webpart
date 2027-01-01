# Pairing spike

A throwaway page that tests whether two phones can connect by swapping two QR codes, with no server. It informs [ADR 0002](../../docs/adr/0002-web-app-over-webrtc.md), [ADR 0003](../../docs/adr/0003-offline-qr-pairing.md) and [ADR 0007](../../docs/adr/0007-pause-on-dropout.md). Measurements go in [RESULTS.md](RESULTS.md).

There is no build step. `public/` is the whole site; nothing outside it needs to be served.

```bash
python3 -m http.server 8137 --bind 127.0.0.1 --directory spikes/pairing/public
```

```bash
node --test spikes/pairing/test/codec.check.mjs
```

On a computer, open `http://localhost:8137` in two tabs and swap codes under "No camera? Copy and paste codes". Phones need an HTTPS address for the camera and offline use.

The phones use `https://gabema.github.io/webpart/`, served by GitHub Pages from the `gh-pages` branch, which holds only the contents of `public/`. To update it, commit, then run:

```bash
git push origin "$(git subtree split --prefix spikes/pairing/public)":refs/heads/gh-pages
```

After changing any file in `public/`, raise `VERSION` in `sw.js`, or phones keep the old copy.

## Before testing

1. Use Safari on the iPhone and Chrome on the Android phone. Update both. Do not use private tabs, or add the page to the Home Screen, which would keep separate storage.
2. Turn off any VPN and iCloud Private Relay for the test, or write down that they were on.
3. Open the page on both phones. Wait for **Saved for offline use**.
4. Allow the camera, and local network access if either phone asks. Write down any prompt you see.

## One pairing run

1. On both phones, choose the phone, the network and what the run tests.
2. Tap **Host** on one phone and **Join** on the other.
3. Point the guest at the host's code. The guest then shows its own code.
4. Point the host at the guest's code. There is nothing to tap.
5. Both should say **Connected**. Leave them for 20 seconds, then tap **Start over** on both.

If it is not connected 30 seconds after the second scan, that run failed. Tap **Start over** and try twice more. A repeated failure is a useful result.

## Test A: six pairings

| Run | Network | Host |
| --- | --- | --- |
| A1 | Shared Wi-Fi | iPhone |
| A2 | Shared Wi-Fi | Android |
| A3 | iPhone hotspot, Android joined to it | iPhone |
| A4 | iPhone hotspot, Android joined to it | Android |
| A5 | Android hotspot, iPhone joined to it | iPhone |
| A6 | Android hotspot, iPhone joined to it | Android |

"Host" is the phone that taps Host, which need not be the phone sharing its hotspot. Use a home network for A1 and A2; guest networks often block phone-to-phone traffic.

If all six work, repeat A3 and A5 with **Ask for the camera before making the first code** unticked. After making the code, the host taps **Open camera to scan the answer**. Reload the page first. This shows whether `.local` names work on a hotspot, if the browser hides the address at all.

## Test B: offline

1. On both phones, close the page's tab. Turn on airplane mode and leave Wi-Fi off.
2. Open the page's address again. Write down whether it loads.
3. Keep airplane mode on for the iPhone. On the Android phone, turn airplane mode off, mobile data off, and its hotspot on. Join the iPhone to that hotspot.
4. Do one run as **Offline load and pairing**. The log should say `website reachable: false`.

If the Android phone will not share a hotspot without mobile data, use a Wi-Fi router with its internet cable unplugged.

## Test C: time to pair again

ADR 0007 allows 60 s from the pause. Do this three times on whichever network worked best, as **Re-pairing after a drop**:

1. Pair the phones, then put both down.
2. Start a stopwatch and tap **Start over** on both phones at the same time.
3. Pair again at a normal pace. Stop the stopwatch when both say **Connected**.

Try to include one run by someone who has not done it before. Their time matters more than yours.

## Test D: screen lock and app switch

Pair as **Screen lock or app switch**. For each line below, do it on one phone, come back, and wait 20 seconds. Write down whether both phones return to **Connected** without scanning. If not, pair again before the next line.

| Run | On the | Action |
| --- | --- | --- |
| D1 | iPhone | Lock for 5 s |
| D2 | iPhone | Lock for 30 s |
| D3 | iPhone | Another app for 10 s |
| D4 | Android | Lock for 5 s |
| D5 | Android | Lock for 30 s |
| D6 | Android | Another app for 10 s |

Do D1 to D3 once with the iPhone as host and once as guest if you have time.

## Sending the results

On each phone, tap **Copy all results** or **Share results** and send the text to the computer. It holds times, browser versions and the kind of address used. Private IPv4 addresses lose their last number, and public addresses are not included.

## What the browser docs say

Checked on 2026-12-31. The phone results matter more than this list.

- **QR scanning:** Safari on iPhone has `BarcodeDetector` [off by default](https://caniuse.com/mdn-api_barcodedetector_barcodedetector). The page uses jsQR on both phones instead.
- **Safari addresses:** WebKit's [WebRTC post](https://webkit.org/blog/7763/a-closer-look-into-webrtc) says local addresses are exposed only once camera or microphone access is granted. The post is from 2017.
- **Chrome addresses:** Chrome [replaces local addresses with `.local` names](https://groups.google.com/g/discuss-webrtc/c/6stQXi72BEU) unless the site has camera or microphone permission. In 2019 this did not apply on Android; no current source was found.
- **Chrome's local network permission:** Chrome 142 [added a prompt](https://developer.chrome.com/blog/local-network-access) for local network requests and plans to cover WebRTC. No source confirmed that it does yet. The page logs the permission state.
- **Backgrounding:** developers [report](https://developer.apple.com/forums/thread/774239) that Safari suspends WebRTC when the screen locks. Test D checks this.
