import type { OnMount } from "@monaco-editor/react";

type CodeEditorInstance = Parameters<OnMount>[0];

/**
 * Keeps open Monaco widgets next to the text when the page, or a scroll
 * container around the editor, scrolls, or when the window is resized.
 *
 * With `fixedOverflowWidgets` a widget is placed from the editor's position in
 * the window, and Monaco only recomputes that when the editor itself renders.
 * Scroll events don't bubble, hence the capture listener. The listeners are
 * removed when the editor is disposed. Content that shifts above the editor
 * without a scroll or resize is not handled.
 *
 * Monaco places fixed overlay widgets (the suggest details panel) in document
 * rather than window coordinates, so the window's scroll offset is also exposed
 * to `styles.css`, which takes it back off.
 */
export function followOuterScroll(editor: CodeEditorInstance) {
  const syncScrollOffset = () => {
    const style = editor.getDomNode()?.style;
    style?.setProperty("--wtt-window-scroll-x", `${window.scrollX}px`);
    style?.setProperty("--wtt-window-scroll-y", `${window.scrollY}px`);
  };
  const rerender = () => {
    syncScrollOffset();
    editor.render(true);
  };
  const onScroll = ({ target }: Event) => {
    const node = editor.getDomNode();
    if (node && target instanceof Node && target.contains(node)) rerender();
  };
  syncScrollOffset();
  window.addEventListener("scroll", onScroll, { capture: true, passive: true });
  window.addEventListener("resize", rerender);
  editor.onDidDispose(() => {
    window.removeEventListener("scroll", onScroll, { capture: true });
    window.removeEventListener("resize", rerender);
  });
}
