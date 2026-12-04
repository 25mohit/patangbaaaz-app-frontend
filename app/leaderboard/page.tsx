import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { leaderboard } from "../../lib/pilot-actions";
import { Rankings } from "../../components/PilotAccount";
export const dynamic = "force-dynamic";
export default async function Page() {
  return (
    <main className="auth-page">
      <Link className="back-key" href="/">
        <ArrowLeft />
        Back to game
      </Link>
      <section className="auth-panel">
        <h1>Leaderboard</h1>
        <Rankings rows={await leaderboard()} />
      </section>
    </main>
  );
}
