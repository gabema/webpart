import qrcode from './vendor/qrcode.js';
import { pack, unpack, candidatesOf, describeAddress, parseCandidate } from './codec.js';

const $ = (id) => document.getElementById(id);
const PAGE = 'pairing-8'; // Keep equal to VERSION in sw.js.
const PING_MS = 250;
const PAUSE_MS = 3000; // ADR 0007: a match pauses after 3 s without a heartbeat.
const STORE = 'bastion-pairing-runs';

let session = null;
let stream = null;
let scanning = false;
let wakeLock = null;

// ---------- saved runs ----------
const loadRuns = () => { try { return JSON.parse(localStorage.getItem(STORE)) ?? []; } catch { return []; } };
function save() {
  if (session) {
    const runs = loadRuns().filter((r) => r.id !== session.run.id);
    localStorage.setItem(STORE, JSON.stringify([...runs, session.run]));
  }
  const runs = loadRuns();
  const connected = runs.filter((r) => r.times.connected != null);
  const networks = [...new Set(connected.map((r) => r.network))].join(', ');
  $('saved').textContent = `${runs.length} in this browser, ${connected.length} connected${networks ? ` (${networks})` : ''}.`;
}

// ---------- screen ----------
const secs = (ms) => (ms == null ? '–' : `${(ms / 1000).toFixed(1)} s`);
function status(text, tone = '') { $('status').textContent = text; $('status').className = tone; }

function log(text) {
  const now = new Date();
  const since = session ? `+${((now - session.start) / 1000).toFixed(1)}s` : '';
  const line = `${now.toLocaleTimeString([], { hour12: false })}.${String(now.getMilliseconds()).padStart(3, '0')} ${since} ${text}`;
  $('log').textContent += line + '\n';
  $('log').scrollTop = $('log').scrollHeight;
  if (session) { session.run.log.push(line); save(); }
}

function render() {
  const r = session?.run;
  const rows = !r ? [] : [
    ['Role', r.role],
    ['My QR payload', r.qr ? `${r.qr.chars} characters (QR version ${r.qr.version}, ${r.qr.modules}×${r.qr.modules}). Full SDP: ${r.qr.sdpChars}` : '–'],
    ['My ICE candidates', r.localCandidates.join(', ') || 'none yet'],
    ['Their ICE candidates', r.remoteCandidates.join(', ') || 'none yet'],
    ['Route in use', r.route ?? '–'],
    ['Tap to my code shown', secs(r.times.codeShown)],
    [r.role === 'host' ? 'First QR shown to answer scanned' : 'Tap to offer scanned', secs(r.role === 'host' ? diff(r, 'codeShown', 'scanned') : r.times.scanned)],
    ['Last scan to connected', secs(diff(r, r.role === 'host' ? 'scanned' : 'codeShown', 'connected'))],
    [r.role === 'host' ? 'First QR to connected' : 'Offer scanned to connected', secs(diff(r, r.role === 'host' ? 'codeShown' : 'scanned', 'connected'))],
    ['Tap to connected', secs(r.times.connected)],
    ['Round trip', r.rtt ? `median ${r.rtt.median} ms, 95% under ${r.rtt.p95} ms, worst ${r.rtt.max} ms (${r.rtt.count} pings)` : '–'],
    ['Longest silence', secs(r.longestSilence)],
    ['Connection / ICE / channel', r.state],
  ];
  $('facts').replaceChildren(...rows.map(([k, v]) => {
    const tr = document.createElement('tr');
    for (const text of [k, v]) tr.appendChild(document.createElement('td')).textContent = text;
    return tr;
  }));
}
const diff = (r, a, b) => (r.times[a] == null || r.times[b] == null ? null : r.times[b] - r.times[a]);

// ---------- QR ----------
function drawQr(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount(), scale = 8, quiet = 4;
  const canvas = $('qr');
  canvas.width = canvas.height = (n + quiet * 2) * scale;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#000';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (qr.isDark(y, x)) ctx.fillRect((x + quiet) * scale, (y + quiet) * scale, scale, scale);
  }
  canvas.hidden = false;
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const readable = jsQR(image.data, image.width, image.height)?.data === text;
  log(`QR drawn; reading it back ${readable ? 'works' : 'FAILED'}`);
  return { modules: n, version: (n - 17) / 4 };
}

async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera access: this page needs HTTPS');
  const mine = session;
  const opened = await navigator.mediaDevices.getUserMedia({
    audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
  });
  if (session !== mine) { opened.getTracks().forEach((t) => t.stop()); return false; }
  stream = opened;
  const video = $('video');
  video.srcObject = stream;
  video.hidden = false;
  await video.play().catch(() => {});
  const { width, height } = stream.getVideoTracks()[0].getSettings();
  log(`camera open ${width}×${height}`);
  return true;
}

