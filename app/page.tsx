import { redirect } from "next/navigation";
import { GameEntry } from "../components/GameEntry";
import type { AuthPageProps } from "../components/AuthPage";

export default async function Page({ searchParams }: AuthPageProps) {
  const { open, welcome } = await searchParams;
  if (open === "profile" || open === "leaderboard")
    redirect(
      "/" + open + (open === "profile" && welcome === "1" ? "?welcome=1" : ""),
    );
  return <GameEntry newPilot={welcome === "1"} />;
}
