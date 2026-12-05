"use client";
import { useEffect } from "react";
import { audio } from "../game/audio";

export function useGameAudio() {
  useEffect(() => {
    const resume = () => {
      if (!document.hidden && navigator.userActivation?.hasBeenActive)
        audio.unlock();
    };
    document.addEventListener("pointerdown", audio.unlock);
    document.addEventListener("keydown", audio.unlock);
    document.addEventListener("click", audio.unlock);
    document.addEventListener("visibilitychange", resume);
    return () => {
      document.removeEventListener("pointerdown", audio.unlock);
      document.removeEventListener("keydown", audio.unlock);
      document.removeEventListener("click", audio.unlock);
      document.removeEventListener("visibilitychange", resume);
      audio.dispose();
    };
  }, []);
}
