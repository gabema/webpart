// Packs a data-channel-only SDP into about 100-150 bytes, and rebuilds it.
// Everything left out is a constant that both sides already know.
const enc = new TextEncoder();
const dec = new TextDecoder();
const V4 = 4, V6 = 6, MDNS = 1, NAME = 2;
const UUID_LOCAL = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.local$/i;

const field = (sdp, name) => {
  const m = sdp.match(new RegExp(`^a=${name}:(.+)$`, 'm'));
  if (!m) throw new Error(`SDP has no ${name}`);
  return m[1].trim();
};
const hexBytes = (hex) => hex.match(/../g).map((h) => parseInt(h, 16));
const toHex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

export function parseCandidate(line) {
  const p = line.replace(/^a=/, '').replace(/^candidate:/, '').trim().split(/\s+/);
  return { protocol: p[2].toLowerCase(), address: p[4], port: Number(p[5]), type: p[7] };
}

export const candidatesOf = (sdp) =>
  sdp.split(/\r?\n/).filter((l) => l.startsWith('a=candidate:')).map(parseCandidate);

// For screens and reports: the kind of address, without identifying the device.
export function describeAddress(address) {
  if (/\.local$/i.test(address)) return '.local name (hidden)';
  if (address.includes(':')) {
    if (/^fe[89ab]/i.test(address)) return 'IPv6 link-local';
    if (/^f[cd]/i.test(address)) return 'IPv6 private';
    return 'IPv6 global';
  }
  const [a, b, c] = address.split('.').map(Number);
  if (a === undefined || Number.isNaN(a)) return 'unknown';
  const isPrivate = a === 10 || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168);
  if (isPrivate) return `${a}.${b}.${c}.x`;
  if (a === 100 && b >= 64 && b < 128) return 'IPv4 carrier (100.64/10)';
  if (a === 192 && b === 0 && c === 0) return 'IPv4 carrier (192.0.0.x)';
  if (a === 169 && b === 254) return 'IPv4 link-local';
  if (a === 127) return 'loopback';
  return 'IPv4 public';
}

function v6Bytes(address) {
  let text = address.split('%')[0];
  const v4 = text.match(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (v4) {
    const [a, b, c, d] = v4.slice(1).map(Number);
    text = text.slice(0, v4.index) + ((a << 8) | b).toString(16) + ':' + ((c << 8) | d).toString(16);
  }
  const [head, tail] = text.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const gap = tail === undefined ? 0 : 8 - left.length - right.length;
  const groups = [...left, ...Array(gap).fill('0'), ...right];
  if (groups.length !== 8) throw new Error('bad IPv6 address');
  return groups.flatMap((g) => { const n = parseInt(g, 16); return [n >> 8, n & 255]; });
}

function packAddress(address) {
  const uuid = address.match(UUID_LOCAL);
  if (uuid) return [MDNS, ...hexBytes(uuid[1].replaceAll('-', ''))];
  if (/^\d+\.\d+\.\d+\.\d+$/.test(address)) return [V4, ...address.split('.').map(Number)];
  if (address.includes(':')) return [V6, ...v6Bytes(address)];
  const name = enc.encode(address);
  return [NAME, name.length, ...name];
}

// Each extra address makes the QR code denser and harder to scan. Nearby phones only need
// the local network address, so send the others only when there is no such address.
export function worthSending(candidates) {
  const usable = candidates.filter((c) => c.protocol === 'udp' && c.type === 'host');
  const local = usable.filter((c) => /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(c.address) && !c.address.includes(':'));
  return local.length ? local : usable;
}

export function pack(kind, sdp, pairId) {
  const fingerprint = field(sdp, 'fingerprint');
  if (!/^sha-256 /i.test(fingerprint)) throw new Error('fingerprint is not sha-256');
  const ufrag = enc.encode(field(sdp, 'ice-ufrag'));
  const pwd = enc.encode(field(sdp, 'ice-pwd'));
  const candidates = worthSending(candidatesOf(sdp));
  const bytes = [
    kind === 'offer' ? 0xb1 : 0xb2, ...pairId,
    ufrag.length, ...ufrag, pwd.length, ...pwd,
    ...hexBytes(fingerprint.slice(8).replaceAll(':', '')),
  ];
  for (const c of candidates) bytes.push(...packAddress(c.address), c.port >> 8, c.port & 255);
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function unpack(text) {
  let raw;
  try { raw = atob(text.trim().replaceAll('-', '+').replaceAll('_', '/')); } catch { throw new Error('not a pairing code'); }
  const bytes = Uint8Array.from(raw, (ch) => ch.charCodeAt(0));
  let at = 0;
  const take = (n) => {
    if (at + n > bytes.length) throw new Error('pairing code is cut short');
    return bytes.slice(at, (at += n));
  };
  const magic = take(1)[0];
  if (magic !== 0xb1 && magic !== 0xb2) throw new Error('not a pairing code');
  const type = magic === 0xb1 ? 'offer' : 'answer';
  const pairId = take(4);
  const ufrag = dec.decode(take(take(1)[0]));
  const pwd = dec.decode(take(take(1)[0]));
  // These go into SDP lines, so allow only the characters ICE allows.
  if (!/^[A-Za-z0-9+/]+$/.test(ufrag) || !/^[A-Za-z0-9+/]+$/.test(pwd)) throw new Error('bad ICE credentials');
  const fingerprint = toHex(take(32)).toUpperCase().match(/../g).join(':');
  const candidates = [];
  while (at < bytes.length) {
    const tag = take(1)[0];
    let address;
    if (tag === V4) address = [...take(4)].join('.');
    else if (tag === V6) address = toHex(take(16)).match(/.{4}/g).join(':');
    else if (tag === MDNS) address = toHex(take(16)).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5.local');
    else if (tag === NAME) address = dec.decode(take(take(1)[0]));
    else throw new Error('unknown address kind');
    if (!/^[A-Za-z0-9.:-]+$/.test(address)) throw new Error('bad address');
    const [hi, lo] = take(2);
    candidates.push({ address, port: (hi << 8) | lo });
  }
  const sdp = [
    'v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0',
    ...candidates.map((c, i) =>
      `a=candidate:${i + 1} 1 udp ${(126 << 24) + ((65535 - i) << 8) + 255} ${c.address} ${c.port} typ host`),
    'a=end-of-candidates',
    `a=ice-ufrag:${ufrag}`, `a=ice-pwd:${pwd}`, `a=fingerprint:sha-256 ${fingerprint}`,
    `a=setup:${type === 'offer' ? 'actpass' : 'active'}`,
    'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', '',
  ].join('\r\n');
  return { type, pairId, candidates, sdp };
}
