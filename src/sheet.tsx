import * as React from 'react';
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  type RefObject,
} from 'react';
import { useIsomorphicLayoutEffect } from './use-isomorphic-layout-effect';

/** A snap point: a number up to 1 is a fraction of the viewport height, a larger number is pixels. */
export type SnapPoint = number;

interface SheetContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  snapPoints?: SnapPoint[];
  snap: number;
  setSnap: (index: number) => void;
  modal: boolean;
  dismissible: boolean;
  titleId?: string;
  descriptionId?: string;
  setTitleId: (id?: string) => void;
  setDescriptionId: (id?: string) => void;
}

let idCount = 0;
// shortcut: React 17 has no useId, so ids come from a counter and can differ between server and client there.
// The computed key stops bundlers warning that React 17 has no `useId` export.
const useId: () => string =
  (React as unknown as Record<string, () => string>)[' useId '.trim()] ??
  (() => useState(() => `barg-${++idCount}`)[0]);

const SheetContext = createContext<SheetContextValue | null>(null);

/** Whether the sheet this one is stacked on is open. */
const ParentOpenContext = createContext(true);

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
  /** Controlled index of the snap point the sheet rests at. */
  activeSnap?: number;
  /** Called when the sheet comes to rest at another snap point, by drag or by `Sheet.Handle`. */
  onSnapChange?: (index: number) => void;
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
  activeSnap,
  onSnapChange,
  modal = true,
  dismissible = true,
  children,
}: SheetRootProps) {
  const [uncontrolled, setUncontrolled] = useState(defaultOpen);
  const [uncontrolledSnap, setUncontrolledSnap] = useState(defaultSnap);
  const [titleId, setTitleId] = useState<string>();
  const [descriptionId, setDescriptionId] = useState<string>();
  const open = openProp ?? uncontrolled;
  const setOpen = (next: boolean) => {
    if (next === open) return;
    if (openProp === undefined) setUncontrolled(next);
    // An uncontrolled sheet opens at its default snap point each time.
    if (next && activeSnap === undefined) setUncontrolledSnap(defaultSnap);
    onOpenChange?.(next);
  };
  const setSnap = (index: number) => {
    if (activeSnap === undefined) setUncontrolledSnap(index);
    onSnapChange?.(index);
  };
  // A sheet inside another sheet's content closes along with it.
  const parentOpen = useContext(ParentOpenContext);
  useEffect(() => {
    if (!parentOpen) setOpen(false);
  }, [parentOpen]);
  const value = {
    open,
    setOpen,
    snapPoints,
    snap: activeSnap ?? uncontrolledSnap,
    setSnap,
    modal,
    dismissible,
    titleId,
    descriptionId,
    setTitleId,
    setDescriptionId,
  };
  return (
    <SheetContext.Provider value={value}>
      {children}
    </SheetContext.Provider>
  );
}

// Events reach a sheet from the sheets stacked on it: through the DOM, or through React from a portal.
const fromStacked = (target: EventTarget, dialog: Element | null) =>
  ((target as Element).closest('dialog') ?? dialog) !== dialog;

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
  outline: 'none',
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

