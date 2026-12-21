import * as Sheet from '@mohofo7/react-barg';

// No 'use client' needed here: react-barg's parts are client components already,
// so a Server Component can render them directly.
export function FiltersSheet() {
  return (
    <Sheet.Root snapPoints={[0.5, 0.9]}>
      <Sheet.Trigger>Open filters</Sheet.Trigger>
      <Sheet.Content className="sheet" backdropClassName="backdrop">
        <Sheet.Handle className="handle" />
        <Sheet.Title>Filters</Sheet.Title>
        <Sheet.Description>Drag the sheet up for more, or down to close.</Sheet.Description>
        <Sheet.Close>Done</Sheet.Close>
      </Sheet.Content>
    </Sheet.Root>
  );
}
