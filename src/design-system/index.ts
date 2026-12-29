// Public API of the design system. Only files in this folder may import the
// UI framework (Blueprint); everything else imports from "@/design-system".

// Setup
export { DesignSystemProvider } from "./provider";
export { toast } from "./toast";
export { useShortcuts, type Shortcut } from "./use-shortcuts";

// Shell and layout
export { AppShell, type NavItem } from "./app-shell";
export { RailButton } from "./rail-button";
export { SplitView } from "./split-view";
export { Page } from "./page";
export { Section } from "./section";
export { Columns } from "./columns";
export { PublicPage } from "./public-page";
export { Stack } from "./stack";

// Lists
export { ListPane, type ConnectionState } from "./list-pane";
export { ResourceList, type ListColumn } from "./resource-list";
export { ResourceListItem } from "./resource-list-item";
export { SortableList } from "./sortable-list";
export { QuickOpen } from "./quick-open";

// Data display
export { KeyValueList, type KeyValueItem } from "./key-value-list";
export { DataTable, type DataTableColumn } from "./data-table";
export { MethodTag } from "./method-tag";
export { StatusCode } from "./status-code";
export { StateTag } from "./state-tag";
export { Tag, type TagTone } from "./tag";
export { Timestamp } from "./timestamp";
export { CodeBlock } from "./code-block";
export {
  CodeEditor,
  onMonacoReady,
  type CodeEditorProps,
  type Monaco,
} from "./code-editor";
export { Tabs, type TabItem } from "./tabs";
export { SegmentedControl } from "./segmented-control";
export { Disclosure } from "./disclosure";
export { Text } from "./text";
export { TextLink } from "./text-link";
export { Prose } from "./prose";
export { HtmlFrame } from "./html-frame";
export { Icon, type IconName } from "./icon";

// Feedback
export { EmptyState } from "./empty-state";
export { ErrorMessage } from "./error-message";
export { Callout, type CalloutIntent } from "./callout";
export { Skeleton } from "./skeleton";
export { Spinner } from "./spinner";

// Actions
export { Button, type ButtonKind } from "./button";
export { IconButton } from "./icon-button";
export { Menu, type MenuEntry } from "./menu";
export { CopyButton } from "./copy-button";

// Forms
export { Form, FormActions } from "./form";
export { FormField } from "./form-field";
export { Field } from "./field";
export { TextField } from "./text-field";
export { TextArea } from "./text-area";
export { Select, type SelectOption } from "./select";
export { Switch } from "./switch";
export { KeyValueEditor } from "./key-value-editor";
export { MethodSelect } from "./method-select";

// Overlays
export { Dialog } from "./dialog";
export { ConfirmDialog } from "./confirm-dialog";
export { Drawer } from "./drawer";
