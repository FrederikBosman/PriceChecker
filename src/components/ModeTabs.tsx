import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { ConversionMode, ModeId } from '../lib/convert';

interface Props {
  modes: ConversionMode[];
  activeId: ModeId;
  onChange: (id: ModeId) => void;
  /** id of the panel the tabs control. */
  panelId: string;
}

export function ModeTabs({ modes, activeId, onChange, panelId }: Props) {
  const listRef = useRef<HTMLDivElement>(null);

  // Keep the active pill visible in the horizontal scroller.
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [activeId]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = modes.findIndex((m) => m.id === activeId);
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % modes.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + modes.length) % modes.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = modes.length - 1;
    if (next < 0) return;
    e.preventDefault();
    const mode = modes[next]!;
    onChange(mode.id);
    listRef.current?.querySelector<HTMLElement>(`#tab-${mode.id}`)?.focus();
  };

  return (
    <div
      ref={listRef}
      className="mode-tabs"
      role="tablist"
      aria-label="Conversion"
      onKeyDown={onKeyDown}
    >
      {modes.map((m) => {
        const selected = m.id === activeId;
        return (
          <button
            key={m.id}
            id={`tab-${m.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={panelId}
            tabIndex={selected ? 0 : -1}
            className="pill"
            onClick={() => onChange(m.id)}
          >
            {m.tabLabel}
          </button>
        );
      })}
    </div>
  );
}