function closeCamera() {
  scanning = false;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  $('video').hidden = true;
  $('video').srcObject = null;
}

function scan(onCode) {
  scanning = true;
  const video = $('video');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let lastError = '';
  const seen = session.scan = { pictures: 0, codes: 0 };
  const tick = async () => {
    if (!scanning) return;
    if (video.readyState >= 2 && video.videoWidth) {
      const shrink = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.round(video.videoWidth * shrink);
      canvas.height = Math.round(video.videoHeight * shrink);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const found = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' });
      seen.pictures++;
      if (found?.data) {
        seen.codes++;
        try { await onCode(found.data); scanning = false; return; }
        catch (error) { if (error.message !== lastError) { lastError = error.message; log(`ignored a QR code: ${error.message}`); status(`Wrong QR code: ${error.message}. Scan the one on the other phone's test page.`, 'bad'); } }
      }
    }
    setTimeout(tick, 60);
  };
  tick();
}

// ---------- connection ----------
function newSession(role) {
  const run = {
    id: `${Date.now()}`, page: PAGE, when: new Date().toISOString(), role,
    device: $('device').value, network: $('network').value, purpose: $('purpose').value,
    cameraFirst: $('cameraFirst').checked, browser: navigator.userAgent,
    startedOnline: navigator.onLine, siteReachable: null, servedFromCache: !!navigator.serviceWorker?.controller,
    localCandidates: [], remoteCandidates: [], times: {}, longestSilence: 0, state: '–', log: [],
  };
  const pc = new RTCPeerConnection({ iceServers: [] });
  const channel = pc.createDataChannel('game', { negotiated: true, id: 0 });
  session = { run, pc, channel, start: Date.now(), rtts: [], lastHeard: 0, paused: false, pairId: null, timer: 0 };
  const mine = session;

  const changed = (what) => () => {
    if (session !== mine) return;
    run.state = `${pc.connectionState} / ${pc.iceConnectionState} / ${channel.readyState}`;
    log(`${what}: ${run.state}`);
    if (pc.connectionState === 'failed' && !run.times.connected) {
      // A guest gives up after about 15 s, but still connects when the host's late scan goes through.
      if (role === 'guest') status("2. Not connected yet. Keep this screen in front of the host's camera. It can still connect.");
      else status('Both codes swapped, but the phones cannot reach each other. Copy the results, then start over.', 'bad');
    }
    render();
  };
  pc.onconnectionstatechange = changed('connection');
  pc.oniceconnectionstatechange = changed('ice');
  channel.onclose = () => {
    if (session !== mine) return;
    clearInterval(mine.timer);
    changed('channel closed')();
    status('Connection closed. Start over to pair again.', 'bad');
  };
  pc.onicecandidate = ({ candidate }) => {
    if (session !== mine || !candidate?.candidate) return;
    const c = parseCandidate(candidate.candidate);
    run.localCandidates.push(`${c.type} ${c.protocol} ${describeAddress(c.address)}`);
    render();
  };
  pc.onicecandidateerror = (e) => session === mine && log(`ICE candidate error ${e.errorCode} ${e.errorText}`);
  channel.onopen = () => {
    if (session !== mine) return;
    run.times.connected = Date.now() - mine.start;
    mine.lastHeard = Date.now();
    changed('channel open')();
    status('Connected. Pings are flowing.', 'ok');
    closeCamera();
    $('qr').hidden = true;
    $('openCamera').hidden = true;
    mine.timer = setInterval(() => beat(mine), PING_MS);
    setTimeout(() => findRoute(mine), 1500);
  };
  channel.onmessage = ({ data }) => session === mine && heard(mine, data);
  // Without this, a saved log cannot tell a failed run from an abandoned one.
  mine.waitTimer = setInterval(() => {
    if (session !== mine || run.times.connected != null) { clearInterval(mine.waitTimer); return; }
    if (run.times.codeShown == null) return;
    const step = mine.accepted ? (role === 'host' ? 'both codes swapped' : 'waiting for the host to scan') : 'answer not scanned yet';
    const looked = mine.scan ? `camera pictures checked ${mine.scan.pictures}, with a QR code ${mine.scan.codes}` : 'not scanning';
    log(`not connected, ${step}: ${pc.connectionState} / ${pc.iceConnectionState} / ${channel.readyState}; ${looked}`);
  }, 5000);
  probe(run);
  return mine;
}

