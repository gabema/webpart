# Architecture

C4 diagrams of the structure. So far one phone can play against computer opponents, and two phones can play each other. Three or four phones and opening the game offline are still planned. Reasons for the structure are in the [ADRs](../adr/README.md), and the gameplay brief is the [design doc](../../Rampart-style%20phone%20game%20design.md).

## Level 1: System context

Who uses Bastion and what it depends on.

```mermaid
flowchart TB
    host["<b>Host player</b><br/>[Person]<br/>Starts a match and plays"]
    guest["<b>Guest player, 1 to 3</b><br/>[Person]<br/>Joins a match and plays"]
    bastion["<b>Bastion</b><br/>[Software system]<br/>Castle siege game for 2 to 4<br/>nearby phones"]
    web["<b>Static web host</b><br/>[External system]<br/>Serves the app files"]

    host -->|"Hosts and plays"| bastion
    guest -->|"Joins and plays"| bastion
    bastion -->|"Downloads the app once,<br/>then checks for updates<br/>[HTTPS]"| web

    classDef person fill:#0b3d75,stroke:#072a52,color:#fff
    classDef system fill:#1a66b8,stroke:#0b3d75,color:#fff
    classDef external fill:#666,stroke:#444,color:#fff
    class host,guest person
    class bastion system
    class web external
```

No internet is needed during a match. The shared Wi-Fi or hotspot only carries traffic between phones.

## Level 2: Containers

What runs on one phone. Every phone runs the same app; host and guest are roles chosen in the lobby.

```mermaid
flowchart TB
    player["<b>Player</b><br/>[Person]"]

    subgraph phone["Bastion on one phone"]
        app["<b>Web app</b><br/>[Container: TypeScript, HTML Canvas]<br/>Screens, touch input and pairing.<br/>As host, also runs rules and timers"]
        sw["<b>Service worker</b><br/>[Container, planned]<br/>Serves the app offline"]
        cache[("<b>App cache</b><br/>[Container, planned]<br/>App files")]
        store[("<b>Local store</b><br/>[Container: browser storage]<br/>Name, seat in a match<br/>and settings")]
    end

    peer["<b>Web app on another phone</b><br/>[Container: same app, other role]"]
    web["<b>Static web host</b><br/>[External system]"]

    player -->|"Plays<br/>[touch, camera]"| app
    app -->|"Downloads app files<br/>[HTTPS]"| web
    app -.->|"Loads app files through"| sw
    sw -.->|"Reads and writes"| cache
    sw -.->|"Downloads updates<br/>[HTTPS]"| web
    app -->|"Reads and writes"| store
    app <-->|"Moves, match state, events<br/>[WebRTC data channel]"| peer
    app <-.->|"Offer and answer<br/>[QR codes, by camera]"| peer

    classDef person fill:#0b3d75,stroke:#072a52,color:#fff
    classDef container fill:#2f7fd1,stroke:#1a66b8,color:#fff
    classDef external fill:#666,stroke:#444,color:#fff
    class player person
    classDef planned fill:#e8eef5,stroke:#1a66b8,color:#12304f,stroke-dasharray:5 5
    class app,store,peer container
    class sw,cache planned
    class web external
    style phone fill:none,stroke:#888,stroke-dasharray:5 5
```

- Guests connect only to the host, never to each other ([ADR 0004](../adr/0004-host-phone-is-authoritative.md)).
- Dashed boxes are planned.
- The WebRTC and QR links are built, but their decisions stay proposed until an iPhone and hotspots have been tested ([ADR 0002](../adr/0002-web-app-over-webrtc.md), [ADR 0003](../adr/0003-offline-qr-pairing.md)).

## Level 3: Components

The parts of the web app. A match runs in one of two ways, and the screens treat both alike.

```mermaid
flowchart TB
    player["<b>Player</b><br/>[Person]"]

    subgraph app["Web app"]
        screens["<b>Screens</b><br/>[Component: src/app]<br/>Start, pairing, lobby, match<br/>and result"]
        touch["<b>Touch</b><br/>[Component: src/touch]<br/>Turns touches into moves"]
        display["<b>Display</b><br/>[Component: src/display]<br/>Layout, and boards on Canvas"]
        practice["<b>Practice match</b><br/>[Component: src/practice]<br/>Computer opponents<br/>and settings"]
        pairing["<b>Pairing</b><br/>[Component: src/pairing]<br/>QR codes, camera and<br/>the WebRTC connection"]
        twoplayer["<b>Two-player match</b><br/>[Component: src/two-player]<br/>Host and guest sides,<br/>pauses and dropouts"]
        session["<b>Session</b><br/>[Component: src/session]<br/>Match time, the host's copy of<br/>the match and round summary"]
        engine["<b>Rules engine</b><br/>[Component: src/engine]<br/>Judges moves, runs phases,<br/>keeps the match state"]
    end

    peer["<b>Web app on another phone</b><br/>[Container]"]

    player -->|"Touches"| screens
    screens -->|"Asks what a<br/>touch means"| touch
    screens -->|"Draws with"| display
    screens -->|"Plays alone<br/>through"| practice
    screens -->|"Connects with"| pairing
    screens -->|"Plays together<br/>through"| twoplayer
    practice -->|"Runs the match in"| session
    twoplayer -->|"Runs the match in,<br/>as host"| session
    twoplayer -->|"Shows its own moves early<br/>with, as guest"| engine
    session -->|"Applies moves<br/>and advances time"| engine
    pairing -->|"Hands over the<br/>open connection"| twoplayer
    pairing <-->|"Codes by camera,<br/>then all messages"| peer

    classDef person fill:#0b3d75,stroke:#072a52,color:#fff
    classDef container fill:#2f7fd1,stroke:#1a66b8,color:#fff
    classDef built fill:#1d6b45,stroke:#0f4a2e,color:#fff
    class player person
    class peer container
    class screens,touch,display,practice,pairing,twoplayer,session,engine built
    style app fill:none,stroke:#888,stroke-dasharray:5 5
```

- The rules engine uses no browser APIs, network or clock ([ADR 0005](../adr/0005-pure-rules-engine.md)). Its rules are in the OpenSpec specs.
- Only the host's engine decides ([ADR 0004](../adr/0004-host-phone-is-authoritative.md)). The host sends the full match state with every change ([ADR 0011](../adr/0011-full-state-with-every-change.md)).
- Only pairing knows about WebRTC. The two-player match uses a small connection interface, which tests replace with a simulated network.
- Touch, layout and screen wording are plain functions, tested without a browser ([ADR 0010](../adr/0010-canvas-boards-html-controls.md)).
