import type { Agent37Client, Sleep } from "./agent37-client";

/** Everything the commands need from the outside world, so specs can fake it. */
export interface SandboxContext {
  client: Agent37Client;
  sleep: Sleep;
  /** The current time in Unix seconds. */
  now: () => number;
  /** A fresh random id for exec names and run files. */
  randomId: () => string;
}
