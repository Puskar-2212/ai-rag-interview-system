import { useCallback, useLayoutEffect, useRef, useState } from "react";

export function useStickToBottom(itemCount: number) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shouldStickRef = useRef(true);
  const forceScrollRef = useRef(false);
  const [showJump, setShowJump] = useState(false);

  const scrollToBottom = useCallback((force = false): void => {
    const container = containerRef.current;
    if (!container) return;
    if (force) forceScrollRef.current = true;
    const reduceMotion = typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    container.scrollTo({ top: container.scrollHeight, behavior: reduceMotion ? "auto" : "smooth" });
    shouldStickRef.current = true;
    setShowJump(false);
  }, []);

  const handleScroll = useCallback((): void => {
    const container = containerRef.current;
    if (!container) return;
    const distance = container.scrollHeight - container.scrollTop - container.clientHeight;
    shouldStickRef.current = distance <= 120;
    setShowJump(!shouldStickRef.current);
  }, []);

  useLayoutEffect(() => {
    if (forceScrollRef.current || shouldStickRef.current) {
      const container = containerRef.current;
      if (container) container.scrollTop = container.scrollHeight;
      shouldStickRef.current = true;
      setShowJump(false);
    } else {
      setShowJump(true);
    }
    forceScrollRef.current = false;
  }, [itemCount]);

  return { containerRef, showJump, scrollToBottom, handleScroll };
}