const timing = { duration: 350, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' };

export interface SheetContentProps extends HTMLAttributes<HTMLDivElement> {
  /** Class for the backdrop behind a modal sheet. Its opacity follows how far the sheet is open. */
  backdropClassName?: string;
  /**
   * Element to focus when the sheet opens. Pick one visible at the opening snap point: the sheet
   * does not scroll to it. Leave out to focus the sheet itself.
   */
  initialFocus?: RefObject<HTMLElement | null>;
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
  initialFocus,
  style,
  children,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  ...panelProps
}: SheetContentProps) {
  const { open, setOpen, snapPoints, snap, setSnap, modal, dismissible, titleId, descriptionId } =
    useSheetContext('Content');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const closingRef = useRef<Animation | undefined>(undefined);
  const markersRef = useRef<(HTMLDivElement | null)[]>([]);
  const [present, setPresent] = useState(open);
  // Read the latest values in DOM listeners without re-subscribing.
  const latest = useRef({ open, setOpen, dismissible, snap, setSnap });
  latest.current = { open, setOpen, dismissible, snap, setSnap };

  if (open && !present) setPresent(true);

  const behavior = (): ScrollBehavior =>
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

  // Scroll offset of the lowest open position, used for the backdrop progress.
  const firstOpenOffset = () => {
    const scroller = scrollerRef.current!;
    const marker = markersRef.current[0];
    return marker ? marker.offsetTop : scroller.scrollHeight - scroller.clientHeight;
  };

  // Open, or move to a new snap point: show the dialog if needed, then scroll to the snap point.
  useIsomorphicLayoutEffect(() => {
    const dialog = dialogRef.current;
    const scroller = scrollerRef.current;
    if (!open || !dialog || !scroller) return;
    const marker = markersRef.current[snap] ?? markersRef.current[0];
    const target = () => (marker ? marker.offsetTop : scroller.scrollHeight - scroller.clientHeight);
    // Reopened while closing: the dialog is still open, so scroll back up from where it is.
    closingRef.current?.cancel();
    if (!dialog.open) {
      // Focus the dialog itself, not its first button: on iOS, focusing a button that is still
      // below the screen scrolls the sheet to reveal it, so it opens at the wrong height.
      dialog.autofocus = true;
      returnFocusRef.current = document.activeElement as HTMLElement | null;
      if (modal) dialog.showModal();
      else dialog.show();
      if (document.activeElement !== dialog) dialog.focus({ preventScroll: true });
      // Jump straight to the snap point, then slide the scroller up from below with a
      // transform. Smooth-scrolling a scroller that has just appeared jumps on iOS, and it
      // can show the sheet at a stale height for a frame.
      scroller.scrollTop = target();
      // Only now is the element at its resting place, so focusing it has nothing to reveal.
      initialFocus?.current?.focus({ preventScroll: true });
      if (behavior() === 'smooth' && scroller.animate) {
        scroller.animate([{ transform: `translateY(${visibleHeight()}px)` }, { transform: 'none' }], timing);
        backdropRef.current?.animate([{ opacity: 0 }, {}], timing);
      }
      return;
    }
    const top = target();
    if (Math.abs(scroller.scrollTop - top) <= 1) return;
    const frame = requestAnimationFrame(() => scroller.scrollTo({ top, behavior: behavior() }));
    return () => cancelAnimationFrame(frame);
  }, [open, present, snap]);

  // Close: scroll down to the closed position; the settle handler then closes the dialog.
  // A sheet that is not dismissible cannot scroll below its first snap point, so it slides out.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (open || !present || !scroller) return;
    if (!dismissible) {
      if (behavior() !== 'smooth' || !scroller.animate) return finishClose();
      const out = { ...timing, fill: 'forwards' as const };
      const anim = scroller.animate([{ transform: 'none' }, { transform: `translateY(${visibleHeight()}px)` }], out);
      const fade = backdropRef.current?.animate([{}, { opacity: 0 }], out);
      anim.onfinish = finishClose;
      anim.oncancel = () => fade?.cancel();
      closingRef.current = anim;
    } else if (scroller.scrollTop <= 1) finishClose();
    else scroller.scrollTo({ top: 0, behavior: behavior() });
  }, [open, present]);

  // How much of the panel is on screen: the distance it slides in and out.
  const visibleHeight = () =>
    Math.max(0, dialogRef.current!.clientHeight - panelRef.current!.getBoundingClientRect().top);

  const finishClose = () => {
    dialogRef.current?.close();
    setPresent(false);
  };

  // The browser gives focus back on close, except when a sheet stacked on this one is still
  // sliding out: the page is inert until that one is gone too.
  useEffect(() => {
    if (!present && modal && document.activeElement === document.body) returnFocusRef.current?.focus({ preventScroll: true });
  }, [present]);

  // Track scrolling: update the progress variable and react when the scroll settles.
  useEffect(() => {
    const scroller = scrollerRef.current;
    const dialog = dialogRef.current;
    if (!present || !scroller || !dialog) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const hasScrollEnd = 'onscrollend' in window;

    const settle = () => {
      const { open, setOpen, dismissible, snap, setSnap } = latest.current;
      // A sheet that is not dismissible rests at its first snap point at scroll offset 0.
      const closed = dismissible && scroller.scrollTop <= 1;
      if (!open) {
        // Closing, but the user may have caught the sheet mid-way: finish the trip down.
        if (closed) finishClose();
        else if (dismissible) scroller.scrollTo({ top: 0, behavior: behavior() });
      } else if (closed) {
        setOpen(false);
      } else {
        // Report the snap point the user dragged to.
        const index = markersRef.current.findIndex(
          (m) => m && Math.abs(m.offsetTop - scroller.scrollTop) <= 1,
        );
        if (index >= 0 && index !== snap) setSnap(index);
      }
    };
    // Scroll offset where the sheet is fully open; past it, the user is scrolling the content.
    const fullyOpen = () => {
      const marker = markersRef.current[markersRef.current.length - 1];
      return marker ? marker.offsetTop : scroller.scrollHeight - scroller.clientHeight;
    };
    let free = false;
    const onScroll = () => {
      // A sheet that is not dismissible is always fully shown, so its backdrop stays put.
      if (latest.current.dismissible) {
        const progress = Math.min(1, scroller.scrollTop / (firstOpenOffset() || 1));
        dialog.style.setProperty('--barg-progress', String(progress));
      }
      // Turn snapping off while in the content, so long content scrolls freely.
      const inContent = scroller.scrollTop > fullyOpen() + 1;
      if (inContent !== free) {
        free = inContent;
        scroller.style.scrollSnapType = free ? 'none' : 'y mandatory';
      }
      // Off the bottom: close now instead of when the scroll settles, so a swipe on the page
      // right after a fast fling does not catch the closing sheet and pull it back up.
      if (latest.current.dismissible && scroller.scrollTop <= 1) return settle();
      if (!hasScrollEnd) {
        clearTimeout(timer);
        timer = setTimeout(settle, 120);
      }
    };
    // With no content past the fully open position, a drag up would only bounce the whole
    // sheet off the bottom of the screen: block it. Content that scrolls keeps its bounce.
    let lastY = 0;
    const onTouchStart = (e: TouchEvent) => {
      lastY = e.touches[0]!.clientY;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (fromStacked(e.target!, dialog)) return;
      const y = e.touches[0]!.clientY;
      const up = y < lastY;
      lastY = y;
      const panel = panelRef.current!;
      const max = scroller.scrollHeight - scroller.clientHeight;
      if (
        up &&
        e.cancelable &&
        scroller.scrollTop >= max - 1 &&
        max <= fullyOpen() + 1 &&
        panel.scrollHeight <= panel.clientHeight
      )
        e.preventDefault();
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    scroller.addEventListener('touchstart', onTouchStart, { passive: true });
    scroller.addEventListener('touchmove', onTouchMove, { passive: false });
    if (hasScrollEnd) scroller.addEventListener('scrollend', settle);
    return () => {
      clearTimeout(timer);
      scroller.removeEventListener('scroll', onScroll);
      scroller.removeEventListener('touchstart', onTouchStart);
      scroller.removeEventListener('touchmove', onTouchMove);
      scroller.removeEventListener('scrollend', settle);
    };
  }, [present]);

  if (!present) return null;

  const dismiss = () => {
    if (dismissible) setOpen(false);
  };
  const state = open ? 'open' : 'closed';
  const top = snapPoints?.length ? toLength(Math.max(...snapPoints)) : undefined;
  // Without dismissal the scroll range starts at the first snap point, so a drag down
  // stops there with the browser's own overscroll bounce instead of leaving the screen.
  const shift = dismissible || !snapPoints?.length ? '0px' : toLength(snapPoints[0]!);
  // Snap points: rows for the scroll room below the top snap point, the gap above the panel
  // when fully open, and the panel. No snap points: the panel sits at the bottom.
  const layout: CSSProperties = top
    ? { display: 'grid', gridTemplateColumns: '100%', gridTemplateRows: `calc(${top} - ${shift}) calc(100% - ${top}) ${top} auto` }
    : dismissible
      ? {}
      : { display: 'flex', flexDirection: 'column' };
  const panel = (
    <div
      ref={panelRef}
      data-barg-panel=""
      data-state={state}
      data-snap={snapPoints ? snap : undefined}
      {...panelProps}
      style={{
        position: 'relative',
        boxSizing: 'border-box',
        pointerEvents: 'auto',
        ...(top
          ? { minHeight: '100%' }
          : { maxHeight: '100%', overflowY: 'auto', flexShrink: 0, scrollSnapAlign: 'end' }),
        ...style,
      }}
    >
      <ParentOpenContext.Provider value={open}>{children}</ParentOpenContext.Provider>
    </div>
  );

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy ?? (ariaLabel ? undefined : titleId)}
      aria-describedby={ariaDescribedBy ?? descriptionId}
      data-barg-sheet=""
      data-state={state}
      style={{ ...dialogStyle, ['--barg-progress' as string]: dismissible ? 0 : 1, pointerEvents: modal ? undefined : 'none' }}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        // Escape on a modal dialog: animate out instead of the instant native close.
        e.preventDefault();
        dismiss();
      }}
      onKeyDown={(e) => {
        if (!modal && e.key === 'Escape' && !fromStacked(e.target, e.currentTarget)) dismiss();
      }}
      onClose={(e) => {
        // Chrome skips `cancel` on a second Escape with no click in between and closes the dialog itself.
        if (e.target !== e.currentTarget || !open) return;
        if (modal && !dismissible) return e.currentTarget.showModal();
        setPresent(false);
        setOpen(false);
      }}
    >
      {modal && (
        <div
          ref={backdropRef}
          className={backdropClassName}
          data-barg-backdrop=""
          data-state={state}
          style={{ ...fill, opacity: 'var(--barg-progress)' }}
        />
      )}
      <div
        ref={scrollerRef}
        style={{ ...scrollerStyle, ...layout }}
        onClick={(e) => {
          if (!panelRef.current!.contains(e.target as Node) && !fromStacked(e.target, dialogRef.current)) dismiss();
        }}
      >
        <div style={top ? { scrollSnapAlign: 'start' } : dismissible ? { height: '100%', scrollSnapAlign: 'start' } : { flex: '1 0 0' }} />
        {snapPoints?.map((s, i) => (
          <div
            key={i}
            ref={(el) => {
              markersRef.current[i] = el;
            }}
            aria-hidden
            style={{
              position: 'absolute',
              top: `calc(${toLength(s)} - ${shift})`,
              height: 1,
              width: 1,
              scrollSnapAlign: 'start',
            }}
          />
        ))}
        {/* With snap points, the gap above the panel and the panel form one snap area. When the
            content is taller than the top snap point, that area is taller than the screen, so a
            drag goes on into the content in the same gesture: there is no inner scroller. */}
        {top && <div style={{ gridRow: '2 / 5', gridColumn: 1, scrollSnapAlign: 'start', pointerEvents: 'none' }} />}
        {top ? <div style={{ gridRow: '3 / 5', gridColumn: 1 }}>{panel}</div> : panel}
      </div>
    </dialog>
  );
}

