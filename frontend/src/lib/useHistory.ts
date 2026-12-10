"use client";

import { useCallback, useRef } from "react";

/**
 * Undo/redo over whole snapshots of a document.
 *
 * Snapshots are cheap here (blocks are plain JSON) and far easier to reason
 * about than per-operation inverses, which are the usual source of undo bugs.
 */
export interface History<T> {
  push: (state: T) => void;
  undo: () => T | null;
  redo: () => T | null;
  canUndo: boolean;
  canRedo: boolean;
}

const MAX_ENTRIES = 100;

export function useHistory<T>(initial: T) {
  const past = useRef<T[]>([initial]);
  const future = useRef<T[]>([]);
  const snapshot = useRef(JSON.stringify(initial));

  const push = useCallback(
    (state: T) => {
      const encoded = JSON.stringify(state);
      if (encoded === snapshot.current) return;
      snapshot.current = encoded;
      // The checkpoint lags one edit burst behind, so an entry can repeat.
      const last = past.current[past.current.length - 1];
      if (last !== undefined && JSON.stringify(last) === encoded) return;
      past.current = [...past.current.slice(-MAX_ENTRIES + 1), state];
      future.current = [];
    },
    []
  );

  const undo = useCallback(() => {
    if (past.current.length <= 1) return null;
    const current = past.current[past.current.length - 1];
    const previous = past.current[past.current.length - 2];
    past.current = past.current.slice(0, -1);
    // The state we are leaving becomes the thing redo returns to.
    future.current = [...future.current, current];
    snapshot.current = JSON.stringify(previous);
    return previous;
  }, []);

  const redo = useCallback(() => {
    // Undo pushes onto the end, so redo pops from the end too.
    const next = future.current[future.current.length - 1];
    if (next === undefined) return null;
    future.current = future.current.slice(0, -1);
    past.current = [...past.current, next];
    snapshot.current = JSON.stringify(next);
    return next;
  }, []);

  return { push, undo, redo };
}