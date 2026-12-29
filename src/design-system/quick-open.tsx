import { MenuItem } from "@blueprintjs/core";
import { Omnibar } from "@blueprintjs/select";
import type { ReactNode } from "react";

interface QuickOpenProps<T> {
  open: boolean;
  onClose: () => void;
  items: T[];
  query: string;
  onQueryChange: (query: string) => void;
  onSelect: (item: T) => void;
  getKey: (item: T) => string;
  renderItem: (item: T) => { text: ReactNode; label?: string };
  placeholder: string;
  empty: ReactNode;
}

/** A keyboard-driven "jump to" dialog. Filtering is up to the caller. */
export function QuickOpen<T>({
  open,
  onClose,
  items,
  query,
  onQueryChange,
  onSelect,
  getKey,
  renderItem,
  placeholder,
  empty,
}: QuickOpenProps<T>) {
  if (!open) return null;
  return (
    <Omnibar<T>
      isOpen={open}
      onClose={onClose}
      items={items}
      query={query}
      onQueryChange={onQueryChange}
      itemListPredicate={(_query, all) => all}
      onItemSelect={(item) => {
        onSelect(item);
        onClose();
      }}
      noResults={<MenuItem disabled text={empty} roleStructure="listoption" />}
      inputProps={{ placeholder, "aria-label": placeholder }}
      resetOnSelect
      itemRenderer={(item, { handleClick, handleFocus, modifiers, ref }) => {
        if (!modifiers.matchesPredicate) return null;
        const { text, label } = renderItem(item);
        return (
          <MenuItem
            key={getKey(item)}
            ref={ref}
            active={modifiers.active}
            onClick={handleClick}
            onFocus={handleFocus}
            text={text}
            label={label}
            roleStructure="listoption"
          />
        );
      }}
    />
  );
}