/** Opens the sheet. A `<button>` that takes all button props. */
function Trigger({ onClick, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { open, setOpen } = useSheetContext('Trigger');
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-expanded={open}
      data-state={open ? 'open' : 'closed'}
      {...props}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) setOpen(true);
      }}
    />
  );
}

/** Closes the sheet. A `<button>` that takes all button props. */
function Close({ onClick, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { setOpen } = useSheetContext('Close');
  return (
    <button
      type="button"
      {...props}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) setOpen(false);
      }}
    />
  );
}

function useLabel(part: 'Title' | 'Description', id: string | undefined) {
  const ctx = useSheetContext(part);
  const generated = useId();
  const resolved = id ?? generated;
  const set = part === 'Title' ? ctx.setTitleId : ctx.setDescriptionId;
  useIsomorphicLayoutEffect(() => {
    set(resolved);
    return () => set(undefined);
  }, [resolved]);
  return resolved;
}

/** Names the sheet for assistive technology. Renders an `<h2>`. */
function Title({ id, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return <h2 id={useLabel('Title', id)} {...props} />;
}

/** Describes the sheet for assistive technology. Renders a `<p>`. */
function Description({ id, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p id={useLabel('Description', id)} {...props} />;
}

/**
 * A drag handle that also works without a pointer: activating it moves to the next snap point
 * (wrapping to the first), and the arrow keys move up and down between snap points.
 * Dragging works anywhere on the sheet; the handle is the visible and keyboard affordance.
 */
function Handle({ onClick, onKeyDown, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { snapPoints, snap, setSnap } = useSheetContext('Handle');
  const count = snapPoints?.length ?? 0;
  const move = (index: number) => {
    if (count > 1) setSnap(Math.max(0, Math.min(count - 1, index)));
  };
  return (
    <button
      type="button"
      aria-label="Resize sheet"
      data-barg-handle=""
      {...props}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented && count > 1) setSnap((snap + 1) % count);
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented) return;
        if (e.key === 'ArrowUp') move(snap + 1);
        else if (e.key === 'ArrowDown') move(snap - 1);
        else return;
        e.preventDefault();
      }}
    />
  );
}

export { Root, Trigger, Content, Handle, Title, Description, Close };
