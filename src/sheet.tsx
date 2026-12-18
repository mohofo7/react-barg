import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import { useIsomorphicLayoutEffect } from './use-isomorphic-layout-effect';

/** A snap point: a number up to 1 is a fraction of the viewport height, a larger number is pixels. */
export type SnapPoint = number;

interface SheetContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  snapPoints?: SnapPoint[];
  defaultSnap: number;
  modal: boolean;
  dismissible: boolean;
}

const SheetContext = createContext<SheetContextValue | null>(null);

function useSheetContext(part: string): SheetContextValue {
  const ctx = useContext(SheetContext);
  if (!ctx) throw new Error(`<Sheet.${part}> must be inside <Sheet.Root>`);
  return ctx;
}

export interface SheetRootProps {
  /** Controlled open state. */
  open?: boolean;
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Heights the sheet rests at, smallest first. Leave out to size the sheet to its content. */
  snapPoints?: SnapPoint[];
  /** Index into `snapPoints` the sheet opens at. Default 0. */
  defaultSnap?: number;
  /** Modal sheets trap focus, make the page inert and show a backdrop. Default true. */
  modal?: boolean;
  /** Whether dragging down, Escape and backdrop clicks close the sheet. Default true. */
  dismissible?: boolean;
  children?: ReactNode;
}

function Root({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  snapPoints,
  defaultSnap = 0,
  modal = true,
  dismissible = true,
  children,
}: SheetRootProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultOpen);
  const open = openProp ?? uncontrolled;
  const setOpen = (next: boolean) => {
    if (openProp === undefined) setUncontrolled(next);
    onOpenChange?.(next);
  };
  return (
    <SheetContext.Provider value={{ open, setOpen, snapPoints, defaultSnap, modal, dismissible }}>
      {children}
    </SheetContext.Provider>
  );
}

const toLength = (s: SnapPoint) => (s <= 1 ? `${s * 100}%` : `${s}px`);

const dialogStyle: CSSProperties = {
  position: 'fixed',
  inset: 0,
  width: '100%',
  height: '100%',
  maxWidth: 'none',
  maxHeight: 'none',
  margin: 0,
  padding: 0,
  border: 0,
  background: 'transparent',
  overflow: 'hidden',
};

const scrollerStyle: CSSProperties = {
  position: 'relative',
  height: '100%',
  overflowY: 'auto',
  overscrollBehavior: 'contain',
  scrollSnapType: 'y mandatory',
  scrollbarWidth: 'none',
};

const fill: CSSProperties = { position: 'absolute', inset: 0 };

export interface SheetContentProps extends HTMLAttributes<HTMLDivElement> {
  /** Class for the backdrop behind a modal sheet. Its opacity follows how far the sheet is open. */
  backdropClassName?: string;
}

/**
 * The sheet itself. Props go to the visible panel; `aria-label`, `aria-labelledby` and
 * `aria-describedby` go to the underlying `<dialog>`.
 *
 * The sheet is a full-screen scroll container: a spacer one viewport tall, then the panel.
 * Scrolling the container moves the panel, so dragging, flinging and momentum are native
 * scrolling, and CSS scroll snap does the resting. Scrolling back to the top closes it.
 */
