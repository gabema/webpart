import type { Link } from "../two-player/link";

const GATHER_MS = 3_000;
const CLOSE_MS = 1_000;

/** One side of a connection that is being made. */
export interface Peer {
  /** Connection data for the other phone, complete with this phone's addresses. */
  createOffer(): Promise<string>;
  createAnswer(offer: string): Promise<string>;
  acceptAnswer(answer: string): Promise<void>;
  onOpen(handler: (link: Link) => void): void;
  close(): void;
}

/** Connects directly over the local network. It uses no server of any kind. */
export function createPeer(): Peer {
  const connection = new RTCPeerConnection({ iceServers: [] });
  const channel = connection.createDataChannel("game", { negotiated: true, id: 0 });

  const described = async (): Promise<string> => {
    if (connection.iceGatheringState !== "complete") {
      await new Promise<void>((done) => {
        const timer = setTimeout(done, GATHER_MS);
        connection.addEventListener("icegatheringstatechange", () => {
          if (connection.iceGatheringState !== "complete") return;
          clearTimeout(timer);
          done();
        });
      });
    }
    return connection.localDescription!.sdp;
  };

  return {
    async createOffer() {
      await connection.setLocalDescription(await connection.createOffer());
      return described();
    },
    async createAnswer(offer) {
      await connection.setRemoteDescription({ type: "offer", sdp: offer });
      await connection.setLocalDescription(await connection.createAnswer());
      return described();
    },
    async acceptAnswer(answer) {
      await connection.setRemoteDescription({ type: "answer", sdp: answer });
    },
    onOpen(handler) {
      channel.addEventListener("open", () => handler(createLink(connection, channel)));
    },
    close: () => connection.close(),
  };
}

function createLink(connection: RTCPeerConnection, channel: RTCDataChannel): Link {
  const waiting: string[] = [];
  let onMessage: ((text: string) => void) | null = null;
  channel.addEventListener("message", ({ data }) => {
    if (typeof data !== "string") return;
    if (onMessage) onMessage(data);
    else waiting.push(data);
  });
  return {
    send(text) {
      if (channel.readyState === "open") channel.send(text);
    },
    onMessage(handler) {
      onMessage = handler;
      for (const text of waiting.splice(0)) handler(text);
    },
    onClose(handler) {
      channel.addEventListener("close", handler);
      connection.addEventListener("connectionstatechange", () => {
        if (connection.connectionState === "failed") handler();
      });
    },
    close() {
      // Closing the channel sends what is waiting first. Closing the connection would drop it.
      channel.close();
      setTimeout(() => connection.close(), CLOSE_MS);
    },
  };
}
