import { prisma } from "@/lib/prisma";
import { DEFAULT_PURSE, DEFAULT_SEASON } from "@/lib/season";

export type SeasonSummary = {
  season: number;
  label: string;
  isActive: boolean;
  editable: boolean;
  auctionStatus: string;
  teams: number;
  players: number;
  sold: number;
  unsold: number;
  available: number;
  bids: number;
  purchases: number;
  totalSpent: number;
  latestActivity: string | null;
};

/**
 * The newest season in the database is the editable one. If Season 13 was just
 * migrated (and Season 14 has not been started yet) the active season is still
 * 14, so the archived season can never be edited.
 */
export async function getActiveSeason() {
  const [stateMax, teamMax, playerMax, bidMax] = await Promise.all([
    prisma.seasonAuctionState.aggregate({ _max: { season: true } }),
    prisma.seasonTeam.aggregate({ _max: { season: true } }),
    prisma.seasonPlayer.aggregate({ _max: { season: true } }),
    prisma.seasonBid.aggregate({ _max: { season: true } }),
  ]);

  const highest = Math.max(
    stateMax._max.season ?? 0,
    teamMax._max.season ?? 0,
    playerMax._max.season ?? 0,
    bidMax._max.season ?? 0,
  );

  return Math.max(highest, DEFAULT_SEASON);
}

export function isSeasonEditable(season: number, activeSeason: number) {
  return season >= DEFAULT_SEASON && season === activeSeason;
}

/**
 * Read-only lookup. Reads must never create a state row for an unknown season,
 * otherwise that season would become the newest one and lock the real season.
 */
async function getSeasonState(season: number) {
  return prisma.seasonAuctionState.findUnique({ where: { season } });
}