function Content({
  backdropClassName,
  style,
  children,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  ...panelProps
}: SheetContentProps) {
  const { open, setOpen, snapPoints, defaultSnap, modal, dismissible } = useSheetContext('Content');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<(HTMLDivElement | null)[]>([]);
  const [present, setPresent] = useState(open);
  // Read the latest values in DOM listeners without re-subscribing.
  const latest = useRef({ open, setOpen, dismissible });
  latest.current = { open, setOpen, dismissible };

  if (open && !present) setPresent(true);

  const behavior = (): ScrollBehavior =>
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

  // Scroll offset of the lowest open position, used for the backdrop progress.
  const firstOpenOffset = () => {
    const scroller = scrollerRef.current!;
    const marker = markersRef.current[0];
    return marker ? marker.offsetTop : scroller.scrollHeight - scroller.clientHeight;
  };

  // Open: show the dialog at the closed position, then scroll up to the opening snap point.
  useIsomorphicLayoutEffect(() => {
    const dialog = dialogRef.current;
    const scroller = scrollerRef.current;
    if (!open || !dialog || !scroller) return;
    // Reopened while closing: keep the current position and scroll back up from there.
    if (!dialog.open) {
      if (modal) dialog.showModal();
      else dialog.show();
      scroller.scrollTop = 0;
    }
    const marker = markersRef.current[defaultSnap] ?? markersRef.current[0];
    const top = marker ? marker.offsetTop : scroller.scrollHeight - scroller.clientHeight;
    const frame = requestAnimationFrame(() => scroller.scrollTo({ top, behavior: behavior() }));
    return () => cancelAnimationFrame(frame);
  }, [open, present]);

  // Close: scroll down to the closed position; the settle handler then closes the dialog.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (open || !present || !scroller) return;
    if (scroller.scrollTop <= 1) finishClose();
    else scroller.scrollTo({ top: 0, behavior: behavior() });
  }, [open, present]);

  const finishClose = () => {
    dialogRef.current?.close();
    setPresent(false);
  };

  // Track scrolling: update the progress variable and react when the scroll settles.
  useEffect(() => {
    const scroller = scrollerRef.current;
    const dialog = dialogRef.current;
    if (!present || !scroller || !dialog) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const hasScrollEnd = 'onscrollend' in window;

    const settle = () => {
      const closed = scroller.scrollTop <= 1;
      const { open, setOpen, dismissible } = latest.current;
      if (!open) {
        // Closing, but the user may have caught the sheet mid-way: finish the trip down.
        if (closed) finishClose();
        else scroller.scrollTo({ top: 0, behavior: behavior() });
      } else if (closed) {
        if (dismissible) setOpen(false);
        else scroller.scrollTo({ top: firstOpenOffset(), behavior: behavior() });
      }
    };
    const onScroll = () => {
      const progress = Math.min(1, scroller.scrollTop / (firstOpenOffset() || 1));
      dialog.style.setProperty('--barg-progress', String(progress));
      if (!hasScrollEnd) {
        clearTimeout(timer);
        timer = setTimeout(settle, 120);
      }
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    if (hasScrollEnd) scroller.addEventListener('scrollend', settle);
    return () => {
      clearTimeout(timer);
      scroller.removeEventListener('scroll', onScroll);
      scroller.removeEventListener('scrollend', settle);
    };
  }, [present]);

  if (!present) return null;

  const dismiss = () => {
    if (dismissible) setOpen(false);
  };
  const maxSnap = snapPoints?.length ? toLength(Math.max(...snapPoints)) : undefined;

  return (
    <dialog
      ref={dialogRef}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      data-barg-sheet=""
      style={{ ...dialogStyle, ['--barg-progress' as string]: 0, pointerEvents: modal ? undefined : 'none' }}
      onCancel={(e) => {
        // Escape on a modal dialog: animate out instead of the instant native close.
        e.preventDefault();
        dismiss();
      }}
      onKeyDown={(e) => {
        if (!modal && e.key === 'Escape') dismiss();
      }}
    >
      {modal && (
        <div
          className={backdropClassName}
          data-barg-backdrop=""
          style={{ ...fill, opacity: 'var(--barg-progress)' }}
        />
      )}
      <div
        ref={scrollerRef}
        style={scrollerStyle}
        onClick={(e) => {
          if (e.target === e.currentTarget || e.target === e.currentTarget.firstChild) dismiss();
        }}
      >
        <div style={{ height: '100%', scrollSnapAlign: 'start' }} />
        {snapPoints?.map((s, i) => (
          <div
            key={i}
            ref={(el) => {
              markersRef.current[i] = el;
            }}
            aria-hidden
            style={{ position: 'absolute', top: toLength(s), height: 1, width: 1, scrollSnapAlign: 'start' }}
          />
        ))}
        <div
          data-barg-panel=""
          {...panelProps}
          style={{
            position: 'relative',
            boxSizing: 'border-box',
            overflowY: 'auto',
            pointerEvents: 'auto',
            ...(maxSnap ? { height: maxSnap } : { maxHeight: '100%', scrollSnapAlign: 'end' }),
            ...style,
          }}
        >
          {children}
        </div>
      </div>
    </dialog>
  );
}

export const Sheet = { Root, Content };
