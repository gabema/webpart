import { readQr } from "./qr";

/** Smaller pictures make dense codes unreadable, so larger ones are only shrunk to this. */
const LONGEST_SIDE = 1_280;
const BETWEEN_PICTURES_MS = 60;

export interface Camera {
  /** Turns the camera on. Fails if the player or the browser does not allow it. */
  open(): Promise<void>;
  /** Passes on the text of every code it sees until closed. */
  scan(onCode: (text: string) => void): void;
  close(): void;
}

/** Shows the back camera in `video` and reads codes from it. */
export function createCamera(video: HTMLVideoElement): Camera {
  let stream: MediaStream | null = null;
  let closed = false;
  let timer = 0;
  return {
    async open() {
      const opened = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1_280 }, height: { ideal: 720 } },
      });
      if (closed) return opened.getTracks().forEach((track) => track.stop());
      stream = opened;
      video.srcObject = stream;
      await video.play().catch(() => {});
    },
    scan(onCode) {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      const look = (): void => {
        if (closed) return;
        if (video.readyState >= 2 && video.videoWidth > 0) {
          const shrink = Math.min(1, LONGEST_SIDE / Math.max(video.videoWidth, video.videoHeight));
          canvas.width = Math.round(video.videoWidth * shrink);
          canvas.height = Math.round(video.videoHeight * shrink);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const text = readQr(ctx.getImageData(0, 0, canvas.width, canvas.height));
          if (text) onCode(text);
        }
        timer = window.setTimeout(look, BETWEEN_PICTURES_MS);
      };
      look();
    },
    close() {
      closed = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
    },
  };
}
