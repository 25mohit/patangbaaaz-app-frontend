import { useLayoutEffect } from "react";

function historyIndex(): number {
  const { navigation } = window as Window & {
    navigation?: { currentEntry: { index: number } | null };
  };
  return navigation?.currentEntry?.index ?? history.state?.pilotHistoryIndex;
}

export function useGameLeaveWarning(active: boolean) {
  useLayoutEffect(() => {
    if (!active) return;
    const sessionIndex = historyIndex();
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    function traverse(event: PopStateEvent) {
      // Same-document Back/Forward does not fire beforeunload. Handle it
      // before the router unmounts the room or flight.
      event.stopImmediatePropagation();
      const distance = sessionIndex - historyIndex();
      if (distance === 0) return; // Returned to the session after choosing Stay.
      if (window.confirm("Leave this game session?")) {
        window.removeEventListener("beforeunload", warn);
        // The destination can share this React tree. Load it with fresh state.
        window.location.reload();
      } else {
        history.go(distance);
      }
    }
    window.addEventListener("beforeunload", warn);
    window.addEventListener("popstate", traverse, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("popstate", traverse, true);
    };
  }, [active]);
}
