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

/**
 * A snap point: a number up to 1 is a fraction of the viewport height (width for a left or right
 * sheet), a larger number is pixels.
 */
export type SnapPoint = number;

/** The screen edge a sheet is attached to. */
export type SheetSide = 'bottom' | 'top' | 'left' | 'right';

/**
 * What asked the sheet to open or close. `'close'` is `Sheet.Close` or a `<form method="dialog">`,
 * `'escape'` includes the Android back gesture, and `'parent'` is the sheet this one is stacked on closing.
 */
export type SheetOpenChangeReason = 'trigger' | 'swipe' | 'close' | 'drag' | 'escape' | 'backdrop' | 'parent';

// Per side: the edge a closed sheet's scroll starts from, and the arrow keys that grow and shrink it.
const sides = {
  bottom: ['top', 'ArrowUp', 'ArrowDown'],
  top: ['bottom', 'ArrowDown', 'ArrowUp'],
  left: ['right', 'ArrowRight', 'ArrowLeft'],
  right: ['left', 'ArrowLeft', 'ArrowRight'],
} as const;

interface SheetContextValue {
  open: boolean;
  setOpen: (open: boolean, reason: SheetOpenChangeReason) => void;
  side: SheetSide;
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
  /** Called when the user opens or closes the sheet, with what they used. */
  onOpenChange?: (open: boolean, reason: SheetOpenChangeReason) => void;
  /** The screen edge the sheet opens from. Default `'bottom'`. */
  side?: SheetSide;
  /** Sizes the sheet rests at, smallest first. Leave out to size the sheet to its content. */
  snapPoints?: SnapPoint[];
  /** Index into `snapPoints` the sheet opens at. Default 0. */
  defaultSnap?: number;
  /** Controlled index of the snap point the sheet rests at. */
  activeSnap?: number;
  /** Called when the sheet comes to rest at another snap point, by drag or by `Sheet.Handle`. */
  onSnapChange?: (index: number) => void;
  /** Modal sheets trap focus, make the page inert and show a backdrop. Default true. */
  modal?: boolean;
  /** Whether dragging the sheet away, Escape and backdrop clicks close the sheet. Default true. */
  dismissible?: boolean;
  children?: ReactNode;
}

