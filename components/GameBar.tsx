import type { ReactNode } from "react";
import {
  Maximize,
  Menu,
  Minimize,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from "lucide-react";
import { WalletBalance } from "./CoinFeedback";

interface GameBarProps {
  children: ReactNode;
  coins: number | null;
  welcome: boolean;
  muted: boolean;
  expanded: boolean;
  onEarnCoins: () => void;
  onMute: () => void;
  onFullscreen?: () => void;
  onMenu?: () => void;
  onSettings?: () => void;
}

export function GameBar({
  children,
  coins,
  welcome,
  muted,
  expanded,
  onEarnCoins,
  onMute,
  onFullscreen,
  onMenu,
  onSettings,
}: GameBarProps) {
  const soundLabel = muted ? "Unmute sound" : "Mute sound";
  const fullscreenLabel = expanded ? "Exit fullscreen" : "Enter fullscreen";
  return (
    <header className="game-bar">
      {children}
      <div className="top-tools">
        {onSettings && (
          <button
            className="icon"
            aria-label="Player settings"
            title="Player settings"
            onClick={onSettings}
          >
            <SlidersHorizontal />
          </button>
        )}
        {onMenu && (
          <button className="icon" aria-label="Open menu" onClick={onMenu}>
            <Menu />
          </button>
        )}
        <button
          type="button"
          className="wallet"
          aria-label={
            coins === null ? "Coin balance loading" : coins + " coins"
          }
          title="How to earn more coins"
          aria-haspopup="dialog"
          onClick={onEarnCoins}
        >
          {coins === null ? (
            "…"
          ) : (
            <WalletBalance coins={coins} welcome={welcome} />
          )}
        </button>
        <button
          className="icon sound"
          onClick={onMute}
          aria-label={soundLabel}
          title={soundLabel}
        >
          {muted ? <VolumeX /> : <Volume2 />}
        </button>
        {onFullscreen && (
          <button
            className="icon expand"
            aria-label={fullscreenLabel}
            title={fullscreenLabel}
            onClick={onFullscreen}
          >
            {expanded ? <Minimize /> : <Maximize />}
          </button>
        )}
      </div>
    </header>
  );
}