function beat(s) {
  if (s.channel.readyState === 'open') s.channel.send(JSON.stringify({ ping: Date.now() }));
  const quiet = Date.now() - s.lastHeard;
  if (quiet > PAUSE_MS && !s.paused) {
    s.paused = true;
    log('silent for 3 s: a match would pause now');
  }
  if (s.paused) status(`Silent for ${Math.round(quiet / 1000)} s`, 'bad');
}

function heard(s, data) {
  const now = Date.now();
  const quiet = now - s.lastHeard;
  s.lastHeard = now;
  s.run.longestSilence = Math.max(s.run.longestSilence, quiet);
  if (quiet > 1000) log(`heard again after ${secs(quiet)} of silence`);
  if (s.paused) { s.paused = false; status('Connected. Pings are flowing.', 'ok'); }
  const message = JSON.parse(data);
  if (message.ping) { s.channel.send(JSON.stringify({ pong: message.ping })); return; }
  s.rtts.push(now - message.pong);
  if (s.rtts.length % 4 === 0) {
    const sorted = [...s.rtts].sort((a, b) => a - b);
    const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))];
    s.run.rtt = { median: at(0.5), p95: at(0.95), max: at(1), count: sorted.length };
    render();
    if (s.rtts.length % 40 === 0) save();
  }
}

