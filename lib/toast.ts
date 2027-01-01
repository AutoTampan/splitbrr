import { useSyncExternalStore } from "react";

/** How long a toast stays. Long enough to read twice. */
const STAY = 4_000;

type Toast = { id: number; text: string };
let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout>;
const listeners = new Set<() => void>();

function show(toast: Toast | null) {
  clearTimeout(timer);
  current = toast;
  listeners.forEach((listener) => listener());
}

let id = 0;
/** A short message on top of the app, which stays when the screen changes. */
export function showToast(text: string) {
  show({ id: ++id, text });
  timer = setTimeout(hideToast, STAY);
}
export const hideToast = () => show(null);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
export const useToast = () =>
  useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
