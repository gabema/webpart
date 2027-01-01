import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { loadText, NAME, saveText } from "../../src/app/storage";
import { describeProblem, pairingProblem, viewLobby, viewNext, viewPairing } from "../../src/app/two-phone-views";
import type { Camera } from "../../src/pairing/camera";
import { candidatesOf, pack, unpack } from "../../src/pairing/codec";
import { Pairing } from "../../src/pairing/pairing";
import type { Peer } from "../../src/pairing/peer";
import { qrModules, readQr } from "../../src/pairing/qr";
import type { Link } from "../../src/two-player/link";
import { cleanName } from "../../src/two-player/room";
import { player } from "../helpers";
import { World } from "../two-player/world";

const fingerprint = Array.from({ length: 32 }, (_, i) => (i * 7).toString(16).padStart(2, "0").toUpperCase()).join(":");
const sdpWith = (addresses: readonly string[], user = "ab+/") =>
  [
    "v=0", `a=ice-ufrag:${user}`, "a=ice-pwd:abcdefghijklmnopqrstuv+/", `a=fingerprint:sha-256 ${fingerprint}`,
    ...addresses.map((address, i) => `a=candidate:${i} 1 udp 2113937151 ${address} ${50_000 + i} typ host generation 0`),
    "a=candidate:9 1 tcp 1518280447 192.168.1.5 9 typ host tcptype active", "",
  ].join("\r\n");
const id = new Uint8Array([1, 2, 3, 4]);
const addressesIn = (text: string) => unpack(text)!.candidates.map(({ address }) => address);

describe("packed codes", () => {
  test("addresses, ports, credentials and fingerprint survive", () => {
    const input = ["192.0.2.5", "0f1e2d3c-4b5a-4678-9abc-def012345678.local", "fd00::1:2", "2001:db8:0:0:1:0:0:1"];
    const code = unpack(pack("offer", sdpWith(input), id))!;
    expect(code.kind).toBe("offer");
    expect(code.pairId).toEqual(id);
    expect(candidatesOf(code.sdp).map(({ address, port }) => [address, port])).toEqual([
      [input[0], 50_000], [input[1], 50_001],
      ["fd00:0000:0000:0000:0000:0000:0001:0002", 50_002], ["2001:0db8:0000:0000:0001:0000:0000:0001", 50_003],
    ]);
    expect(code.sdp).toContain("a=ice-ufrag:ab+/\r\n");
    expect(code.sdp).toContain(fingerprint);
    expect(unpack(pack("answer", sdpWith(input), id))!.sdp).toContain("a=setup:active");
  });

  test("only local network addresses are sent when there are any", () => {
    const sent = (input: string[]) => addressesIn(pack("answer", sdpWith(input), id));
    expect(sent(["192.0.0.4", "2001:db8::1", "192.168.0.7", "172.20.10.2", "10.1.2.3"])).toEqual(["192.168.0.7", "172.20.10.2", "10.1.2.3"]);
    expect(sent(["192.0.0.4", "172.32.0.1"])).toEqual(["192.0.0.4", "172.32.0.1"]);
  });

  test("damaged codes are refused or still safe", async () => {
    const real = pack("offer", sdpWith(["192.168.0.7"]), id);
    expect(unpack(real.slice(0, 60))).toBeNull();
    await fc.assert(
      fc.property(fc.nat(real.length - 1), fc.string({ maxLength: 6 }), (at, text) => {
        const code = unpack(real.slice(0, at) + text + real.slice(at + 1));
        for (const line of code?.sdp.split("\r\n") ?? []) expect(line).toMatch(/^([a-z]=[\w .:+/=-]*)?$/);
      }),
      { numRuns: 2_000 },
    );
  });
});

/** Draws modules the way a camera would see them: several pixels each. */
function picture(text: string, scale: number) {
  const modules = qrModules(text);
  const size = modules.length * scale;
  const data = new Uint8ClampedArray(size * size * 4).fill(255);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (modules[Math.floor(y / scale)]![Math.floor(x / scale)]) data.fill(0, (y * size + x) * 4, (y * size + x) * 4 + 3);
    }
  }
  return { data, width: size, height: size };
}

test("every drawn code is read back correctly", async () => {
  const octet = fc.nat(255);
  await fc.assert(
    fc.property(octet, octet, fc.stringMatching(/^[A-Za-z0-9+/]{4,8}$/), fc.uint8Array({ minLength: 4, maxLength: 4 }), (a, b, user, pairId) => {
      const text = pack("offer", sdpWith([`192.168.${a}.${b}`], user), pairId);
      expect(text.length).toBeLessThan(120);
      expect(readQr(picture(text, 4))).toBe(text);
    }),
    { numRuns: 40 },
  );
});