async function findRoute(s) {
  const stats = await s.pc.getStats();
  let pair;
  stats.forEach((r) => { if (r.type === 'transport' && r.selectedCandidatePairId) pair = stats.get(r.selectedCandidatePairId); });
  stats.forEach((r) => { if (!pair && r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') pair = r; });
  const name = (id) => {
    const c = stats.get(id);
    const address = c?.address ?? c?.ip;
    return c ? `${c.candidateType} ${address ? describeAddress(address) : 'address hidden'}` : '?';
  };
  s.run.route = pair ? `${name(pair.localCandidateId)} → ${name(pair.remoteCandidateId)}` : 'not reported';
  if (session === s) { log(`route: ${s.run.route}`); render(); }
}

// Skips the service worker, so it says whether the site itself can be reached.
async function probe(run) {
  try { run.siteReachable = (await fetch(`index.html?probe=${Date.now()}`, { cache: 'no-store', signal: AbortSignal.timeout(4000) })).ok; }
  catch { run.siteReachable = false; }
  if (session?.run === run) log(`website reachable: ${run.siteReachable}`);
}

const gathered = (pc) => new Promise((done) => {
  if (pc.iceGatheringState === 'complete') return done();
  const timer = setTimeout(() => { log('ICE gathering not finished after 3 s; using what we have'); done(); }, 3000);
  pc.addEventListener('icegatheringstatechange', () => {
    if (pc.iceGatheringState === 'complete') { clearTimeout(timer); done(); }
  });
});

async function showCode(kind, s) {
  await gathered(s.pc);
  if (session !== s) return;
  const sdp = s.pc.localDescription.sdp;
  const text = pack(kind, sdp, s.pairId);
  const usable = unpack(text).candidates.length;
  $('mine').value = text;
  s.run.qr = { chars: text.length, sdpChars: sdp.length, ...drawQr(text) };
  s.run.times.codeShown = Date.now() - s.start;
  log(`${kind} code shown: ${text.length} characters, ${usable} addresses sent`);
  if (!usable) status('This phone offered no local address, so pairing cannot work.', 'bad');
  render();
  return usable > 0;
}

async function accept(text, kind) {
  if (/^https?:/i.test(text)) throw new Error('that is a web link, not a pairing code');
  const s = session;
  const code = unpack(text);
  if (code.type !== kind) throw new Error(`that is an ${code.type} code; need the ${kind}`);
  if (kind === 'answer' && code.pairId.some((b, i) => b !== s.pairId[i])) throw new Error('that answer is for a different offer');
  if (s.accepted) return;
  s.accepted = true;
  s.pairId = code.pairId;
  s.run.times.scanned = Date.now() - s.start;
  s.run.remoteCandidates = candidatesOf(code.sdp).map((c) => `${c.type} ${c.protocol} ${describeAddress(c.address)}`);
  log(`${kind} received`);
  navigator.vibrate?.(60);
  try {
    await s.pc.setRemoteDescription({ type: code.type, sdp: code.sdp });
    if (kind === 'offer') {
      await s.pc.setLocalDescription(await s.pc.createAnswer());
      const ok = await showCode('answer', s);
      $('video').hidden = true; // Keep the camera running: some browsers hide addresses without it.
      if (ok) status("2. Not connected yet: one more scan. Hold this screen in front of the host's camera.");
    } else {
      status('Both codes swapped. Connecting…');
      $('qr').hidden = true;
      $('video').hidden = true;
    }
  } catch (error) { fail(error); }
  render();
}

function fail(error) {
  log(`ERROR ${error.name}: ${error.message}`);
  status(`${error.name}: ${error.message}`, 'bad');
}

async function begin(role) {
  if (!$('device').value || !$('network').value) { status('Choose this phone and the network first.', 'bad'); return; }
  localStorage.setItem('bastion-pairing-device', $('device').value);
  $('log').textContent = '';
  $('setup').hidden = true;
  $('pair').hidden = false;
  const s = newSession(role);
  log(`${PAGE}, ${role} on ${s.run.device}, ${s.run.network}, ${s.run.purpose}`);
  render();
  navigator.wakeLock?.request('screen').then((l) => { wakeLock = l; }).catch(() => {});
  try {
    if (role === 'host') {
      s.pairId = crypto.getRandomValues(new Uint8Array(4));
      if (s.run.cameraFirst) await openCamera().catch(cameraFailed);
      if (session !== s) return;
      await s.pc.setLocalDescription(await s.pc.createOffer());
      const ok = await showCode('offer', s);
      if (session !== s) return;
      if (ok) status("1. Let the guest scan this. Then hold the guest's code in front of this device's camera (picture below).");
      if (ok && s.run.cameraFirst && !stream) status("No camera here, so this device cannot scan the guest's code. Pairing will not finish unless you allow the camera or paste their code below.", 'bad');
      if (stream) scan((text) => accept(text, 'answer'));
      else $('openCamera').hidden = false;
    } else {
      status("1. Point this phone at the host's code.");
      if (await openCamera().catch(cameraFailed)) scan((text) => accept(text, 'offer'));
    }
  } catch (error) { fail(error); }
}

function cameraFailed(error) {
  log(`camera failed: ${error.name}: ${error.message}`);
  if (session?.run.role === 'guest') status('No camera. Allow it in browser settings, or paste the code below.', 'bad');
  return false;
}

function reset() {
  if (session && session.run.times.connected == null) log('stopped before connecting');
  save();
  closeCamera();
  wakeLock?.release().catch(() => {});
  if (session) { clearInterval(session.timer); session.pc.close(); }
  session = null;
  for (const id of ['mine', 'theirs']) $(id).value = '';
  $('qr').hidden = $('openCamera').hidden = $('pair').hidden = true;
  $('setup').hidden = false;
  status('Ready.');
  render();
}

// ---------- wiring ----------
$('host').onclick = () => begin('host');
$('join').onclick = () => begin('guest');
$('reset').onclick = reset;
$('openCamera').onclick = async () => {
  if (await openCamera().catch(cameraFailed)) { $('openCamera').hidden = true; scan((text) => accept(text, 'answer')); }
};
$('useCode').onclick = () =>
  accept($('theirs').value, session.run.role === 'host' ? 'answer' : 'offer').catch(fail);

const report = () => JSON.stringify(loadRuns(), null, 1);
$('copy').onclick = async () => {
  save();
  $('report').value = report();
  $('report').hidden = false;
  try { await navigator.clipboard.writeText($('report').value); $('saved').textContent = 'Copied.'; }
  catch { $('report').select(); $('saved').textContent = 'Select the text below and copy it.'; }
};
$('share').onclick = () => { save(); navigator.share?.({ title: 'Bastion pairing results', text: report() }).catch(() => {}); };
$('clear').onclick = () => {
  if (confirm('Delete all saved runs on this device?')) { localStorage.removeItem(STORE); $('saved').textContent = '0 on this device.'; }
};
$('share').hidden = !navigator.share;

document.addEventListener('visibilitychange', () => session && log(`page ${document.visibilityState}`));
for (const name of ['pagehide', 'pageshow', 'freeze', 'resume']) {
  (name === 'freeze' || name === 'resume' ? document : window).addEventListener(name, () => session && log(name));
}
for (const name of ['online', 'offline']) window.addEventListener(name, () => session && log(`browser says ${name}`));

async function start() {
  $('device').value = localStorage.getItem('bastion-pairing-device')
    ?? (/iPhone/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : '');
  save();
  status(window.isSecureContext ? 'Ready.' : 'Not secure: the camera will not work.', window.isSecureContext ? '' : 'bad');
  if ('BarcodeDetector' in window) log('this browser also has a built-in QR reader (not used)');
  for (const name of ['local-network-access', 'local-network']) {
    try { log(`${name} permission: ${(await navigator.permissions.query({ name })).state}`); } catch { /* not known here */ }
  }
  if (!navigator.serviceWorker) { $('offline').textContent = 'Offline use: not available here.'; return; }
  try {
    await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
    $('offline').textContent = 'Saved for offline use.';
  } catch (error) { $('offline').textContent = `Offline use failed: ${error.message}`; }
}
start();
