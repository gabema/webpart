// Run with: node --test spikes/pairing/test/codec.check.mjs
// Not named .test, so the project's own test run skips it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pack, unpack, candidatesOf, describeAddress } from '../public/codec.js';

const fp = Array.from({ length: 32 }, (_, i) => (i * 7).toString(16).padStart(2, '0').toUpperCase()).join(':');
const sdp = (addresses) => [
  'v=0', 'a=ice-ufrag:ab+/', 'a=ice-pwd:abcdefghijklmnopqrstuv+/', `a=fingerprint:sha-256 ${fp}`,
  ...addresses.map((a, i) => `a=candidate:${i} 1 udp 2113937151 ${a} ${50000 + i} typ host generation 0`),
  'a=candidate:9 1 tcp 1518280447 192.168.1.5 9 typ host tcptype active', '',
].join('\r\n');

test('addresses, ports, credentials and fingerprint survive', () => {
  const input = ['192.0.2.5', '0f1e2d3c-4b5a-4678-9abc-def012345678.local', 'fd00::1:2', '2001:db8:0:0:1:0:0:1'];
  const out = unpack(pack('offer', sdp(input), [1, 2, 3, 4]));
  assert.equal(out.type, 'offer');
  assert.deepEqual([...out.pairId], [1, 2, 3, 4]);
  assert.deepEqual(candidatesOf(out.sdp).map((c) => c.address),
    [input[0], input[1], 'fd00:0000:0000:0000:0000:0000:0001:0002', '2001:0db8:0000:0000:0001:0000:0000:0001']);
  assert.deepEqual(candidatesOf(out.sdp).map((c) => c.port), [50000, 50001, 50002, 50003]);
  assert.match(out.sdp, /a=ice-ufrag:ab\+\/\r\n/);
  assert.ok(out.sdp.includes(fp));
});
test('only local network addresses are sent when there are any', () => {
  const sent = (input) => unpack(pack('answer', sdp(input), [1, 2, 3, 4])).candidates.map((c) => c.address);
  assert.deepEqual(sent(['192.0.0.4', '2001:db8::1', '192.168.0.7', '172.20.10.2', '10.1.2.3']), ['192.168.0.7', '172.20.10.2', '10.1.2.3']);
  assert.deepEqual(sent(['192.0.0.4', '172.32.0.1']), ['192.0.0.4', '172.32.0.1']);
});
test('answers are marked active', () => assert.match(unpack(pack('answer', sdp(['10.0.0.1']), [0, 0, 0, 0])).sdp, /a=setup:active/));
test('other QR codes and cut codes are refused', () => {
  assert.throws(() => unpack('https://example.com'));
  assert.throws(() => unpack(pack('offer', sdp(['10.0.0.1']), [1, 2, 3, 4]).slice(0, 60)), /cut short/);
});
test('reports hide the device address', () => {
  assert.equal(describeAddress('172.20.10.3'), '172.20.10.x');
  assert.equal(describeAddress('2001:db8::1'), 'IPv6 global');
});

test('the page and its service worker name the same version', async () => {
  const { readFile } = await import('node:fs/promises');
  const read = (name) => readFile(new URL(`../public/${name}`, import.meta.url), 'utf8');
  const page = /const PAGE = '([^']+)'/.exec(await read('app.js'))?.[1];
  assert.ok(page);
  assert.equal(/const VERSION = '([^']+)'/.exec(await read('sw.js'))?.[1], page);
});
