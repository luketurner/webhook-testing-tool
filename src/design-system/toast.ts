/**
 * The app's only way to show a toast. A tiny local store rather than React
 * Aria's toast, which is still marked unstable; <ToastRegion> renders it.
 */
export type ToastTone = "success" | "error" | "info" | "loading";

export interface ToastMessage {
  id: number;
  tone: ToastTone;
  message: string;
  description?: string;
}

interface ToastOptions {
  description?: string;
  /** Milliseconds; 0 keeps it until dismissed or replaced. */
  duration?: number;
}

type Listener = (toasts: ToastMessage[]) => void;

let toasts: ToastMessage[] = [];
let nextId = 1;
const listeners = new Set<Listener>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();

function emit() {
  for (const listener of listeners) listener(toasts);
}

function dismiss(id: number) {
  const timer = timers.get(id);
  if (timer) clearTimeout(timer);
  timers.delete(id);
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

function schedule(id: number, duration: number) {
  const existing = timers.get(id);
  if (existing) clearTimeout(existing);
  if (duration > 0)
    timers.set(
      id,
      setTimeout(() => dismiss(id), duration),
    );
}

function show(
  tone: ToastTone,
  message: string,
  { description, duration = tone === "error" ? 8000 : 4000 }: ToastOptions = {},
  id: number = nextId++,
) {
  const entry: ToastMessage = { id, tone, message, description };
  const index = toasts.findIndex((t) => t.id === id);
  toasts =
    index === -1
      ? [...toasts.slice(-4), entry]
      : toasts.map((t) => (t.id === id ? entry : t));
  emit();
  schedule(id, tone === "loading" ? 0 : duration);
  return id;
}

type Resolvable<T> =
  string | ((value: T) => string | { message: string; description?: string });

function resolve<T>(r: Resolvable<T>, value: T) {
  const out = typeof r === "function" ? r(value) : r;
  return typeof out === "string" ? { message: out } : out;
}

export const toast = {
  success: (message: string, options?: ToastOptions) =>
    show("success", message, options),
  error: (message: string, options?: ToastOptions) =>
    show("error", message, options),
  info: (message: string, options?: ToastOptions) =>
    show("info", message, options),
  dismiss,
  promise<T>(
    promise: Promise<T>,
    labels: {
      loading: string;
      success: Resolvable<T>;
      error: Resolvable<unknown>;
    },
  ) {
    const id = show("loading", labels.loading);
    promise.then(
      (value) => {
        const { message, description } = resolve(labels.success, value);
        show("success", message, { description }, id);
      },
      (error: unknown) => {
        const { message, description } = resolve(labels.error, error);
        show("error", message, { description }, id);
      },
    );
    return promise;
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    listener(toasts);
    return () => {
      listeners.delete(listener);
    };
  },
};
