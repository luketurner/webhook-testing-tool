import "@/server-only";

import { getSharedState, updateSharedState } from "./model";
import type { SharedStateData } from "./schema";

const SAVE_INTERVAL_MS = 1000;

/** A handler run's hold on the live `shared` object. */
export interface SharedStateLease {
  /** The live object. Everything holding a lease gets the same one. */
  readonly data: SharedStateData;
  /**
   * Saves the object if it changed. Returns the top-level keys that can't be
   * stored as JSON; those keep their last saved value.
   */
  save(): string[];
  /**
   * Gives up the lease. The last one saves the object and drops it. If the
   * database write fails, the object is kept until a later save succeeds.
   */
  release(): void;
}

// AIDEV-NOTE: The app is a single process, so one in-memory object is enough for
// every HTTP and TCP handler. Holders of the lease must release it in all cases:
// a leaked lease keeps the object (and the save timer) alive forever.
// The object is only dropped once it is both unused and written to the database,
// so that a failed write (e.g. SQLITE_BUSY) doesn't lose changes.
class LiveSharedState {
  readonly data: SharedStateData = getSharedState().data;
  leases = 0;
  /** JSON of each top-level key, as of the last successful save. */
  #savedEntries = new Map<string, string>();
  #savedJson: string;
  #timer: ReturnType<typeof setInterval>;

  constructor() {
    const { entries } = this.#serialize();
    this.#savedEntries = entries;
    this.#savedJson = toJsonObject(entries);
    this.#timer = setInterval(() => this.save(), SAVE_INTERVAL_MS);
    this.#timer.unref();
  }

  /**
   * Saves the object if it changed, then drops it if nothing holds a lease.
   * Keys that can't be serialized aren't a write failure, so they don't keep
   * the object alive.
   */
  save(): string[] {
    const { entries, failedKeys } = this.#serialize();
    const json = toJsonObject(entries);
    if (json !== this.#savedJson) {
      try {
        updateSharedState(json);
        this.#savedEntries = entries;
        this.#savedJson = json;
      } catch (e) {
        // Keep the old saved values so that the next save tries again.
        console.error("Error saving shared state", e);
        return failedKeys;
      }
    }
    if (this.leases === 0) this.#drop();
    return failedKeys;
  }

  #drop() {
    clearInterval(this.#timer);
    // A late save() on a dropped object must not drop its replacement
    if (live === this) live = null;
  }

  /** Serializes each key separately, so one bad value can't block the rest. */
  #serialize() {
    const entries = new Map<string, string>();
    const failedKeys: string[] = [];
    for (const key of Object.keys(this.data)) {
      try {
        const json = JSON.stringify(this.data[key]);
        // Like JSON.stringify() on the whole object, skip undefined and functions
        if (json !== undefined) entries.set(key, json);
      } catch {
        failedKeys.push(key);
        const saved = this.#savedEntries.get(key);
        if (saved !== undefined) entries.set(key, saved);
      }
    }
    return { entries, failedKeys };
  }
}

function toJsonObject(entries: Map<string, string>): string {
  const members = [...entries].map(
    ([key, json]) => `${JSON.stringify(key)}:${json}`,
  );
  return `{${members.join(",")}}`;
}

let live: LiveSharedState | null = null;

/**
 * Gets the live `shared` object, loading it from the database if no other
 * handler is using it and it has no changes waiting to be written. Call
 * `release()` when the handler is done with it.
 */
export function acquireSharedState(): SharedStateLease {
  const state = (live ??= new LiveSharedState());
  state.leases++;
  let released = false;

  return {
    data: state.data,
    save: () => state.save(),
    release() {
      if (released) return;
      released = true;
      if (--state.leases === 0) state.save();
    },
  };
}

/** The console output line for keys that `save()` couldn't store. */
export function unsavedKeysWarning(keys: string[]): string {
  const names = keys.map((key) => `shared.${key}`).join(", ");
  return `[WARN] Can't be stored as JSON, so not saved: ${names}`;
}
