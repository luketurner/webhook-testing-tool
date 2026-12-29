import { Children, Fragment, type ReactNode } from "react";

/** Two columns separated by a vertical rule; stacks on narrow screens. */
export function Columns({ children }: { children: ReactNode }) {
  const items = Children.toArray(children).filter(Boolean);
  return (
    <div className="wtt-columns">
      {items.map((child, index) => (
        <Fragment key={index}>
          {index > 0 && <div className="wtt-columns-rule" aria-hidden />}
          <div style={{ minWidth: 0 }}>{child}</div>
        </Fragment>
      ))}
    </div>
  );
}
