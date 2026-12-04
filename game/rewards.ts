export const duelPrizes = { easy: 25, medium: 50, hard: 100 } as const;
export type Level = keyof typeof duelPrizes;
export const welcomeCoins = 1000;
export const stepCoins = { email: 100, mobile: 50, social: 75 } as const;
export type Step = keyof typeof stepCoins;
export const cutPrize = (seatCount: number, elimination: number) =>
  5 * seatCount * elimination;
export const finalistPrize = (seatCount: number) => 10 * seatCount;
export const winnerPrize = (seatCount: number) => 15 * seatCount;
export type MatchClaim =
  | { kind: "duel"; id: string; level: Level; scores: [number, number] }
  | {
      kind: "multi";
      id: string;
      seats: number;
      cuts: number[];
      finalist: boolean;
      winner: boolean;
    };
export function matchCoins(claim: MatchClaim) {
  if (
    !claim ||
    typeof claim.id !== "string" ||
    !/^[a-zA-Z0-9-]{8,100}$/.test(claim.id)
  )
    throw new Error("Invalid match");
  if (claim.kind === "duel") {
    if (
      !Object.hasOwn(duelPrizes, claim.level) ||
      !Array.isArray(claim.scores) ||
      claim.scores.length !== 2 ||
      !claim.scores.every((n) => Number.isInteger(n) && n >= 0 && n <= 100)
    )
      throw new Error("Invalid duel");
    return claim.scores[0] > claim.scores[1] ? duelPrizes[claim.level] : 0;
  }
  if (
    claim.kind !== "multi" ||
    !Number.isInteger(claim.seats) ||
    claim.seats < 2 ||
    claim.seats > 5 ||
    !Array.isArray(claim.cuts) ||
    claim.cuts.length >= claim.seats ||
    new Set(claim.cuts).size !== claim.cuts.length ||
    !claim.cuts.every(
      (i) => Number.isInteger(i) && i >= 1 && i < claim.seats,
    ) ||
    typeof claim.finalist !== "boolean" ||
    typeof claim.winner !== "boolean" ||
    (claim.winner && !claim.finalist)
  )
    throw new Error("Invalid multiplayer result");
  return (
    claim.cuts.reduce((sum, i) => sum + cutPrize(claim.seats, i), 0) +
    (claim.finalist ? finalistPrize(claim.seats) : 0) +
    (claim.winner ? winnerPrize(claim.seats) : 0)
  );
}
