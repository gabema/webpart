# 0002. Build a web app that connects phones over WebRTC

- **Status:** Proposed, needs the pairing spike
- **Date:** 2026-12-31

## Context

Two to four people nearby should be able to play across iPhone and Android. A browser page cannot act as a Bluetooth peripheral, and Safari on iPhone does not support Web Bluetooth.

## Decision

Build an installable web app with TypeScript, Vite and HTML Canvas. Phones on the same Wi-Fi or hotspot connect through WebRTC data channels, one per guest.

## Alternatives considered

- **Wrapped app with Bluetooth Low Energy:** works without a shared network, but needs an app install, native code and more device testing.

## Consequences

- One codebase serves both platforms, with no app store.
- Players need a shared network, and some networks block phone-to-phone traffic.
- Browsers can hide local addresses behind `.local` names, which must resolve on a hotspot.

**Accept when** the spike connects an iPhone and an Android phone, with each as host, over Wi-Fi and over each phone's hotspot. If hotspots fail, revisit Bluetooth or a relay server.