/** A phone with a stand-in camera and connection. */
class FakePhone {
  readonly pairing: Pairing;
  cameraOn = false;
  cameraError: Error | null = null;
  links: Link[] = [];
  closedPeers = 0;
  /** Connection data this phone accepted from the other one. */
  remote: string | null = null;
  private see: (text: string) => void = () => {};
  private opened: (link: Link) => void = () => {};
  private tries = 0;

  constructor(role: "host" | "guest", private readonly address: string | null = "192.168.0.5") {
    const camera = (): Camera => ({
      open: async () => {
        if (this.cameraError) throw this.cameraError;
        this.cameraOn = true;
      },
      scan: (onCode) => void (this.see = onCode),
      close: () => {
        this.cameraOn = false;
        this.see = () => {};
      },
    });
    const peer = (): Peer => ({
      createOffer: async () => sdpWith(this.address ? [this.address] : []),
      createAnswer: async (offer) => {
        this.remote = offer;
        return sdpWith(this.address ? [this.address] : []);
      },
      acceptAnswer: async (answer) => void (this.remote = answer),
      onOpen: (handler) => void (this.opened = handler),
      close: () => void this.closedPeers++,
    });
    this.pairing = new Pairing(role, { camera, peer, randomBytes: (n) => new Uint8Array(n).fill(++this.tries) }, () => {}, (link) => this.links.push(link));
  }

  async scan(text: string): Promise<void> {
    this.see(text);
    await vi.advanceTimersByTimeAsync(0);
  }

  async start(): Promise<this> {
    await this.pairing.start();
    return this;
  }

  open(): void {
    this.opened({ send: () => {}, onMessage: () => {}, onClose: () => {}, close: () => {} });
  }
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

async function bothScanned() {
  const host = await new FakePhone("host").start();
  const guest = await new FakePhone("guest", "192.168.0.6").start();
  await guest.scan(host.pairing.code!);
  await host.scan(guest.pairing.code!);
  return { host, guest };
}

describe("Pairing with two scans", () => {
  test("Both scans done", async () => {
    const { host, guest } = await bothScanned();
    expect(candidatesOf(host.remote!)[0]!.address).toBe("192.168.0.6");
    expect(candidatesOf(guest.remote!)[0]!.address).toBe("192.168.0.5");
    host.open();
    guest.open();
    expect([host.links.length, guest.links.length]).toEqual([1, 1]);
    const world = new World().connect().run(200);
    expect(viewLobby(world.host).players).toEqual(["Ann (you)", "Ben"]);
    expect(viewLobby(world.guest).players).toEqual(["Ann", "Ben (you)"]);
  });
});

describe("Hosting or joining", () => {
  test("Cancel while pairing", async () => {
    const host = await new FakePhone("host").start();
    const old = host.pairing.code!;
    host.pairing.cancel();
    expect([host.cameraOn, host.closedPeers]).toEqual([false, 1]);
    const guest = await new FakePhone("guest").start();
    await guest.scan(old);
    await host.scan(guest.pairing.code!);
    expect(host.remote).toBeNull();
  });
});

describe("Player names", () => {
  test("Name is remembered", () => {
    const saved = new Map<string, string>();
    const storage = () => ({ getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) }) as Storage;
    expect(loadText(storage, NAME)).toBe("");
    saveText(storage, NAME, "Gabe");
    expect(loadText(storage, NAME)).toBe("Gabe");
  });

  test("Name is blank", () => {
    const world = new World();
    world.guest = world.newGuest("   ");
    world.connect().run(200);
    expect(world.host.otherName).toBe("Player");
  });

  test("names are at most 12 characters", () => {
    expect(cleanName("  Maximiliana the Great ")).toBe("Maximiliana");
    expect([...cleanName("🏰".repeat(20))]).toHaveLength(12);
  });
});

describe("Making the second scan clear", () => {
  test("Guest has scanned", async () => {
    const host = await new FakePhone("host").start();
    expect(viewPairing(host.pairing).showCamera).toBe(true);
    expect(host.pairing.code).not.toBeNull();
    const guest = await new FakePhone("guest").start();
    expect(viewPairing(guest.pairing).title).toBe("Scan the host's code");
    await guest.scan(host.pairing.code!);
    expect(unpack(guest.pairing.code!)!.kind).toBe("answer");
    expect(viewPairing(guest.pairing)).toMatchObject({
      progress: "Scan 2 of 2", title: "Not connected yet", text: "Hold this code in front of the host's camera.",
    });
  });
});

