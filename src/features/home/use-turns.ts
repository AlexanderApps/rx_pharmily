import { useIsFocused } from "expo-router";
import { useEffect, useState } from "react";
import { useReducedMotion } from "@/shared/hooks/use-reduced-motion";

const TURN = 6000;
export const SLIDE = 400;

interface Turns {
  /** Which one is first now. Only ever grows. */
  at: number;
  /** It is moving to the next one. */
  isSliding: boolean;
  isPaused: boolean;
  next: () => void;
  togglePause: () => void;
}

/** Moves on by one every few seconds, unless it is held, paused or out of sight. */
export function useTurns({ isOn, isHeld }: { isOn: boolean; isHeld: boolean }): Turns {
  const isFocused = useIsFocused();
  const isStill = useReducedMotion();
  const [at, setAt] = useState(0);
  const [isSliding, setIsSliding] = useState(false);
  const [choice, setChoice] = useState<boolean>();
  const isPaused = choice ?? isStill;
  const isRunning = isOn && isFocused && !isHeld && !isPaused;

  useEffect(() => {
    if (!isSliding) return;
    const timer = setTimeout(() => {
      setAt((now) => now + 1);
      setIsSliding(false);
    }, SLIDE);
    return () => clearTimeout(timer);
  }, [isSliding]);

  const next = () => (isStill ? setAt((now) => now + 1) : setIsSliding(true));

  useEffect(() => {
    if (!isRunning || isSliding) return;
    const timer = setTimeout(() => (isStill ? setAt((now) => now + 1) : setIsSliding(true)), TURN);
    return () => clearTimeout(timer);
  }, [isRunning, isSliding, isStill, at]);

  return { at, isSliding, isPaused, next, togglePause: () => setChoice(!isPaused) };
}
