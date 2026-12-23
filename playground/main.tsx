import { useRef, useState } from 'react';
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

function App() {
  return (
    <main>
      <Demo label="Content height" />
      <Demo label="Snap points" snapPoints={[0.4, 0.9]} />
      <Demo label="Not dismissible" snapPoints={[0.5]} dismissible={false} />
      <Demo label="Non-modal" snapPoints={[0.3, 0.8]} modal={false} />
      <Controlled />
      {(['top', 'left', 'right'] as const).map((side) => (
        <span key={side}>
          <Demo label={`Side ${side}`} side={side} />
          <Demo label={`Side ${side} snap`} side={side} snapPoints={[0.4, 0.9]} />
          <Demo label={`Side ${side} fixed`} side={side} snapPoints={[0.5, 0.8]} dismissible={false} />
        </span>
      ))}
      <SwitchSide />
      <InitialFocus />
      {Array.from({ length: 40 }, (_, i) => (
        <p key={i}>Page content {i + 1}</p>
      ))}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
