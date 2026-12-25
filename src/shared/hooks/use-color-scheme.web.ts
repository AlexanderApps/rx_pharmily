import { useEffect, useState } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

// Static rendering needs the first client render to match the server's ("light"),
// so the real scheme is only used after the app has hydrated. That is a one-time
// event for the whole page, so it lives at module level: a component that mounts
// later (every screen after a navigation) must start with the real scheme, not
// repeat the "light" first frame, which showed as a white flash in dark mode.
let appHasHydrated = false;

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web
 */
export function useColorScheme() {
  const [hasHydrated, setHasHydrated] = useState(appHasHydrated);

  useEffect(() => {
    appHasHydrated = true;
    setHasHydrated(true);
  }, []);

  const colorScheme = useRNColorScheme();

  if (hasHydrated) {
    return colorScheme;
  }

  return 'light';
}