function Root({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  side = 'bottom',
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
  const setOpen = (next: boolean, reason: SheetOpenChangeReason) => {
    if (next === open) return;
    if (openProp === undefined) setUncontrolled(next);
    // An uncontrolled sheet opens at its default snap point each time.
    if (next && activeSnap === undefined) setUncontrolledSnap(defaultSnap);
    onOpenChange?.(next, reason);
  };
  const setSnap = (index: number) => {
    if (activeSnap === undefined) setUncontrolledSnap(index);
    onSnapChange?.(index);
  };
  // A sheet inside another sheet's content closes along with it.
  const parentOpen = useContext(ParentOpenContext);
  useEffect(() => {
    if (!parentOpen) setOpen(false, 'parent');
  }, [parentOpen]);
  const value = {
    open,
    setOpen,
    side,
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
  overscrollBehavior: 'contain',
  scrollbarWidth: 'none',
};

const snapType = (horizontal: boolean) => `${horizontal ? 'x' : 'y'} mandatory`;

interface Axis {
  horizontal: boolean;
  reverse: boolean;
}

const fill: CSSProperties = { position: 'absolute', inset: 0 };

const pageProgress = '--barg-page-progress';

const timing = { duration: 350, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' };

export interface SheetContentProps extends HTMLAttributes<HTMLDivElement> {
  /** Class for the backdrop behind a modal sheet. Its opacity follows how far the sheet is open. */
  backdropClassName?: string;
  /**
   * Element to focus when the sheet opens. Pick one visible at the opening snap point: the sheet
   * does not scroll to it. Leave out to focus the sheet itself.
   */
  initialFocus?: RefObject<HTMLElement | null>;
  /**
   * An element behind the sheet, such as the page's wrapper. While the sheet is there, its
   * `--barg-page-progress` CSS variable goes from 0 (closed) to 1 (open) along with the sheet, and
   * it has `data-barg-page` and its transform origin is the middle of the screen.
   */
  pageRef?: RefObject<HTMLElement | null>;
}

/**
 * The sheet itself. Props go to the visible panel; `aria-label`, `aria-labelledby` and
 * `aria-describedby` go to the underlying `<dialog>`.
 *
 * The sheet is a full-screen scroll container: a spacer one viewport tall, then the panel.
 * Scrolling the container moves the panel, so dragging, flinging and momentum are native
 * scrolling, and CSS scroll snap does the resting. Scrolling back to the top closes it.
 * Other sides turn that around: the panel comes before the spacer, or beside it. Offsets in the
 * code count from the closed position, whatever the side.
 */
function Content({
  backdropClassName,
  initialFocus,
  pageRef,
  style,
  children,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  ...panelProps
}: SheetContentProps) {
  const { open, setOpen, side, snapPoints, snap, setSnap, modal, dismissible, titleId, descriptionId } =
    useSheetContext('Content');
  const horizontal = side === 'left' || side === 'right';
  // Top and left sheets are laid out in reverse, so they open towards negative scroll offsets.
  const reverse = side === 'top' || side === 'left';
  const dialogRef = useRef<HTMLDialogElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const closingRef = useRef<Animation | undefined>(undefined);
  // Set when Chrome is about to close the dialog itself because of Escape.
  const escapedRef = useRef(false);
  // Set while a move to another snap point is waiting for its frame.
  const frameRef = useRef(0);
  const markersRef = useRef<(HTMLDivElement | null)[]>([]);
  const [present, setPresent] = useState(open);
  // Counts the times the sheet was dragged away, to bring it back if the app keeps it open.
  const [away, setAway] = useState(0);
  // Read the latest values in DOM listeners without re-subscribing.
  const latest = useRef({} as Pick<SheetContextValue, 'open' | 'setOpen' | 'dismissible' | 'snap' | 'setSnap'> & Axis);
  latest.current = { open, setOpen, dismissible, snap, setSnap, horizontal, reverse };

  if (open && !present) setPresent(true);

  const behavior = (): ScrollBehavior =>
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

  // Read and write the scroll offset of either axis, counted from the closed position.
  const offset = () => {
    const { horizontal, reverse } = latest.current;
    const value = scrollerRef.current![horizontal ? 'scrollLeft' : 'scrollTop'];
    return reverse ? -value : value;
  };
  const scrollTo = (to: number, behavior?: ScrollBehavior) => {
    const { horizontal, reverse } = latest.current;
    scrollerRef.current!.scrollTo({ [horizontal ? 'left' : 'top']: reverse ? -to : to, behavior });
  };
  const viewport = () => scrollerRef.current![latest.current.horizontal ? 'clientWidth' : 'clientHeight'];
  // Offset of a snap point's marker, or of the end of the scroll range without one.
  const offsetOf = (marker?: HTMLElement | null) => {
    const { horizontal, reverse } = latest.current;
    if (!marker) return scrollerRef.current![horizontal ? 'scrollWidth' : 'scrollHeight'] - viewport();
    const start = marker[horizontal ? 'offsetLeft' : 'offsetTop'];
    // In a reversed layout the marker, 1px long, is placed from the far edge.
    return reverse ? viewport() - 1 - start : start;
  };
  const target = () => offsetOf(markersRef.current[snap] ?? markersRef.current[0]);

  // Side sheets fix the scroller's direction so left and right mean the same on RTL pages: give
  // the panel the page's direction back. If `side` changes while open, go straight to the snap
  // point on the new axis, before the browser reports a scroll offset of 0, which would close it.
  useIsomorphicLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (horizontal) panelRef.current!.dir ||= getComputedStyle(dialog).direction;
    if (open && dialog.open) scrollTo(target());
  }, [present, side]);

  // Open, or move to a new snap point: show the dialog if needed, then scroll to the snap point.
  useIsomorphicLayoutEffect(() => {
    const dialog = dialogRef.current;
    const scroller = scrollerRef.current;
    if (!open || !dialog || !scroller) return;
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
      scrollTo(target());
      // Only now is the element at its resting place, so focusing it has nothing to reveal.
      initialFocus?.current?.focus({ preventScroll: true });
      if (behavior() === 'smooth' && scroller.animate) {
        scroller.animate([{ transform: offScreen() }, { transform: 'none' }], timing);
        backdropRef.current?.animate([{ opacity: 0 }, {}], timing);
        animatePage([{ [pageProgress]: 0 }, {}]);
      }
      return;
    }
    const to = target();
    if (Math.abs(offset() - to) <= 1) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      scrollTo(to, behavior());
    });
    return () => {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    };
  }, [open, present, snap, away]);

  // Close: scroll down to the closed position; the settle handler then closes the dialog.
  // A sheet that is not dismissible cannot scroll below its first snap point, so it slides out.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (open || !present || !scroller) return;
    if (!dismissible) {
      if (behavior() !== 'smooth' || !scroller.animate) return finishClose();
      const out = { ...timing, fill: 'forwards' as const };
      const anim = scroller.animate([{ transform: 'none' }, { transform: offScreen() }], out);
      const fade = backdropRef.current?.animate([{}, { opacity: 0 }], out);
      const pageOut = animatePage([{}, { [pageProgress]: 0 }]);
      anim.onfinish = finishClose;
      anim.oncancel = () => {
        fade?.cancel();
        pageOut?.cancel();
      };
      closingRef.current = anim;
    } else if (offset() <= 1) finishClose();
    else scrollTo(0, behavior());
  }, [open, present]);

  // Registering the variable lets the browser animate it, and not inheriting it saves restyling
  // the whole page on every frame. Browsers that cannot register it skip the animation.
  const animatePage = (keyframes: Keyframe[]) => {
    if (!pageRef?.current || !window.CSS?.registerProperty) return;
    try {
      CSS.registerProperty({ name: pageProgress, syntax: '<number>', inherits: false, initialValue: '0' });
    } catch {
      // Already registered.
    }
    return pageRef.current.animate(keyframes, timing);
  };

  // The transform that moves the visible part of the panel off its edge of the screen.
  const offScreen = () =>
    `translate${horizontal ? 'X' : 'Y'}(${(reverse ? 0 : viewport()) - panelRef.current!.getBoundingClientRect()[sides[side][0]]}px)`;

  const finishClose = () => {
    // Now rather than after the render, which can be a frame late.
    pageRef?.current?.style.removeProperty(pageProgress);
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
    // Set from asking the app to close until the sheet rests on screen again, to ask once per drag.
    let asked = false;

    const page = pageRef?.current;
    const paint = () => {
      const { dismissible } = latest.current;
      // One pixel of slack: scroll sizes are rounded, so a full scroll can end just short of them.
      // A sheet that is not dismissible is always fully shown, so its backdrop stays put.
      const progress = dismissible ? Math.min(1, (offset() + 1) / (offsetOf(markersRef.current[0]) || 1)) : 1;
      dialog.style.setProperty('--barg-progress', String(progress));
      page?.style.setProperty(pageProgress, String(progress));
    };
    if (page) {
      page.dataset.bargPage = '';
      page.style.transformOrigin = `50% ${innerHeight / 2 - page.getBoundingClientRect().top}px`;
      paint();
    }

    const settle = () => {
      const { open, setOpen, dismissible, snap, setSnap } = latest.current;
      // A sheet that is not dismissible rests at its first snap point at scroll offset 0.
      const closed = dismissible && offset() <= 1;
      if (!open) {
        // Closing, but the user may have caught the sheet mid-way: finish the trip down.
        if (closed) finishClose();
        else if (dismissible) scrollTo(0, behavior());
      } else if (closed) {
        if (!asked) setOpen(false, 'drag');
        asked = true;
        // Rendered together with the app's answer: if that is to stay open, the sheet scrolls back.
        setAway((n) => n + 1);
      } else {
        asked = false;
        // Report the snap point the user dragged to. If a move is about to start, this is the end
        // of the scroll before it: reporting it would cancel the move.
        const index = markersRef.current.findIndex((m) => m && Math.abs(offsetOf(m) - offset()) <= 1);
        if (index >= 0 && index !== snap && !frameRef.current) setSnap(index);
      }
    };
    // Scroll offset where the sheet is fully open; past it, the user is scrolling the content.
    const fullyOpen = () => offsetOf(markersRef.current[markersRef.current.length - 1]);
    let free = false;
    const onScroll = () => {
      paint();
      // Turn snapping off while in the content, so long content scrolls freely.
      const inContent = offset() > fullyOpen() + 1;
      if (inContent !== free) {
        free = inContent;
        scroller.style.scrollSnapType = free ? 'none' : snapType(latest.current.horizontal);
      }
      // Off the bottom: close now instead of when the scroll settles, so a swipe on the page
      // right after a fast fling does not catch the closing sheet and pull it back up.
      if (latest.current.dismissible && offset() <= 1 && !asked) return settle();
      if (!hasScrollEnd) {
        clearTimeout(timer);
        timer = setTimeout(settle, 120);
      }
    };
    // With no content past the fully open position, a drag up would only bounce the whole
    // sheet off the bottom of the screen: block it. Content that scrolls keeps its bounce.
    // Other sides turn the bounce off in CSS instead.
    // Phones lay the on-screen keyboard over the page. While a field in the sheet has it open, fit
    // the scroller to the part of the screen above it: snap points and sticky parts then follow.
    const visual = window.visualViewport;
    let height = '';
    const onKeyboard = (e: Event) => {
      const { scale, height: visible, offsetTop } = visual!;
      const field = document.activeElement!;
      // Less than 60px is a browser toolbar. Pinch zoom shrinks the visual viewport too.
      const up = scale === 1 && innerHeight - visible > 60 && field.closest('dialog') === dialog;
      const next = up ? `${visible}px` : '';
      scroller.style.top = up ? `${offsetTop}px` : '';
      const resized = next !== height;
      if (resized) {
        // Stay at the snap point, or as far into the content as before.
        const past = offset() - fullyOpen();
        height = next;
        scroller.style.height = next || '100%';
        const { open, snap } = latest.current;
        if (open) scrollTo(past > 1 ? past + fullyOpen() : offsetOf(markersRef.current[snap] ?? markersRef.current[0]));
      }
      if (!up || field === dialog || !(resized || e.type === 'focusin')) return;
      // Center the field if it is under the keyboard, or close to it, where sticky buttons may be.
      const box = field.getBoundingClientRect();
      const area = scroller.getBoundingClientRect();
      const above = box.top - area.top - 16;
      if (above >= 0 && box.bottom <= area.bottom - area.height / 4) return;
      const by = Math.min(above, box.top + box.height / 2 - area.top - area.height / 2);
      if (getComputedStyle(panelRef.current!).overflowY !== 'visible') return panelRef.current!.scrollBy({ top: by, behavior: behavior() });
      const to = offset() + by;
      const rest = markersRef.current.map(offsetOf).find((o) => o >= to);
      if (rest !== undefined) return scrollTo(rest, behavior());
      // Into the content: snapping would pull it back, and it is only off from there on.
      scroller.style.scrollSnapType = 'none';
      free = true;
      scrollTo(to);
    };
    // Without snap points the sheet is as large as its content. When that changes, slide from the
    // old size to the new one. Only a transform moves, on top of any slide that is still going.
    const size = () => panelRef.current![latest.current.horizontal ? 'offsetWidth' : 'offsetHeight'];
    let shown = size();
    let area = viewport();
    const onResize = () => {
      const panel = panelRef.current!;
      const { open, dismissible, horizontal, reverse } = latest.current;
      const was = shown;
      const by = (shown = size()) - was;
      const rotated = area !== (area = viewport());
      if (
        !by ||
        !open ||
        // The room for the sheet changed, not its content.
        rotated ||
        markersRef.current[0] ||
        // Dragged part of the way out: the visible edge stays where the finger has it.
        (dismissible && offset() < Math.min(was, shown) - 1) ||
        behavior() !== 'smooth' ||
        !scroller.animate ||
        // The app animates the size itself.
        panel.getAnimations({ subtree: true }).some((a) => /height|width/.test((a as CSSTransition).transitionProperty))
      )
        return;
      const slide = (from: number, to: number) =>
        scroller.animate(
          [from, to].map((d) => ({ transform: `translate${horizontal ? 'X' : 'Y'}(${reverse ? -d : d}px)` })),
          { ...timing, composite: 'add' },
        );
      if (by > 0) slide(by, 0);
      else {
        // Keep the old size until the sheet has moved down, or there would be a gap at its edge.
        observer!.unobserve(panel);
        const min = `${was}px`;
        panel.animate({ [horizontal ? 'minWidth' : 'minHeight']: [min, min] }, timing).onfinish = () => observer!.observe(panel);
        slide(0, -by);
      }
      scrollTo(offsetOf());
    };
    const observer = window.ResizeObserver && new ResizeObserver(onResize);
    observer?.observe(panelRef.current!);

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
        !latest.current.horizontal &&
        !latest.current.reverse &&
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
    if (visual) dialog.addEventListener('focusin', onKeyboard);
    visual?.addEventListener('resize', onKeyboard);
    visual?.addEventListener('scroll', onKeyboard);
    return () => {
      clearTimeout(timer);
      observer?.disconnect();
      page?.style.removeProperty(pageProgress);
      page?.style.removeProperty('transform-origin');
      page?.removeAttribute('data-barg-page');
      scroller.removeEventListener('scroll', onScroll);
      scroller.removeEventListener('touchstart', onTouchStart);
      scroller.removeEventListener('touchmove', onTouchMove);
      scroller.removeEventListener('scrollend', settle);
      visual?.removeEventListener('resize', onKeyboard);
      visual?.removeEventListener('scroll', onKeyboard);
    };
  }, [present]);

  if (!present) return null;

  const dismiss = (reason: SheetOpenChangeReason) => {
    if (dismissible) setOpen(false, reason);
  };
  const state = open ? 'open' : 'closed';
  const top = snapPoints?.length ? toLength(Math.max(...snapPoints)) : undefined;
  // Without dismissal the scroll range starts at the first snap point, so a drag down
  // stops there with the browser's own overscroll bounce instead of leaving the screen.
  const shift = dismissible || !snapPoints?.length ? '0px' : toLength(snapPoints[0]!);
  const bottom = side === 'bottom';
  const start = reverse ? 'end' : 'start';
  const grid = bottom && top;
  // Bottom sheet with snap points: rows for the scroll room below the top snap point, the gap above
  // the panel when fully open, and the panel. No snap points: the panel sits at the bottom.
  // Other sides: a spacer and the panel in a row or column, reversed for top and left.
  const layout: CSSProperties = !bottom
    ? {
        display: 'flex',
        flexDirection: `${horizontal ? 'row' : 'column'}${reverse ? '-reverse' : ''}`,
        direction: horizontal ? 'ltr' : undefined,
        overscrollBehavior: 'none',
      }
    : top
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
        ...(grid
          ? { minHeight: '100%' }
          : {
              maxHeight: '100%',
              maxWidth: '100%',
              overflowY: 'auto',
              flexShrink: 0,
              flexBasis: top,
              scrollSnapAlign: reverse ? 'start' : 'end',
            }),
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
        // If Chrome does not allow that, `onClose` comes next and asks.
        if (e.cancelable) dismiss('escape');
        else escapedRef.current = true;
      }}
      onKeyDown={(e) => {
        if (!modal && e.key === 'Escape' && !fromStacked(e.target, e.currentTarget)) dismiss('escape');
      }}
      onClose={(e) => {
        // Chrome skips `cancel` on a second Escape with no click in between and closes the dialog itself.
        if (e.target !== e.currentTarget || !open) return;
        // Show it again: the app may keep the sheet open, and if not it animates out.
        if (modal) e.currentTarget.showModal();
        else e.currentTarget.show();
        if (dismissible || !modal) setOpen(false, escapedRef.current ? 'escape' : 'close');
        escapedRef.current = false;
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
        style={{
          ...scrollerStyle,
          overflowX: horizontal ? 'auto' : undefined,
          overflowY: horizontal ? 'hidden' : 'auto',
          scrollSnapType: snapType(horizontal),
          ...layout,
        }}
        onClick={(e) => {
          if (!panelRef.current!.contains(e.target as Node) && !fromStacked(e.target, dialogRef.current)) dismiss('backdrop');
        }}
      >
        <div
          style={
            grid
              ? { scrollSnapAlign: start }
              : dismissible || top
                ? { [bottom ? 'height' : 'flex']: bottom ? '100%' : `0 0 calc(100% - ${shift})`, scrollSnapAlign: start }
                : { flex: '1 0 0' }
          }
        />
        {snapPoints?.map((s, i) => (
          <div
            key={i}
            ref={(el) => {
              markersRef.current[i] = el;
            }}
            aria-hidden
            style={{
              position: 'absolute',
              [sides[side][0]]: `calc(${toLength(s)} - ${shift})`,
              height: 1,
              width: 1,
              scrollSnapAlign: start,
            }}
          />
        ))}
        {/* With snap points, the gap above the panel and the panel form one snap area. When the
            content is taller than the top snap point, that area is taller than the screen, so a
            drag goes on into the content in the same gesture: there is no inner scroller. */}
        {grid && <div style={{ gridRow: '2 / 5', gridColumn: 1, scrollSnapAlign: 'start', pointerEvents: 'none' }} />}
        {/* The wrapper is always there, so changing `side` while open keeps the content's state. */}
        <div style={grid ? { gridRow: '3 / 5', gridColumn: 1 } : { display: 'contents' }}>{panel}</div>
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
        if (!e.defaultPrevented) setOpen(true, 'trigger');
      }}
    />
  );
}

