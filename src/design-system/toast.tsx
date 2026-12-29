import {
  Intent,
  OverlayToaster,
  Position,
  type IconName,
  type Toaster,
} from "@blueprintjs/core";

let toaster: Promise<Toaster> | null = null;

function getToaster(): Promise<Toaster> {
  toaster ??= OverlayToaster.create({ position: Position.TOP, maxToasts: 4 });
  return toaster;
}

interface ToastOptions {
  /** A second line, e.g. a link that couldn't be copied. */
  description?: string;
}

function show(
  intent: Intent,
  icon: IconName,
  message: string,
  options?: ToastOptions,
) {
  void getToaster().then((t) =>
    t.show({
      intent,
      icon,
      timeout: options?.description ? 8000 : 4000,
      message: options?.description ? (
        <div>
          <div>{message}</div>
          <div className="mt-1 font-mono text-xs break-all select-all">
            {options.description}
          </div>
        </div>
      ) : (
        message
      ),
    }),
  );
}

interface ToastContent {
  message: string;
  description?: string;
}

function content({ message, description }: ToastContent) {
  return description ? (
    <div>
      <div>{message}</div>
      <div className="mt-1 text-xs text-muted wrap-anywhere">{description}</div>
    </div>
  ) : (
    message
  );
}

/** One toast that follows a promise: loading, then success or error. */
function promise<T>(
  task: Promise<T>,
  messages: {
    loading: string;
    success: (value: T) => ToastContent;
    error: (error: unknown) => ToastContent;
  },
) {
  void getToaster().then((t) => {
    const key = t.show({
      message: messages.loading,
      icon: "time",
      timeout: 0,
    });
    task.then(
      (value) =>
        t.show(
          {
            message: content(messages.success(value)),
            intent: Intent.SUCCESS,
            icon: "tick",
            timeout: 4000,
          },
          key,
        ),
      (error: unknown) =>
        t.show(
          {
            message: content(messages.error(error)),
            intent: Intent.DANGER,
            icon: "error",
            timeout: 6000,
          },
          key,
        ),
    );
  });
}

/** The only way the app shows toasts. */
export const toast = {
  success: (message: string, options?: ToastOptions) =>
    show(Intent.SUCCESS, "tick", message, options),
  error: (message: string, options?: ToastOptions) =>
    show(Intent.DANGER, "error", message, options),
  info: (message: string, options?: ToastOptions) =>
    show(Intent.NONE, "info-sign", message, options),
  promise,
};
