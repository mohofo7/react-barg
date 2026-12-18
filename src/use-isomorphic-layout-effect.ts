import { useEffect, useLayoutEffect } from 'react';

// useLayoutEffect warns during SSR on React 17/18; fall back to useEffect on the server.
export const useIsomorphicLayoutEffect =
  typeof document !== 'undefined' ? useLayoutEffect : useEffect;
