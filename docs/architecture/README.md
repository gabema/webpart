# Architecture

C4 diagrams of the structure. Only the rules engine is built so far; the rest is planned. Reasons for the structure are in the [ADRs](../adr/README.md), and the gameplay brief is the [design doc](../../Rampart-style%20phone%20game%20design.md).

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
        sw["<b>Service worker</b><br/>[Container: JavaScript]<br/>Serves the app offline"]
        cache[("<b>App cache</b><br/>[Container: Cache Storage]<br/>App files")]
        store[("<b>Local store</b><br/>[Container: browser storage]<br/>Player ID and name")]
    end

    peer["<b>Web app on another phone</b><br/>[Container: same app, other role]"]
    web["<b>Static web host</b><br/>[External system]"]

    player -->|"Plays<br/>[touch, camera]"| app
    app -->|"Loads app files through"| sw
    sw -->|"Reads and writes"| cache
    sw -->|"Downloads updates<br/>[HTTPS]"| web
    app -->|"Reads and writes"| store
    app <-->|"Moves, events, snapshots<br/>[WebRTC data channel]"| peer
    app <-.->|"Offer and answer<br/>[QR codes, by camera]"| peer

    classDef person fill:#0b3d75,stroke:#072a52,color:#fff
    classDef container fill:#2f7fd1,stroke:#1a66b8,color:#fff
    classDef external fill:#666,stroke:#444,color:#fff
    class player person
    class app,sw,cache,store,peer container
    class web external
    style phone fill:none,stroke:#888,stroke-dasharray:5 5
```

- Guests connect only to the host, never to each other ([ADR 0004](../adr/0004-host-phone-is-authoritative.md)).
- The WebRTC and QR links are proposed until the pairing spike confirms them ([ADR 0002](../adr/0002-web-app-over-webrtc.md), [ADR 0003](../adr/0003-offline-qr-pairing.md)).

## Level 3: Components

The parts of the web app. Dashed boxes are planned and may change.

```mermaid
flowchart TB
    player["<b>Player</b><br/>[Person]"]

    subgraph app["Web app"]
        input["<b>Input</b><br/>[Component, planned]<br/>Turns touches into moves"]
        renderer["<b>Renderer</b><br/>[Component, planned]<br/>Draws the match"]
        session["<b>Match session</b><br/>[Component, planned]<br/>Runs match time as host,<br/>follows the host as guest"]
        engine["<b>Rules engine</b><br/>[Component: src/engine]<br/>Judges moves, runs phases,<br/>keeps the match state"]
        transport["<b>Transport</b><br/>[Component, planned]<br/>Sends messages between phones"]
    end

    peer["<b>Web app on another phone</b><br/>[Container]"]

    player -->|"Touches"| input
    renderer -->|"Shows the match to"| player
    input -->|"Sends moves to"| session
    session -->|"As host, applies moves<br/>and advances time"| engine
    session -->|"Passes state<br/>and events to"| renderer
    session <-->|"Moves, events,<br/>snapshots"| transport
    transport <-->|"Messages"| peer

    classDef person fill:#0b3d75,stroke:#072a52,color:#fff
    classDef container fill:#2f7fd1,stroke:#1a66b8,color:#fff
    classDef built fill:#1d6b45,stroke:#0f4a2e,color:#fff
    classDef planned fill:#e8eef5,stroke:#1a66b8,color:#12304f,stroke-dasharray:5 5
    class player person
    class peer container
    class engine built
    class input,renderer,session,transport planned
    style app fill:none,stroke:#888,stroke-dasharray:5 5
```

- The rules engine uses no browser APIs, network or clock ([ADR 0005](../adr/0005-pure-rules-engine.md)). Its rules are in the OpenSpec specs.
- Only the host runs the engine ([ADR 0004](../adr/0004-host-phone-is-authoritative.md)).
