import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { updateUsername } from "../lib/pilot-actions";
import { Award, Coins, Shirt, Disc3, Diamond, Pencil } from "lucide-react";
import { outfits, itemById, type Location } from "../game/catalog";
import type { Profile } from "../game/profile";
import { Turntable } from "./Turntable";
import { ArtPreview } from "./PlayerSettings";
import { PilotProfile, type Wallet } from "./PilotAccount";

function UsernameField({
  name,
  accept,
}: {
  name: string;
  accept: (wallet: Wallet) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const editButton = useRef<HTMLButtonElement>(null);
  function close() {
    setDraft(null);
    setError("");
    requestAnimationFrame(() => editButton.current?.focus());
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (draft === null || saving) return;
    setSaving(true);
    setError("");
    try {
      accept(await updateUsername(draft));
      close();
    } catch {
      setError("Could not save your username. Please try again.");
    } finally {
      setSaving(false);
    }
  }
  if (draft !== null)
    return (
      <form
        className="username-form profile-step"
        onSubmit={save}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            if (!saving) close();
          }
        }}
      >
        <label>
          Username
          <input
            autoFocus
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="none"
            name="username"
            required
            minLength={3}
            maxLength={20}
            pattern="(?=.{3,20}$)[A-Za-z0-9]*-?[A-Za-z0-9]*"
            aria-describedby={error ? "username-error" : undefined}
            onInvalid={(e) => {
              e.preventDefault();
              e.currentTarget.focus();
              setError(
                "Use 3–20 characters with letters, numbers, and up to one hyphen.",
              );
            }}
            value={draft}
            disabled={saving}
            onChange={(e) => {
              setDraft(e.target.value);
              setError("");
            }}
          />
        </label>
        {error && <small id="username-error" role="alert">{error}</small>}
        <div className="actions">
          <button className="primary" disabled={saving}>
            {saving ? "Saving…" : "Save username"}
          </button>
          <button
            className="outline"
            type="button"
            onClick={close}
            disabled={saving}
          >
            Cancel
          </button>
        </div>
      </form>
    );
  return (
    <div className="username-row">
      <div>
        <strong>Username</strong>
        <p>{name}</p>
      </div>
      <button
        type="button"
        className="outline"
        ref={editButton}
        aria-label="Edit username"
        onClick={() => setDraft(name)}
      >
        <Pencil size={16} aria-hidden="true" /> Edit
      </button>
    </div>
  );
}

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
          {user && wallet && (
            <div className="locker-username">
              <UsernameField name={wallet.name} accept={accept} />
            </div>
          )}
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
