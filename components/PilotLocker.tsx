import Link from "next/link";
import { Award, Coins, Shirt, Disc3, Diamond } from "lucide-react";
import { outfits, itemById, type Location } from "../game/catalog";
import type { Profile } from "../game/profile";
import { Turntable } from "./Turntable";
import { ArtPreview } from "./PlayerSettings";
import { PilotProfile, type Wallet } from "./PilotAccount";

export function PilotLocker({
  profile,
  location,
  wallet,
  user,
  accept,
  error,
  retry,
}: {
  profile: Profile;
  location: Location;
  wallet: Wallet | null;
  user?: { email: string; emailVerified: boolean };
  accept: (next: Wallet) => void;
  error: string;
  retry: () => void;
}) {
  const outfit = outfits[profile.outfit];
  const completed = wallet
    ? [wallet.emailReward, wallet.mobile, wallet.social].filter(Boolean).length
    : 0;
  return (
    <div className="locker-grid">
      <div className="locker-identity">
        <h2 className="pilot-name">
          {wallet?.name || (user ? "Your pilot" : "Guest pilot")}
        </h2>
        <div className="locker-stage">
          <div className="locker-plinth" aria-hidden="true" />
          <Turntable selection={profile.outfit} name={outfit}>
            <ArtPreview
              look={{ outfit: profile.outfit }}
              location={location}
              className="turntable-fallback"
              label={outfit}
            />
          </Turntable>
        </div>
        <dl className="locker-loadout">
          <div>
            <dt>
              <Shirt />
              Outfit
            </dt>
            <dd>{outfit}</dd>
          </div>
          <div>
            <dt>
              <Diamond />
              Patang
            </dt>
            <dd>{itemById(profile.loadout.kite).name}</dd>
          </div>
          <div>
            <dt>
              <Disc3 />
              Reel
            </dt>
            <dd>{itemById(profile.loadout.reel).name}</dd>
          </div>
        </dl>
      </div>
      <div className="locker-record">
        <dl className="locker-stats">
          <div>
            <dt>
              <Coins />
              Wallet
            </dt>
            <dd>{user && !wallet ? "…" : profile.coins.toLocaleString()}</dd>
          </div>
          <div>
            <dt>
              <Award />
              Match earnings
            </dt>
            <dd>{wallet?.earned.toLocaleString() ?? (user ? "…" : "—")}</dd>
          </div>
        </dl>
        <div className="locker-missions">
          <header>
            <h2>Profile rewards</h2>
            {wallet && <span>{completed} / 3 claimed</span>}
          </header>
          {wallet && (
            <progress
              aria-label="Profile rewards claimed"
              value={completed}
              max={3}
            />
          )}
          {user ? (
            wallet ? (
              <PilotProfile
                wallet={wallet}
                accept={accept}
                email={user.email}
                verified={user.emailVerified}
              />
            ) : (
              <p role="status">
                {error || "Loading your profile…"}{" "}
                {error && (
                  <button className="outline" onClick={retry}>
                    Retry
                  </button>
                )}
              </p>
            )
          ) : (
            <>
              <p>Log in to save your pilot and claim profile rewards.</p>
              <div className="actions">
                <Link className="primary" href="/login?open=profile">
                  Log in
                </Link>
                <Link className="outline" href="/signup?open=profile">
                  Sign up
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
