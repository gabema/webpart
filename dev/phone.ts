// Runs the real game in a frame that stands in for a phone: its own storage, a
// camera that sees the other frame's code, and controls to lock it or cut its Wi-Fi.

const id = new URLSearchParams(location.search).get("id")!;

const prefix = `phone-${id}.`;
const real = window.localStorage;
Object.defineProperty(window, "localStorage", {
  value: {
    getItem: (key: string) => real.getItem(prefix + key),
    setItem: (key: string, value: string) => real.setItem(prefix + key, value),
  },
});

let locked = false;
Object.defineProperty(document, "hidden", { get: () => locked });

Object.defineProperty(navigator, "mediaDevices", {
  value: {
    async getUserMedia(): Promise<MediaStream> {
      const picture = document.createElement("canvas");
      picture.width = 1280;
      picture.height = 720;
      const ctx = picture.getContext("2d")!;
      const timer = setInterval(() => {
        ctx.fillStyle = "#777";
        ctx.fillRect(0, 0, 1280, 720);
        const code = window.parent.frames[1 - Number(id)]?.document.querySelector<HTMLCanvasElement>(".qr:not([hidden])");
        if (code) ctx.drawImage(code, 440, 160, 400, 400);
      }, 100);
      const stream = picture.captureStream(10);
      const [track] = stream.getVideoTracks();
      const stop = track!.stop.bind(track);
      track!.stop = () => {
        clearInterval(timer);
        stop();
      };
      return stream;
    },
  },
});

let cut = false;
const waiting: (() => void)[] = [];
const send = RTCDataChannel.prototype.send as (this: RTCDataChannel, data: string) => void;
RTCDataChannel.prototype.send = function (this: RTCDataChannel, data: unknown) {
  const now = (): void => {
    if (this.readyState === "open") send.call(this, data as string);
  };
  if (cut) waiting.push(now);
  else now();
};

export interface Controls {
  lock(on: boolean): void;
  cut(on: boolean): void;
}

(window as unknown as { controls: Controls }).controls = {
  lock(on) {
    locked = on;
    document.dispatchEvent(new Event("visibilitychange"));
  },
  cut(on) {
    cut = on;
    if (!on) for (const now of waiting.splice(0)) now();
  },
};

await import("../src/app/main");