/**
 * An invisible strip along the sheet's screen edge: a swipe from it into the screen opens the sheet.
 * It takes taps from what is under it, so keep it thin. Set `width` or `height` to change that.
 */
function SwipeArea({ style, onPointerDown, onPointerMove, ...props }: HTMLAttributes<HTMLDivElement>) {
  const { side, setOpen } = useSheetContext('SwipeArea');
  const start = useRef<[number, number] | null>(null);
  const horizontal = side === 'left' || side === 'right';
  return (
    <div
      aria-hidden
      data-barg-swipe-area=""
      {...props}
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        [sides[side][0]]: 'auto',
        [horizontal ? 'width' : 'height']: 20,
        // The browser keeps scrolling along the edge; swipes away from it come here.
        touchAction: horizontal ? 'pan-y' : 'pan-x',
        ...style,
      }}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        start.current = e.pointerType === 'mouse' ? null : [e.clientX, e.clientY];
      }}
      onPointerMove={(e) => {
        onPointerMove?.(e);
        if (!start.current || !e.buttons) return;
        const x = e.clientX - start.current[0];
        const y = e.clientY - start.current[1];
        const inward = (horizontal ? x : y) * (side === 'left' || side === 'top' ? 1 : -1);
        if (inward < 24 || inward < Math.abs(horizontal ? y : x)) return;
        start.current = null;
        setOpen(true, 'swipe');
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
        if (!e.defaultPrevented) setOpen(false, 'close');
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
 * (wrapping to the first), and the arrow keys that point along the sheet grow and shrink it.
 * Dragging works anywhere on the sheet; the handle is the visible and keyboard affordance.
 */
function Handle({ onClick, onKeyDown, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { side, snapPoints, snap, setSnap } = useSheetContext('Handle');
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
        if (e.key === sides[side][1]) move(snap + 1);
        else if (e.key === sides[side][2]) move(snap - 1);
        else return;
        e.preventDefault();
      }}
    />
  );
}

export { Root, Trigger, SwipeArea, Content, Handle, Title, Description, Close };
