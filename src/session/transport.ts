import type { MatchEvent, MatchState, Move } from "../engine";

export interface ToHost {
  readonly type: "move";
  readonly move: Move;
}

/**
 * Carries the full state every time, which is fine in memory only. Between
 * phones this becomes events, with a snapshot at each phase change (ADR 0006).
 */
export interface ToGuest {
  readonly type: "update";
  readonly state: MatchState;
  readonly events: readonly MatchEvent[];
}

/** One end of a connection between two players. Messages arrive in order. */
export interface Transport<Out, In> {
  send(message: Out): void;
  onMessage(handler: (message: In) => void): void;
}

/** Two connected ends on the same phone. Messages are copied, as they would be between phones. */
export function createMemoryTransport(): { host: Transport<ToGuest, ToHost>; guest: Transport<ToHost, ToGuest> } {
  const toHost = createChannel<ToHost>();
  const toGuest = createChannel<ToGuest>();
  return {
    host: { send: toGuest.send, onMessage: toHost.onMessage },
    guest: { send: toHost.send, onMessage: toGuest.onMessage },
  };
}

function createChannel<Message>() {
  let handler: ((message: Message) => void) | null = null;
  const waiting: string[] = [];
  const deliver = (): void => {
    while (handler && waiting.length > 0) handler(JSON.parse(waiting.shift()!) as Message);
  };
  return {
    send(message: Message): void {
      waiting.push(JSON.stringify(message));
      deliver();
    },
    onMessage(next: (message: Message) => void): void {
      handler = next;
      deliver();
    },
  };
}
