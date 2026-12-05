import { useEffect, useState } from "react";
import Link from "next/link";
import { Trophy, Coins } from "lucide-react";
import { leaderboard } from "../lib/pilot-actions";

function pageNumbers(current: number, total: number) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const start = Math.max(2, Math.min(current - 2, total - 5));
  return [1, ...Array.from({ length: 5 }, (_, i) => start + i), total];
}

export function Standings({ signedIn }: { signedIn: boolean }) {
  const [board, setBoard] = useState<Awaited<ReturnType<typeof leaderboard>>>();
  const [preview, setPreview] = useState(false);
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    leaderboard(page, preview)
      .then((data) => {
        if (!active) return;
        if (data && page > data.pages) setPage(data.pages);
        else setBoard(data);
      })
      .catch(() => {
        if (active) setBoard(null);
      });
    return () => {
      active = false;
    };
  }, [attempt, page, preview, signedIn]);
  if (board === undefined) return <p role="status">Loading standings…</p>;
  if (!board)
    return (
      <div role="status">
        Standings are unavailable.{" "}
        <button
          className="outline"
          onClick={() => {
            setBoard(undefined);
            setAttempt((n) => n + 1);
          }}
        >
          Retry
        </button>
      </div>
    );
  const { podium: leaders, field, own } = board;
  const loadingPage = page !== board.page;
  return (
    <div className="competition">
      <div className="competition-summary">
        <p>Ranked by coins earned in completed matches.</p>
        {board.canPreview && (
          <button
            className="outline"
            aria-pressed={preview}
            onClick={() => {
              setPreview(!preview);
              setPage(1);
            }}
          >
            Sample standings
          </button>
        )}
        {board.sample && <span>Local preview · Sample standings</span>}
      </div>
      <div className={field.length ? "standings-columns" : undefined}>
        <div className="standings-trophies">
          {leaders.length ? (
            <ol className="winner-podium" aria-label="Podium">
              {leaders.map((r) => (
                <li
                  key={r.rank}
                  value={r.rank}
                  className={"place-" + r.rank + (r.mine ? " my-standing" : "")}
                >
                  <div className="podium-emblem" aria-hidden="true">
                    <span>{r.name.trim().slice(0, 1).toUpperCase()}</span>
                  </div>
                  <h2>{r.name}</h2>
                  {r.mine && <span className="standing-you">You</span>}
                  <strong>
                    <Coins aria-hidden="true" />
                    {r.earned.toLocaleString()} coins
                  </strong>
                  <div className="podium-step">
                    <span className="rank-prefix">#</span>
                    {r.rank}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <div className="standings-empty">
              <Trophy aria-hidden="true" />
              <h2>The podium is open</h2>
              <p>
                Win a duel or earn coins in multiplayer to take a place here.
              </p>
            </div>
          )}
          <section
            className="personal-standing"
            aria-labelledby="personal-standing-title"
          >
            <div>
              <h2 id="personal-standing-title">Your standing</h2>
              {own ? (
                <p>
                  {board.sample && "Sample pilot · "}
                  {own.name} · {own.earned.toLocaleString()} coins earned
                </p>
              ) : !signedIn ? (
                <Link href="/login?open=leaderboard">
                  Log in to see your rank
                </Link>
              ) : (
                <p>
                  {board.liveAvailable
                    ? "Earn coins in a match to join the standings."
                    : "Your live rank is unavailable."}
                </p>
              )}
            </div>
            {(own || (signedIn && board.liveAvailable)) && (
              <strong>
                {own ? "#" + own.rank.toLocaleString() : "Unranked"}
              </strong>
            )}
          </section>
        </div>
        {field.length > 0 && (
          <section
            className="standings-field"
            aria-labelledby="flight-standings-title"
          >
            <div
              className="standings-scroll"
              key={board.page + "-" + board.sample}
              tabIndex={0}
              role="region"
              aria-label="Ranked pilots"
              aria-busy={loadingPage}
            >
              <h2 id="flight-standings-title">Flight standings</h2>
              <ol start={field[0]?.rank} aria-label="Flight standings">
                {field.map((r) => (
                  <li
                    key={r.rank}
                    value={r.rank}
                    className={r.mine ? "my-standing" : ""}
                  >
                    <span className="standing-number">#{r.rank}</span>
                    <span>
                      {r.name}{" "}
                      {r.mine && <small className="standing-you">You</small>}
                    </span>
                    <strong>{r.earned.toLocaleString()} coins</strong>
                  </li>
                ))}
              </ol>
            </div>
            {board.pages > 1 && (
              <nav
                className="standings-pagination"
                aria-label="Standings pages"
              >
                {pageNumbers(board.page, board.pages).map((number) => (
                  <button
                    key={number}
                    type="button"
                    aria-label={`Page ${number}`}
                    aria-current={number === board.page ? "page" : undefined}
                    onClick={() => setPage(number)}
                  >
                    {number}
                  </button>
                ))}
              </nav>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
