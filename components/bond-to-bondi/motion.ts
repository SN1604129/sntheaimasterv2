import { useEffect, useRef, useSyncExternalStore, type RefObject } from "react";
import { useInView, useSpring } from "motion/react";

export const spring = { stiffness: 260, damping: 28 };
export const ease = [0.22, 1, 0.36, 1] as const;
export const easing = "cubic-bezier(.22,1,.36,1)";
const preference = "(prefers-reduced-motion: reduce)";
function listen(update: () => void) {
  const media = matchMedia(preference);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}
export function useQuiet() {
  return useSyncExternalStore(
    listen,
    () => matchMedia(preference).matches,
    () => true,
  );
}
function watchTab(update: () => void) {
  document.addEventListener("visibilitychange", update);
  return () => document.removeEventListener("visibilitychange", update);
}
export function useRunning(ref: RefObject<Element | null>) {
  const visible = useInView(ref);
  const tab = useSyncExternalStore(
    watchTab,
    () => !document.hidden,
    () => false,
  );
  const quiet = useQuiet();
  return visible && tab && !quiet;
}
export function useFollow(value: number) {
  const result = useSpring(value, spring);
  const quiet = useQuiet();
  useEffect(() => {
    if (quiet) result.jump(value);
    else result.set(value);
  }, [quiet, value, result]);
  return result;
}
export function useEntrance<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const visible = useInView(ref, { once: true, margin: "0px 0px -4% 0px" });
  const quiet = useQuiet();
  return { ref, "data-reveal": quiet || visible };
}
