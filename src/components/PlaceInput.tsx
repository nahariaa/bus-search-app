import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Circle, MapPin } from 'lucide-react';

interface PlaceInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  available: string[];
  placeholder: string;
  prefilled?: boolean;
  suggest?: (query: string, available: string[]) => string[];
  statusId: string;
  error?: string;
}

export default function PlaceInput({ id, label, value, onChange, available, placeholder, prefilled,
  suggest, statusId, error }: PlaceInputProps) {
  const listId = useId();
  const field = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [blurredHint, setBlurredHint] = useState<string[]>();
  const query = value.trim().replace(/\s+/g, ' ').toLowerCase();
  const suggestions = useMemo(() => {
    if (!suggest) return [];
    const matches = suggest(query, available);
    // Identical endpoints can leave no matches. Only an explicit arrow key
    // opens these eligible alternatives while validation is still displayed.
    return (error && !matches.length ? suggest('', available) : matches).slice(0, 30);
  }, [suggest, query, available, error]);
  const [highlight, setHighlight] = useState<{ options: string[]; index: number }>();
  const active = highlight?.options === suggestions ? highlight.index : -1;
  const show = open && !!suggest && (!error || active >= 0);
  const expanded = show && suggestions.length > 0;
  const showHint = (show && !expanded) || blurredHint === suggestions;
  const activeId = expanded && active >= 0 ? `${listId}-${active}` : undefined;
  const close = () => { setOpen(false); setHighlight(undefined); };
  const choose = (name: string) => { onChange(name); close(); };

  useEffect(() => {
    if (list.current) list.current.scrollTop = 0;
  }, [suggestions]);

  // Mobile browsers can shrink or pan only the visual viewport when the keyboard
  // opens. Keep the menu attached to its field, on the side with usable room.
  useEffect(() => {
    if (!expanded) return;
    const node = field.current;
    const menu = list.current;
    const viewport = window.visualViewport;
    function fit() {
      const rect = node.getBoundingClientRect();
      const top = viewport?.offsetTop ?? 0;
      const bottom = top + (viewport?.height ?? innerHeight);
      const below = bottom - rect.bottom;
      const above = rect.top - top;
      const up = below < 210 && above > below;
      node.dataset.side = up ? 'above' : 'below';
      node.style.setProperty('--room', `${Math.max(48, (up ? above : below) - 12)}px`);
      return { above, below };
    }
    function resize() {
      // Follow a visible highlight when the keyboard shrinks the list, but
      // respect a manual scroll away from it until the next arrow press.
      const selected = menu.querySelector<HTMLElement>('[aria-selected=true]');
      const wasVisible = selected && selected.offsetTop >= menu.scrollTop &&
        selected.offsetTop + selected.offsetHeight <= menu.scrollTop + menu.clientHeight;
      const { above, below } = fit();
      if (above < 0 || below < 0) window.scrollBy(0, above < 0 ? above - 8 : 8 - below);
      if (wasVisible) selected.scrollIntoView({ block: 'nearest' });
    }
    resize();
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', fit);
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', fit);
    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', fit);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', fit);
    };
  }, [expanded]);

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [activeId, highlight]);

  const hint = !available.length ? 'Enter a boarding point first to see destinations.'
    : id === 'from-city' ? 'No boarding point found. Check the spelling or try a nearby terminal.'
      : 'No listed stop matches. Check the spelling or try another boarding point.';

  return <div className="place-field" ref={field}>
    <label htmlFor={id}>
      {id === 'from-city' ? <Circle aria-hidden="true" /> : <MapPin aria-hidden="true" />}
      {label}
    </label>
    <input id={id} role="combobox" autoComplete="off" aria-autocomplete="list"
      aria-describedby={error ? `${id}-error` : showHint ? `${id}-hint` : statusId} aria-invalid={!!error}
      aria-expanded={expanded} aria-controls={expanded ? listId : undefined}
      aria-activedescendant={activeId}
      placeholder={placeholder} value={value}
      onFocus={() => { setBlurredHint(undefined); setOpen(!prefilled); }}
      onBlur={() => {
        // Removing an in-flow hint between pointerdown and click moves the submit
        // button. Retain it only for this query and set of eligible places.
        if (showHint) setBlurredHint(suggestions);
        close();
      }}
      onChange={event => { onChange(event.target.value); setOpen(true); }}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Escape' && open) {
          if (show) event.stopPropagation();
          close();
        }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          setOpen(true);
          if (suggestions.length) setHighlight({ options: suggestions,
            index: Math.max(0, Math.min(suggestions.length - 1, active + (event.key === 'ArrowDown' ? 1 : -1))) });
        }
        if (event.key === 'Enter' && activeId) {
          event.preventDefault();
          choose(suggestions[active]);
        }
      }} />
    {error && <p role="alert" id={`${id}-error`}>{error}</p>}
    <span className="sr-only" role="status">{expanded && `${suggestions.length} suggestions available`}</span>
    {expanded && <ul ref={list} id={listId} role="listbox" aria-label={label} className="place-menu">
      {suggestions.map((name, index) => (
        <li id={`${listId}-${index}`} key={name} role="option" aria-selected={index === active}
          onMouseDown={event => event.preventDefault()} onClick={() => choose(name)}>{name}</li>
      ))}
    </ul>}
    {showHint && <p id={`${id}-hint`} className="hint" role="status">{hint}</p>}
  </div>;
}
