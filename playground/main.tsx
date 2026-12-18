import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Sheet, type SheetRootProps } from '../src';

function Demo({ label, ...props }: Omit<SheetRootProps, 'open' | 'onOpenChange'> & { label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet.Root {...props} open={open} onOpenChange={setOpen}>
      <button onClick={() => setOpen(true)}>{label}</button>
      <Sheet.Content className="panel" backdropClassName="backdrop" aria-label={label}>
        <h2>{label}</h2>
        <p>Drag down, press Escape or tap outside to close.</p>
        <button onClick={() => setOpen(false)}>Close</button>
        {Array.from({ length: 30 }, (_, i) => (
          <p key={i}>Row {i + 1}</p>
        ))}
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
      {Array.from({ length: 40 }, (_, i) => (
        <p key={i}>Page content {i + 1}</p>
      ))}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
