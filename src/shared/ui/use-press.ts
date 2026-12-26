import { useCallback, useRef, useState } from "react";

export type PressAction = () => unknown;

/**
 * Runs a button's action once at a time. If the action returns a promise the button is
 * busy until it settles, so an impatient second tap can't send the same thing twice.
 */
export function usePress(action: PressAction | undefined): { isRunning: boolean; press: () => void } {
  const running = useRef(false);
  const [isRunning, setIsRunning] = useState(false);

  const press = useCallback(() => {
    if (running.current) return;
    const result = action?.();
    if (!(result instanceof Promise)) return;
    running.current = true;
    setIsRunning(true);
    const finish = () => {
      running.current = false;
      setIsRunning(false);
    };
    // The action reports its own failure. This only makes sure the button comes back.
    result.then(finish, finish);
  }, [action]);

  return { isRunning, press };
}