export async function getSeasonList(): Promise<{
  activeSeason: number;
  seasons: SeasonSummary[];
}> {
  const activeSeason = await getActiveSeason();

  const [teams, players, bids, purchases, states] = await Promise.all([
    prisma.seasonTeam.findMany({
      select: { season: true, initialPurse: true },
    }),
    prisma.seasonPlayer.findMany({
      select: { season: true, status: true },
    }),
    prisma.seasonBid.findMany({
      select: { season: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.seasonPurchase.findMany({
      select: {
        season: true,
        purchasePoints: true,
        purchasedAt: true,
      },
      orderBy: { purchasedAt: "desc" },
    }),
    prisma.seasonAuctionState.findMany({
      select: { season: true, auctionStatus: true, updatedAt: true },
    }),
  ]);

  const numbers = new Set<number>();
  // Always show the editable season even before it has a roster.
  numbers.add(activeSeason);
  for (const row of teams) numbers.add(row.season);
  for (const row of players) numbers.add(row.season);
  for (const row of bids) numbers.add(row.season);
  for (const row of purchases) numbers.add(row.season);
  for (const row of states) numbers.add(row.season);

  const seasons: SeasonSummary[] = [...numbers]
    .sort((a, b) => b - a)
    .map((season) => {
      const seasonTeams = teams.filter((row) => row.season === season);
      const seasonPlayers = players.filter((row) => row.season === season);
      const seasonBids = bids.filter((row) => row.season === season);
      const seasonPurchases = purchases.filter(
        (row) => row.season === season,
      );
      const state = states.find((row) => row.season === season);

      const dates = [
        state?.updatedAt ?? null,
        seasonBids[0]?.createdAt ?? null,
        seasonPurchases[0]?.purchasedAt ?? null,
      ].filter((value): value is Date => value instanceof Date);

      const latestActivity =
        dates.length > 0
          ? new Date(
              Math.max(...dates.map((value) => value.getTime())),
            ).toISOString()
          : null;

      return {
        season,
        label: `Season ${season}`,
        isActive: season === activeSeason,
        editable: isSeasonEditable(season, activeSeason),
        auctionStatus: state?.auctionStatus ?? "NOT_STARTED",
        teams: seasonTeams.length,
        players: seasonPlayers.length,
        sold: seasonPlayers.filter((row) => row.status === "SOLD").length,
        unsold: seasonPlayers.filter((row) => row.status === "UNSOLD").length,
        available: seasonPlayers.filter((row) => row.status === "AVAILABLE")
          .length,
        bids: seasonBids.length,
        purchases: seasonPurchases.length,
        totalSpent: seasonPurchases.reduce(
          (sum, row) => sum + row.purchasePoints,
          0,
        ),
        latestActivity,
      };
    });

  return { activeSeason, seasons };
}

/**
 * Full live snapshot used by the admin bid-control page and the public live
 * screen. Includes the current player, every bid placed on them, team purses
 * and the latest results — all scoped to one season.
 */
export async function getSeasonSnapshot(season: number) {
  const activeSeason = await getActiveSeason();
  const state = await getSeasonState(season);

  const [teamsRaw, players, recentPurchases, totalBids] = await Promise.all([
    prisma.seasonTeam.findMany({
      where: { season },
      orderBy: { id: "asc" },
      include: {
        purchases: {
          orderBy: { purchasedAt: "asc" },
          include: { player: true },
        },
      },
    }),
    prisma.seasonPlayer.findMany({
      where: { season },
      orderBy: { playerNumber: "asc" },
    }),
    prisma.seasonPurchase.findMany({
      where: { season },
      orderBy: { purchasedAt: "desc" },
      take: 10,
      include: { team: true, player: true },
    }),
    prisma.seasonBid.count({ where: { season } }),
  ]);

  const currentPlayer = state?.currentPlayerId
    ? (players.find((player) => player.id === state.currentPlayerId) ?? null)
    : null;

  const bids = currentPlayer
    ? await prisma.seasonBid.findMany({
        where: { season, playerId: currentPlayer.id },
        orderBy: { sequence: "asc" },
        include: { team: true },
      })
    : [];

  const teams = teamsRaw.map((team) => {
    const spent = team.purchases.reduce(
      (sum, purchase) => sum + purchase.purchasePoints,
      0,
    );

    return {
      id: team.id,
      teamName: team.teamName,
      captain: team.captainName,
      iconPlayer: team.iconPlayerName,
      initialPurse: team.initialPurse,
      spent,
      remaining: team.initialPurse - spent,
      purchasedCount: team.purchases.length,
      players: team.purchases.map((purchase) => ({
        id: purchase.id,
        playerId: purchase.player.id,
        playerName: purchase.player.playerName,
        playerNumber: purchase.player.playerNumber,
        category: purchase.player.category,
        points: purchase.purchasePoints,
        purchasedAt: purchase.purchasedAt,
      })),
    };
  });

  const highestBid = bids.length > 0 ? bids[bids.length - 1] : null;

  return {
    season,
    label: `Season ${season}`,
    isActive: season === activeSeason,
    editable: isSeasonEditable(season, activeSeason),
    auctionStatus: state?.auctionStatus ?? "NOT_STARTED",
    currentPlayer,
    bids: bids.map((bid) => ({
      id: bid.id,
      amount: bid.amount,
      sequence: bid.sequence,
      isWinning: bid.isWinning,
      createdAt: bid.createdAt,
      team: { id: bid.team.id, teamName: bid.team.teamName },
    })),
    currentBid: highestBid
      ? {
          id: highestBid.id,
          amount: highestBid.amount,
          teamId: highestBid.teamId,
          teamName: highestBid.team.teamName,
        }
      : null,
    teams,
    players,
    availablePlayers: players.filter((player) => player.status === "AVAILABLE"),
    recentPurchases: recentPurchases.map((purchase) => ({
      id: purchase.id,
      purchasePoints: purchase.purchasePoints,
      purchasedAt: purchase.purchasedAt,
      team: { id: purchase.team.id, teamName: purchase.team.teamName },
      player: {
        id: purchase.player.id,
        playerNumber: purchase.player.playerNumber,
        playerName: purchase.player.playerName,
        category: purchase.player.category,
      },
    })),
    lastPurchase:
      recentPurchases.length > 0
        ? {
            id: recentPurchases[0].id,
            purchasePoints: recentPurchases[0].purchasePoints,
            purchasedAt: recentPurchases[0].purchasedAt,
            team: {
              id: recentPurchases[0].team.id,
              teamName: recentPurchases[0].team.teamName,
            },
            player: {
              id: recentPurchases[0].player.id,
              playerNumber: recentPurchases[0].player.playerNumber,
              playerName: recentPurchases[0].player.playerName,
              category: recentPurchases[0].player.category,
            },
          }
        : null,
    stats: {
      totalTeams: teams.length,
      totalPlayers: players.length,
      soldPlayers: players.filter((player) => player.status === "SOLD").length,
      unsoldPlayers: players.filter((player) => player.status === "UNSOLD")
        .length,
      availablePlayers: players.filter(
        (player) => player.status === "AVAILABLE",
      ).length,
      totalBids,
    },
    serverTime: new Date().toISOString(),
  };
}

export type SeasonSnapshot = Awaited<ReturnType<typeof getSeasonSnapshot>>;

/**
 * Every player who has had at least one bid, with the complete bid chain.
 * Archived seasons that were imported from the old system (Season 13) have no
 * per-bid rows, so their final purchase is shown instead.
 */
export async function getSeasonHistory(season: number) {
  const players = await prisma.seasonPlayer.findMany({
    where: { season },
    orderBy: { playerNumber: "asc" },
    include: {
      bids: {
        orderBy: { sequence: "asc" },
        include: { team: true },
      },
      purchase: {
        include: { team: true },
      },
    },
  });

  return players
    .filter((player) => player.bids.length > 0 || player.purchase)
    .map((player) => {
      const lastBid = player.bids[player.bids.length - 1];

      return {
        id: player.id,
        playerNumber: player.playerNumber,
        playerName: player.playerName,
        category: player.category,
        status: player.status,
        bidCount: player.bids.length,
        teamCount: new Set(player.bids.map((bid) => bid.teamId)).size,
        lastBidAt: lastBid?.createdAt ?? null,
        bids: player.bids.map((bid) => ({
          id: bid.id,
          sequence: bid.sequence,
          amount: bid.amount,
          isWinning: bid.isWinning,
          createdAt: bid.createdAt,
          team: { id: bid.team.id, teamName: bid.team.teamName },
        })),
        purchase: player.purchase
          ? {
              id: player.purchase.id,
              points: player.purchase.purchasePoints,
              purchasedAt: player.purchase.purchasedAt,
              team: {
                id: player.purchase.team.id,
                teamName: player.purchase.team.teamName,
              },
            }
          : null,
      };
    })
    .sort((a, b) => {
      const aTime = a.lastBidAt
        ? new Date(a.lastBidAt).getTime()
        : a.purchase
          ? new Date(a.purchase.purchasedAt).getTime()
          : 0;
      const bTime = b.lastBidAt
        ? new Date(b.lastBidAt).getTime()
        : b.purchase
          ? new Date(b.purchase.purchasedAt).getTime()
          : 0;
      return bTime - aTime;
    });
}

export async function copySeasonRoster(fromSeason: number, toSeason: number) {
  return prisma.$transaction(async (tx) => {
    const [targetTeams, targetPlayers, sourceTeams, sourcePlayers] =
      await Promise.all([
        tx.seasonTeam.count({ where: { season: toSeason } }),
        tx.seasonPlayer.count({ where: { season: toSeason } }),
        tx.seasonTeam.findMany({
          where: { season: fromSeason },
          orderBy: { id: "asc" },
        }),
        tx.seasonPlayer.findMany({
          where: { season: fromSeason },
          orderBy: { playerNumber: "asc" },
        }),
      ]);

    if (targetTeams > 0 || targetPlayers > 0) {
      throw new Error(
        `Season ${toSeason} already has teams or players. Choose an empty season.`,
      );
    }

    if (sourceTeams.length === 0) {
      throw new Error(`Season ${fromSeason} has no teams to copy.`);
    }

    if (sourcePlayers.length === 0) {
      throw new Error(`Season ${fromSeason} has no players to copy.`);
    }

    await tx.seasonTeam.createMany({
      data: sourceTeams.map((team) => ({
        season: toSeason,
        teamName: team.teamName,
        captainName: team.captainName,
        iconPlayerName: team.iconPlayerName,
        initialPurse: DEFAULT_PURSE,
      })),
    });

    await tx.seasonPlayer.createMany({
      data: sourcePlayers.map((player) => ({
        season: toSeason,
        playerNumber: player.playerNumber,
        playerName: player.playerName,
        category: player.category,
        status: "AVAILABLE" as const,
      })),
    });

    await tx.seasonAuctionState.upsert({
      where: { season: toSeason },
      update: { currentPlayerId: null, auctionStatus: "NOT_STARTED" },
      create: {
        season: toSeason,
        currentPlayerId: null,
        auctionStatus: "NOT_STARTED",
      },
    });

    return {
      teams: sourceTeams.length,
      players: sourcePlayers.length,
    };
  });
}
