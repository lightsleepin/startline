export interface BracketMatch {
  id: string;
  roundIndex: number;
  matchIndex: number;
  court: string;
  playerA: string | null;
  playerB: string | null;
  winner: string | null;
  score: string | null;
}

export interface BracketRound {
  name: string;
  matches: BracketMatch[];
}

function getRoundName(matchCount: number): string {
  if (matchCount === 1) return "Final";
  if (matchCount === 2) return "Semifinals";
  if (matchCount === 4) return "Quarterfinals";
  return `Round of ${matchCount * 2}`;
}

/**
 * Generates a single-elimination knockout bracket for any number of entrants >= 2.
 * Automatically pads non-power-of-2 draws with BYEs and advances BYE recipients to Round 2.
 */
export function generateKnockoutBracket(entrants: string[], courts = ["Court 1", "Court 2", "Court 3", "Court 4"]): BracketRound[] {
  if (entrants.length < 2) {
    throw new Error("At least 2 entrants are required to generate a bracket.");
  }

  let bracketSize = 2;
  while (bracketSize < entrants.length) bracketSize *= 2;

  const byeCount = bracketSize - entrants.length;
  const padded: (string | null)[] = [];
  // Top `byeCount` seeds receive Round 1 BYEs; remaining entrants pair up cleanly
  for (let i = 0; i < byeCount; i++) {
    padded.push(entrants[i], null);
  }
  for (let i = byeCount; i < entrants.length; i++) {
    padded.push(entrants[i]);
  }

  const rounds: BracketRound[] = [];
  let currentMatchCount = bracketSize / 2;
  let roundIndex = 0;

  while (currentMatchCount >= 1) {
    const matches: BracketMatch[] = [];
    for (let m = 0; m < currentMatchCount; m++) {
      const playerA = roundIndex === 0 ? padded[m * 2] : null;
      const playerB = roundIndex === 0 ? padded[m * 2 + 1] : null;

      // Auto-advance BYEs in Round 1
      let winner: string | null = null;
      let score: string | null = null;
      if (roundIndex === 0) {
        if (playerA && !playerB) {
          winner = playerA;
          score = "BYE";
        } else if (!playerA && playerB) {
          winner = playerB;
          score = "BYE";
        }
      }

      matches.push({
        id: `r${roundIndex}-m${m}`,
        roundIndex,
        matchIndex: m,
        court: courts[m % courts.length],
        playerA,
        playerB,
        winner,
        score,
      });
    }
    rounds.push({ name: getRoundName(currentMatchCount), matches });
    currentMatchCount /= 2;
    roundIndex += 1;
  }

  // Propagate Round 1 BYE winners into Round 2 slots
  if (rounds.length > 1) {
    rounds[0].matches.forEach((match, idx) => {
      if (match.winner) {
        const nextMatch = rounds[1].matches[Math.floor(idx / 2)];
        if (idx % 2 === 0) nextMatch.playerA = match.winner;
        else nextMatch.playerB = match.winner;
      }
    });
  }

  return rounds;
}

/**
 * Immutably records a match winner and advances them into the next round slot.
 */
export function recordMatchWinner(
  rounds: BracketRound[],
  roundIndex: number,
  matchIndex: number,
  winner: string,
  score = "11-8, 11-6"
): BracketRound[] {
  const next = rounds.map((r) => ({
    ...r,
    matches: r.matches.map((m) => ({ ...m })),
  }));

  const target = next[roundIndex]?.matches[matchIndex];
  if (!target) return rounds;

  target.winner = winner;
  target.score = score;

  const nextRound = next[roundIndex + 1];
  if (nextRound) {
    const nextMatch = nextRound.matches[Math.floor(matchIndex / 2)];
    if (nextMatch) {
      if (matchIndex % 2 === 0) nextMatch.playerA = winner;
      else nextMatch.playerB = winner;
    }
  }

  return next;
}