describe("Wrong codes", () => {
  test("Unrelated code", async () => {
    const host = await new FakePhone("host").start();
    const guest = await new FakePhone("guest").start();
    await guest.scan("https://example.com");
    expect([guest.pairing.step, guest.pairing.hint]).toEqual(["scanOffer", "That's not a Bastion code"]);
    await guest.scan(host.pairing.code!);
    expect([guest.pairing.step, guest.pairing.hint]).toEqual(["showAnswer", null]);
  });

  test("Answer for an older code", async () => {
    const host = await new FakePhone("host").start();
    const guest = await new FakePhone("guest").start();
    await guest.scan(host.pairing.code!);
    await host.start();
    await host.scan(guest.pairing.code!);
    expect(host.pairing.step).toBe("showOffer");
    expect(host.pairing.hint).toContain("from an earlier try");
    await guest.start();
    await guest.scan(host.pairing.code!);
    await host.scan(guest.pairing.code!);
    expect(host.pairing.step).toBe("connecting");
  });

  test("two hosts are told what to do", async () => {
    const [one, two] = [await new FakePhone("host").start(), await new FakePhone("host").start()];
    await one.scan(two.pairing.code!);
    expect(one.pairing.hint).toBe("The other phone must tap Join, not Host");
  });
});

describe("Phones that cannot connect", () => {
  test("Network blocks the phones", async () => {
    const { host, guest } = await bothScanned();
    await vi.advanceTimersByTimeAsync(14_900);
    expect(host.pairing.step).toBe("connecting");
    await vi.advanceTimersByTimeAsync(200);
    const view = viewPairing(host.pairing);
    expect(view.text).toContain("same Wi-Fi");
    expect(view.retry).toBe("Try again");
    expect(guest.pairing.step).toBe("showAnswer");
    expect(viewPairing(guest.pairing).retry).toBe("Start over");
  });

  test("Host is slow to scan", async () => {
    const host = await new FakePhone("host").start();
    const guest = await new FakePhone("guest").start();
    await guest.scan(host.pairing.code!);
    await vi.advanceTimersByTimeAsync(40_000);
    await host.scan(guest.pairing.code!);
    expect(host.remote).not.toBeNull();
    guest.open();
    host.open();
    expect([host.pairing.step, guest.pairing.step]).toEqual(["connected", "connected"]);
  });

  test("a phone without a network address says so", async () => {
    expect((await new FakePhone("host", null).start()).pairing.step).toBe("noAddress");
  });
});

describe("Camera access", () => {
  test("Camera is refused", async () => {
    const phone = new FakePhone("guest");
    phone.cameraError = Object.assign(new Error("No"), { name: "NotAllowedError" });
    await phone.start();
    expect(viewPairing(phone.pairing)).toMatchObject({ title: "Pairing needs the camera", retry: "Try again" });
    phone.cameraError = null;
    await phone.start();
    expect(phone.pairing.step).toBe("scanOffer");
  });

  test("Page is not secure", () => {
    expect(pairingProblem({ isSecureContext: false })).toContain("secure address");
    expect(pairingProblem({ isSecureContext: true })).toBeNull();
  });

  test("Connected", async () => {
    const { host, guest } = await bothScanned();
    expect([host.cameraOn, guest.cameraOn]).toEqual([true, true]);
    host.open();
    guest.open();
    expect([host.cameraOn, guest.cameraOn]).toEqual([false, false]);
  });
});

describe("Same version", () => {
  test("One phone has an older version", () => {
    const world = new World({ guestVersion: "v0" });
    const problems: unknown[] = [];
    world.host.onChange(() => problems.push(world.host.problem));
    world.connect().run(200);
    expect(problems).toContain("version");
    expect(world.guest.problem).toBe("version");
    expect(describeProblem("version", "Ann")).toContain("Reload the page on both");
    world.host.start();
    expect([world.host.match, world.guest.match]).toEqual([null, null]);
  });
});

describe("Lobby", () => {
  test("Host starts", () => {
    const world = new World({ config: { rebuildMs: 40_000 } }).connect().run(200);
    expect(viewNext(world.host, "lobby").canStart).toBe(true);
    expect(viewNext(world.guest, "lobby")).toMatchObject({ canStart: false, text: "Waiting for Ann to start." });
    expect(viewLobby(world.guest).options).toContain("Rebuild 40 s");
    world.host.start();
    world.run(100);
    for (const { state } of [world.h, world.g]) {
      expect(state.phase).toBe("claim");
      expect(state.config.rebuildMs).toBe(40_000);
      expect(player(state, "guest").active).toBe(true);
    }
  });

  test("Guest leaves the lobby", () => {
    const world = new World().connect().run(200);
    world.guest.leave();
    world.run(100);
    expect(viewNext(world.host, "lobby")).toEqual({ text: "Ben is no longer connected.", canStart: false, pair: "Pair again" });
    world.guest = world.newGuest("Cat");
    world.connect().run(200);
    expect(world.host.otherName).toBe("Cat");
    expect(viewNext(world.host, "lobby").canStart).toBe(true);
  });
});
