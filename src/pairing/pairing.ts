import type { Link } from "../two-player/link";
import type { Camera } from "./camera";
import { type CodeKind, pack, PAIR_ID_BYTES, unpack } from "./codec";
import type { Peer } from "./peer";

const CONNECT_MS = 15_000;

export type PairingStep =
  | "starting"
  /** Host: the guest scans this phone's code, then this phone scans theirs. */
  | "showOffer"
  /** Guest: this phone scans the host's code. */
  | "scanOffer"
  /** Guest: the host scans this phone's code. */
  | "showAnswer"
  | "connecting"
  | "cannotConnect"
  | "cameraRefused"
  | "noCamera"
  | "noAddress"
  | "connected";

export interface PairingParts {
  camera(): Camera;
  peer(): Peer;
  randomBytes(count: number): Uint8Array;
}

/** Connects two phones by letting each scan the other's code. */
export class Pairing {
  step: PairingStep = "starting";
  /** The code to show, if this phone shows one now. */
  code: string | null = null;
  /** Why the last code was ignored. */
  hint: string | null = null;
  private camera: Camera | null = null;
  private peer: Peer | null = null;
  private pairId = new Uint8Array(PAIR_ID_BYTES);
  private accepted = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Goes up with every try, so that leftovers of an earlier one are ignored. */
  private attempt = 0;

  constructor(
    readonly role: "host" | "guest",
    private readonly parts: PairingParts,
    private readonly onChange: () => void,
    private readonly onLink: (link: Link) => void,
  ) {}

  /** Starts, or starts over with a new code. */
  async start(): Promise<void> {
    this.cancel();
    const { attempt } = this;
    this.accepted = false;
    this.hint = this.code = null;
    this.go("starting");

    // The camera comes first, because browsers may hide the phone's address without it.
    const camera = (this.camera = this.parts.camera());
    try {
      await camera.open();
    } catch (error) {
      if (attempt !== this.attempt) return;
      const refused = error instanceof Error && error.name === "NotAllowedError";
      return this.go(refused ? "cameraRefused" : "noCamera");
    }
    if (attempt !== this.attempt) return;

    const peer = (this.peer = this.parts.peer());
    peer.onOpen((link) => {
      if (attempt !== this.attempt) return link.close();
      this.stop();
      this.peer = null;
      this.go("connected");
      this.onLink(link);
    });
    if (this.role === "host") {
      this.pairId = new Uint8Array(this.parts.randomBytes(PAIR_ID_BYTES));
      const offer = await peer.createOffer().catch(() => null);
      if (attempt !== this.attempt) return;
      if (offer === null) return this.go("noAddress");
      if (!this.show("offer", offer)) return;
      this.go("showOffer");
    } else {
      this.go("scanOffer");
    }
    camera.scan((text) => void this.scanned(text, attempt));
  }

  /** Stops everything. A code shown before can no longer be used. */
  cancel(): void {
    this.attempt++;
    this.stop();
    this.peer?.close();
    this.peer = null;
  }

  private stop(): void {
    clearTimeout(this.timer);
    this.camera?.close();
    this.camera = null;
  }

  private async scanned(text: string, attempt: number): Promise<void> {
    if (attempt !== this.attempt || this.accepted || !this.peer) return;
    const code = unpack(text);
    const wanted: CodeKind = this.role === "host" ? "answer" : "offer";
    if (!code) return this.ignore("That's not a Bastion code");
    if (code.kind !== wanted) {
      return this.ignore(this.role === "host" ? "The other phone must tap Join, not Host" : "The other phone must tap Host, not Join");
    }
    if (wanted === "answer" && code.pairId.some((byte, index) => byte !== this.pairId[index])) {
      return this.ignore("That code is from an earlier try. The other phone must scan this one first");
    }

    this.accepted = true;
    this.hint = null;
    try {
      if (wanted === "offer") {
        this.pairId = new Uint8Array(code.pairId);
        const answer = await this.peer.createAnswer(code.sdp);
        // The camera stays on until connected, because some browsers hide addresses without it.
        if (attempt === this.attempt && this.step !== "connected" && this.show("answer", answer)) this.go("showAnswer");
      } else {
        this.go("connecting");
        this.timer = setTimeout(() => this.go("cannotConnect"), CONNECT_MS);
        await this.peer.acceptAnswer(code.sdp);
      }
    } catch {
      if (attempt === this.attempt) this.go("cannotConnect");
    }
  }

  private show(kind: CodeKind, sdp: string): boolean {
    const text = pack(kind, sdp, this.pairId);
    if (unpack(text)!.candidates.length === 0) {
      this.go("noAddress");
      return false;
    }
    this.code = text;
    return true;
  }

  private ignore(hint: string): void {
    if (this.hint === hint) return;
    this.hint = hint;
    this.onChange();
  }

  private go(step: PairingStep): void {
    this.step = step;
    this.onChange();
  }
}
