import { notifications } from "@mantine/notifications";

interface ToastOptions {
  description?: string;
}

function show(color: string, message: string, options?: ToastOptions) {
  return notifications.show({
    color,
    title: options?.description ? message : undefined,
    message: options?.description ?? message,
    autoClose: 4000,
  });
}

type ToastContent = string | { message: string; description?: string };

function toParts(content: ToastContent) {
  return typeof content === "string"
    ? { title: undefined, message: content }
    : content.description
      ? { title: content.message, message: content.description }
      : { title: undefined, message: content.message };
}

/** The app's only way to show transient feedback. */
export const toast = {
  success: (message: string, options?: ToastOptions) =>
    show("accent", message, options),
  error: (message: string, options?: ToastOptions) =>
    show("red", message, options),
  info: (message: string, options?: ToastOptions) =>
    show("gray", message, options),
  promise<T>(
    promise: Promise<T>,
    messages: {
      loading: string;
      success: (value: T) => ToastContent;
      error: (error: unknown) => ToastContent;
    },
  ) {
    const id = notifications.show({
      loading: true,
      message: messages.loading,
      autoClose: false,
      withCloseButton: false,
    });
    promise.then(
      (value) =>
        notifications.update({
          id,
          loading: false,
          color: "accent",
          autoClose: 4000,
          withCloseButton: true,
          ...toParts(messages.success(value)),
        }),
      (error) =>
        notifications.update({
          id,
          loading: false,
          color: "red",
          autoClose: 6000,
          withCloseButton: true,
          ...toParts(messages.error(error)),
        }),
    );
    return promise;
  },
};
