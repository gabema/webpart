import { type Choices, defaultChoices } from "../../src/practice/choices";
import { PracticeMatch } from "../../src/practice/practice-match";
import type { MatchEvent, Phase } from "../../src/engine";

/** A practice match driven by a fake clock, recording every event. */
export class Played {
  readonly match: PracticeMatch;
  readonly events: MatchEvent[] = [];
  now = 0;

  constructor(choices: Partial<Choices> = {}, seed = 1) {
    this.match = new PracticeMatch({ ...defaultChoices, ...choices }, seed);
    this.match.onUpdate((events) => this.events.push(...events));
    this.match.frame(0);
  }

  run(ms: number, frameMs = 50): this {
    for (const end = this.now + ms; this.now < end; ) {
      this.now += Math.min(frameMs, end - this.now);
      this.match.frame(this.now);
    }
    return this;
  }

  runUntil(done: () => boolean): this {
    while (!done()) {
      if (this.now > 3_600_000) throw new Error("The match never got there");
      this.run(50);
    }
    return this;
  }

  runToPhase(phase: Phase, round = 1): this {
    return this.runUntil(() => this.match.state.phase === phase && this.match.state.round === round);
  }
}
