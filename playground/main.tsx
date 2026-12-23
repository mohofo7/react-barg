import { useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import * as Sheet from '../src';
import type { SheetRootProps, SheetSide } from '../src';

function Demo({ label, ...props }: Omit<SheetRootProps, 'open' | 'onOpenChange'> & { label: string }) {
  const [snap, setSnap] = useState<number>();
  return (
    <Sheet.Root {...props} onSnapChange={setSnap}>
      <Sheet.Trigger>{label}</Sheet.Trigger>
      <Sheet.Content className="panel" backdropClassName="backdrop">
        <Sheet.Handle className="handle" />
        <Sheet.Title>{label}</Sheet.Title>
        <Sheet.Description>Drag down, press Escape or tap outside to close.</Sheet.Description>
        <output data-testid="snap">{snap ?? 'none'}</output>
        <Sheet.Close>Close</Sheet.Close>
        {Array.from({ length: 30 }, (_, i) => (
          <p key={i}>Row {i + 1}</p>
        ))}
      </Sheet.Content>
    </Sheet.Root>
  );
}

function Controlled() {
  const [open, setOpen] = useState(false);
  const [snap, setSnap] = useState(1);
  return (
    <Sheet.Root open={open} onOpenChange={setOpen} snapPoints={[0.3, 0.6, 0.9]} activeSnap={snap} onSnapChange={setSnap}>
      <button onClick={() => setOpen(true)}>Controlled</button>
      <Sheet.Content className="panel" backdropClassName="backdrop" aria-label="Controlled">
        <button onClick={() => setSnap(2)}>Expand</button>
      </Sheet.Content>
    </Sheet.Root>
  );
}

/** Ignores every request to close, like an app with unsaved changes. */
function Refuses({ label, ...props }: SheetRootProps & { label: string }) {
  const [open, setOpen] = useState(false);
  const [requests, setRequests] = useState(0);
  const [reason, setReason] = useState('');
  return (
    <Sheet.Root
      {...props}
      open={open}
      onOpenChange={(next, reason) => {
        if (next) return setOpen(true);
        setRequests((n) => n + 1);
        setReason(reason);
      }}
    >
      <Sheet.Trigger>{label}</Sheet.Trigger>
      <Sheet.Content className="panel" backdropClassName="backdrop" aria-label={label}>
        <output data-testid="requests">{requests}</output> <output data-testid="reason">{reason}</output>
        <button onClick={() => setOpen(false)}>Discard</button>
      </Sheet.Content>
    </Sheet.Root>
  );
}

function Stacked({ label, portal, inner, ...outer }: SheetRootProps & { label: string; portal?: boolean; inner?: SheetRootProps }) {
  const [open, setOpen] = useState(false);
  const second = (
    <Sheet.Content className="panel" backdropClassName="backdrop">
      <Sheet.Title>Second</Sheet.Title>
      <Sheet.Close>Back</Sheet.Close>
      <button onClick={() => setOpen(false)}>Close all</button>
    </Sheet.Content>
  );
  return (
    <Sheet.Root {...outer} open={open} onOpenChange={setOpen}>
      <Sheet.Trigger>{label}</Sheet.Trigger>
      <Sheet.Content className="panel" backdropClassName="backdrop">
        <Sheet.Title>First</Sheet.Title>
        <Sheet.Root {...inner}>
          <Sheet.Trigger>Open second</Sheet.Trigger>
          {portal ? createPortal(second, document.body) : second}
        </Sheet.Root>
      </Sheet.Content>
    </Sheet.Root>
  );
}

function SwitchSide() {
  const [side, setSide] = useState<SheetSide>('bottom');
  return (
    <Sheet.Root side={side} snapPoints={side === 'bottom' ? [0.4, 0.9] : undefined} onOpenChange={(open) => open && setSide('bottom')}>
      <Sheet.Trigger>Switch side</Sheet.Trigger>
      <Sheet.Content className="panel" backdropClassName="backdrop" aria-label="Switch side">
        <input aria-label="Note" />
        {(['bottom', 'top', 'left', 'right'] as const).map((s) => (
          <button key={s} onClick={() => setSide(s)}>
            To {s}
          </button>
        ))}
      </Sheet.Content>
    </Sheet.Root>
  );
}

function InitialFocus() {
  const input = useRef<HTMLInputElement>(null);
  return (
    <Sheet.Root snapPoints={[0.5, 0.9]}>
      <Sheet.Trigger>Initial focus</Sheet.Trigger>
      <Sheet.Content className="panel" backdropClassName="backdrop" aria-label="Initial focus" initialFocus={input}>
        <Sheet.Close>Close</Sheet.Close>
        <input ref={input} aria-label="Search" />
      </Sheet.Content>
    </Sheet.Root>
  );
}

function Form({ label, ...props }: SheetRootProps & { label: string }) {
  return (
    <Sheet.Root {...props}>
      <Sheet.Trigger>{label}</Sheet.Trigger>
      <Sheet.Content className="panel" backdropClassName="backdrop" aria-label={label}>
        {Array.from({ length: 12 }, (_, i) => (
          <p key={i}>
            <input aria-label={`Field ${i + 1}`} placeholder={`Field ${i + 1}`} style={{ font: '16px sans-serif' }} />
          </p>
        ))}
        <div style={{ position: 'sticky', bottom: 0, background: '#fff' }}>
          <Sheet.Close>Save</Sheet.Close>
        </div>
      </Sheet.Content>
    </Sheet.Root>
  );
}

function Reasons() {
  const [open, setOpen] = useState(false);
  const [reasons, setReasons] = useState<string[]>([]);
  const [inner, setInner] = useState<string[]>([]);
  return (
    <>
      <output data-testid="reasons">{reasons.join(' ')}</output> <output data-testid="inner-reasons">{inner.join(' ')}</output>
      <Sheet.Root
        open={open}
        onOpenChange={(next, reason) => {
          setOpen(next);
          setReasons((r) => [...r, reason]);
        }}
      >
        <Sheet.Trigger>Reasons</Sheet.Trigger>
        <Sheet.Content className="panel" backdropClassName="backdrop" aria-label="Reasons">
          <Sheet.Close>Done</Sheet.Close>
          <form method="dialog">
            <button>Submit</button>
          </form>
          <Sheet.Root onOpenChange={(_, reason) => setInner((r) => [...r, reason])}>
            <Sheet.Trigger>Open inner</Sheet.Trigger>
            <Sheet.Content className="panel" aria-label="Inner">
              <button onClick={() => setOpen(false)}>Close outer</button>
            </Sheet.Content>
          </Sheet.Root>
        </Sheet.Content>
      </Sheet.Root>
    </>
  );
}

function PageEffect({ label, pageRef, ...props }: SheetRootProps & { label: string; pageRef: RefObject<HTMLElement | null> }) {
  const [mounted, setMounted] = useState(true);
  if (!mounted) return null;
  return (
    <Sheet.Root {...props}>
      <Sheet.Trigger>{label}</Sheet.Trigger>
      <Sheet.Content className="panel" backdropClassName="backdrop" aria-label={label} pageRef={pageRef}>
        <Sheet.Close>Close</Sheet.Close>
        <button onClick={() => setMounted(false)}>Unmount</button>
      </Sheet.Content>
    </Sheet.Root>
  );
}

function Resizes({ side }: { side: SheetSide }) {
  const [size, setSize] = useState(120);
  const horizontal = side === 'left' || side === 'right';
  return (
    <Sheet.Root side={side}>
      <Sheet.Trigger>Resizes, {side}</Sheet.Trigger>
      <Sheet.Content className="panel" backdropClassName="backdrop" aria-label="Resizes">
        <button onClick={() => setSize((s) => s + 120)}>More</button>
        <button onClick={() => setSize((s) => s - 120)}>Less</button>
        <div data-testid="filler" style={{ [horizontal ? 'width' : 'height']: size, background: '#cde' }} />
      </Sheet.Content>
    </Sheet.Root>
  );
}

/** Its area covers an edge of the page, so it is only there with `?swipe=<side>` in the address. */
function Swipe({ side }: { side: SheetSide }) {
  const [reason, setReason] = useState('');
  return (
    <Sheet.Root side={side} onOpenChange={(_, reason) => setReason(reason)}>
      <Sheet.SwipeArea />
      <output data-testid="swipe-reason">{reason}</output>
      <Sheet.Content className="panel" backdropClassName="backdrop" aria-label="Swiped">
        <Sheet.Close>Close</Sheet.Close>
      </Sheet.Content>
    </Sheet.Root>
  );
}

const swipeSide = new URLSearchParams(location.search).get('swipe') as SheetSide | null;

function App() {
  const page = useRef<HTMLElement>(null);
  return (
    <main ref={page} id="page">
      <Demo label="Content height" />
      <Demo label="Snap points" snapPoints={[0.4, 0.9]} />
      <Demo label="Not dismissible" snapPoints={[0.5]} dismissible={false} />
      <Demo label="Non-modal" snapPoints={[0.3, 0.8]} modal={false} />
      <Controlled />
      <Refuses label="Stays open" snapPoints={[0.4, 0.9]} />
      <Refuses label="Stays open, content size" />
      <Refuses label="Stays open, left" side="left" snapPoints={[0.5]} />
      <Stacked label="Stacked" inner={{ snapPoints: [0.3, 0.8] }} />
      <Stacked label="Stacked in a portal" portal inner={{ snapPoints: [0.3] }} />
      <Stacked label="Stacked non-modal" modal={false} snapPoints={[0.6]} inner={{ modal: false, snapPoints: [0.3] }} />
      <Stacked label="Stacked on a side sheet" side="right" snapPoints={[0.8]} inner={{ snapPoints: [0.3, 0.8] }} />
      <Stacked label="Stacked side sheets" side="left" snapPoints={[0.8]} inner={{ side: 'right', snapPoints: [0.6] }} />
      <Stacked label="Stacked modal on non-modal" modal={false} snapPoints={[0.6]} inner={{ snapPoints: [0.3] }} />
      {(['top', 'left', 'right'] as const).map((side) => (
        <span key={side}>
          <Demo label={`Side ${side}`} side={side} />
          <Demo label={`Side ${side} snap`} side={side} snapPoints={[0.4, 0.9]} />
          <Demo label={`Side ${side} fixed`} side={side} snapPoints={[0.5, 0.8]} dismissible={false} />
        </span>
      ))}
      <PageEffect label="Page effect" pageRef={page} snapPoints={[0.4, 0.8]} />
      <PageEffect label="Page effect, not dismissible" pageRef={page} snapPoints={[0.5]} dismissible={false} />
      {(['bottom', 'top', 'left', 'right'] as const).map((side) => (
        <Resizes key={side} side={side} />
      ))}
      {swipeSide && <Swipe side={swipeSide} />}
      <SwitchSide />
      <Reasons />
      <Form label="Form" />
      <Form label="Form with snap points" snapPoints={[0.4, 0.9]} />
      <Form label="Form on the right" side="right" />
      <InitialFocus />
      {Array.from({ length: 40 }, (_, i) => (
        <p key={i}>Page content {i + 1}</p>
      ))}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
