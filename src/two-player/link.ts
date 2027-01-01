/** An open connection to one other phone. Messages are text and arrive in order. */
export interface Link {
  send(text: string): void;
  /** Delivers what has already arrived, then everything after it. */
  onMessage(handler: (text: string) => void): void;
  onClose(handler: () => void): void;
  /** Closes the connection after sending what is waiting. */
  close(): void;
}

/** Where time comes from, so that tests can set it. Both are in milliseconds. */
export interface Times {
  /** Smooth time that frames and the match use. */
  now(): number;
  /** The phone's clock, which keeps going while the phone is locked. */
  wall(): number;
}
