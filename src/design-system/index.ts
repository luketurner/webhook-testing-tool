// Public API of the Workbench design system. Pages and feature components
// import from "@/design-system" only; nothing outside this folder imports
// Mantine (or the other presentation libraries listed in
// framework-imports.spec.ts) directly.

export { DesignSystemProvider } from "./provider";
export { toast } from "./toast";
export * from "./icons";

// Shell and layout
export { AppShell, type NavItem } from "./app-shell";
export { SplitView } from "./split-view";
export { Page } from "./page";
export { Section } from "./section";
export { Columns } from "./columns";
export { PublicPage } from "./public-page";
export { Stack, Inline } from "./stack";

// Lists
export { ResourceList, type ConnectionState } from "./resource-list";
export { ResourceListItem } from "./resource-list-item";
export { SortableList } from "./sortable-list";

// Data display
export { KeyValueList, type KeyValueItem } from "./key-value-list";
export { DataTable, PairTable, type DataTableColumn } from "./data-table";
export { MethodTag } from "./method-tag";
export { MethodPath } from "./method-path";
export { StatusCode } from "./status-code";
export { StateTag, type TagState } from "./state-tag";
export { Timestamp } from "./timestamp";
export { CodeBlock } from "./code-block";
export {
  CodeEditor,
  configureMonaco,
  type CodeEditorProps,
} from "./code-editor";
export type { Monaco } from "@monaco-editor/react";
export { Tabs, type TabItem } from "./tabs";
export { SegmentedControl } from "./segmented-control";
export { EmptyState } from "./empty-state";
export { ErrorMessage } from "./error-message";
export { Skeleton, ListSkeleton, PageSkeleton } from "./skeleton";
export { Spinner } from "./spinner";
export { Notice } from "./notice";
export { Text, Mono } from "./text";
export { Disclosure } from "./disclosure";
export { TextLink } from "./text-link";
export { HtmlContent } from "./html-content";
export { Frame } from "./frame";
export { LinkList, type LinkListItem } from "./link-list";
export { Breadcrumbs, type BreadcrumbItem } from "./breadcrumbs";
export { ImagePreview } from "./image-preview";

// Actions
export { Button, type ButtonProps } from "./button";
export { IconButton } from "./icon-button";
export { Menu, type MenuEntry } from "./menu";
export { CopyButton } from "./copy-button";
export { FilePickerButton } from "./file-picker-button";
export { FileDropZone } from "./file-drop-zone";
export { ColorSchemeMenu } from "./color-scheme-menu";
export { useColorScheme, type ColorSchemeSetting } from "./use-color-scheme";

// Forms
export { Form, useBoundField } from "./form";
export { Field } from "./field";
export { TextField } from "./text-field";
export { TextArea } from "./text-area";
export { Select } from "./select";
export { Switch } from "./switch";
export { MethodSelect } from "./method-select";
export { KeyValueEditor } from "./key-value-editor";

// Overlays
export { Dialog } from "./dialog";
export { ConfirmDialog } from "./confirm-dialog";
export { Drawer } from "./drawer";
