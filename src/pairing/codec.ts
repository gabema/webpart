// Packs a WebRTC offer or answer into about 100 characters, and rebuilds it.
// Everything left out is a constant that both phones already know.

export type CodeKind = "offer" | "answer";

export interface Candidate {
  readonly protocol: string;
  readonly address: string;
  readonly port: number;
  readonly type: string;
}

export interface Code {
  readonly kind: CodeKind;
  /** Ties an answer to the offer it belongs to. */
  readonly pairId: Uint8Array;
  readonly candidates: readonly Pick<Candidate, "address" | "port">[];
  readonly sdp: string;
}

export const PAIR_ID_BYTES = 4;
const kindBytes: Record<CodeKind, number> = { offer: 0xb1, answer: 0xb2 };
const MDNS = 1;
const NAME = 2;
const V4 = 4;
const V6 = 6;
const hiddenName = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.local$/i;
const localNetwork = /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\.[\d.]+$/;
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

function field(sdp: string, name: string): string {
  const match = sdp.match(new RegExp(`^a=${name}:(.+)$`, "m"));
  if (!match) throw new Error(`The connection data has no ${name}`);
  return match[1]!.trim();
}

const hexBytes = (hex: string): number[] => (hex.match(/../g) ?? []).map((pair) => parseInt(pair, 16));
const toHex = (bytes: Uint8Array): string => [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");

export function candidatesOf(sdp: string): Candidate[] {
  return sdp
    .split(/\r?\n/)
    .filter((line) => line.startsWith("a=candidate:"))
    .map((line) => {
      const parts = line.slice("a=candidate:".length).trim().split(/\s+/);
      return { protocol: parts[2]!.toLowerCase(), address: parts[4]!, port: Number(parts[5]), type: parts[7]! };
    });
}

/**
 * Nearby phones only need the local network address. Each further address makes
 * the code denser and harder to scan, so others go in only when there is none.
 */
function worthSending(candidates: readonly Candidate[]): readonly Candidate[] {
  const usable = candidates.filter(({ protocol, type }) => protocol === "udp" && type === "host");
  const local = usable.filter(({ address }) => localNetwork.test(address));
  return local.length > 0 ? local : usable;
}

function v6Bytes(address: string): number[] {
  const [head = "", tail] = address.split("%")[0]!.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const gap = tail === undefined ? 0 : Math.max(8 - left.length - right.length, 0);
  const groups = [...left, ...new Array<string>(gap).fill("0"), ...right];
  if (groups.length !== 8) throw new Error("Unexpected IPv6 address");
  return groups.flatMap((group) => {
    const value = parseInt(group, 16);
    return [value >> 8, value & 255];
  });
}

function packAddress(address: string): number[] {
  const hidden = address.match(hiddenName);
  if (hidden) return [MDNS, ...hexBytes(hidden[1]!.replaceAll("-", ""))];
  if (/^\d+\.\d+\.\d+\.\d+$/.test(address)) return [V4, ...address.split(".").map(Number)];
  if (/^[0-9a-f:]+(%.*)?$/i.test(address)) return [V6, ...v6Bytes(address)];
  const name = encoder.encode(address);
  return [NAME, name.length, ...name];
}

export function pack(kind: CodeKind, sdp: string, pairId: Uint8Array): string {
  const fingerprint = field(sdp, "fingerprint");
  if (!/^sha-256 /i.test(fingerprint)) throw new Error("Unexpected kind of fingerprint");
  const user = encoder.encode(field(sdp, "ice-ufrag"));
  const password = encoder.encode(field(sdp, "ice-pwd"));
  const bytes = [
    kindBytes[kind], ...pairId,
    user.length, ...user,
    password.length, ...password,
    ...hexBytes(fingerprint.slice("sha-256 ".length).replaceAll(":", "")),
  ];
  for (const { address, port } of worthSending(candidatesOf(sdp))) bytes.push(...packAddress(address), port >> 8, port & 255);
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** Reads a code, or returns null if it is not a Bastion pairing code. */
export function unpack(text: string): Code | null {
  try {
    return unpackOrThrow(text);
  } catch {
    return null;
  }
}

function unpackOrThrow(text: string): Code {
  const raw = atob(text.trim().replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = Uint8Array.from(raw, (character) => character.charCodeAt(0));
  let at = 0;
  const take = (count: number): Uint8Array => {
    if (at + count > bytes.length) throw new Error("Cut short");
    return bytes.slice(at, (at += count));
  };
  const byte = (): number => take(1)[0]!;

  const first = byte();
  const kind = (["offer", "answer"] as const).find((candidate) => kindBytes[candidate] === first);
  if (!kind) throw new Error("Another kind of code");
  const pairId = take(PAIR_ID_BYTES);
  const user = decoder.decode(take(byte()));
  const password = decoder.decode(take(byte()));
  // These go into lines of connection data, so nothing else may slip in.
  if (!/^[A-Za-z0-9+/]+$/.test(user) || !/^[A-Za-z0-9+/]+$/.test(password)) throw new Error("Bad credentials");
  const fingerprint = toHex(take(32)).toUpperCase().match(/../g)!.join(":");

  const candidates: { address: string; port: number }[] = [];
  while (at < bytes.length) {
    const address = takeAddress(byte(), take, byte);
    if (!/^[A-Za-z0-9.:-]+$/.test(address)) throw new Error("Bad address");
    candidates.push({ address, port: (byte() << 8) | byte() });
  }
  const sdp = [
    "v=0", "o=- 1 2 IN IP4 127.0.0.1", "s=-", "t=0 0", "a=group:BUNDLE 0",
    "m=application 9 UDP/DTLS/SCTP webrtc-datachannel", "c=IN IP4 0.0.0.0",
    ...candidates.map(
      ({ address, port }, index) =>
        `a=candidate:${index + 1} 1 udp ${(126 << 24) + ((65535 - index) << 8) + 255} ${address} ${port} typ host`,
    ),
    "a=end-of-candidates",
    `a=ice-ufrag:${user}`, `a=ice-pwd:${password}`, `a=fingerprint:sha-256 ${fingerprint}`,
    `a=setup:${kind === "offer" ? "actpass" : "active"}`,
    "a=mid:0", "a=sctp-port:5000", "a=max-message-size:262144", "",
  ].join("\r\n");
  return { kind, pairId, candidates, sdp };
}

function takeAddress(tag: number, take: (count: number) => Uint8Array, byte: () => number): string {
  switch (tag) {
    case V4:
      return take(4).join(".");
    case V6:
      return toHex(take(16)).match(/.{4}/g)!.join(":");
    case MDNS:
      return toHex(take(16)).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5.local");
    case NAME:
      return decoder.decode(take(byte()));
    default:
      throw new Error("Unknown kind of address");
  }
}
