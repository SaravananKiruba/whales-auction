export type SeasonPlayerRow = {
  id: number;
  season: number;
  playerNumber: number;
  playerName: string;
  category: string;
  status: string;
  createdAt: string;
  updatedAt: string;
};

export type TeamPlayer = {
  id: number;
  playerId: number;
  playerName: string;
  playerNumber: number;
  category: string;
  points: number;
  purchasedAt: string;
};

export type SeasonTeamRow = {
  id: number;
  teamName: string;
  captain: string;
  iconPlayer: string;
  initialPurse: number;
  spent: number;
  remaining: number;
  purchasedCount: number;
  players: TeamPlayer[];
};

export type SeasonBidRow = {
  id: number;
  amount: number;
  sequence: number;
  isWinning: boolean;
  createdAt: string;
  team: { id: number; teamName: string };
};

export type SeasonPurchaseRow = {
  id: number;
  purchasePoints: number;
  purchasedAt: string;
  team: { id: number; teamName: string };
  player: {
    id: number;
    playerNumber: number;
    playerName: string;
    category: string;
  };
};

export type SeasonSnapshot = {
  season: number;
  label: string;
  isActive: boolean;
  editable: boolean;
  auctionStatus: string;
  currentPlayer: SeasonPlayerRow | null;
  bids: SeasonBidRow[];
  currentBid: {
    id: number;
    amount: number;
    teamId: number;
    teamName: string;
  } | null;
  teams: SeasonTeamRow[];
  players: SeasonPlayerRow[];
  availablePlayers: SeasonPlayerRow[];
  recentPurchases: SeasonPurchaseRow[];
  lastPurchase: SeasonPurchaseRow | null;
  stats: {
    totalTeams: number;
    totalPlayers: number;
    soldPlayers: number;
    unsoldPlayers: number;
    availablePlayers: number;
    totalBids: number;
  };
  serverTime: string;
};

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

export type SeasonListResponse = {
  activeSeason: number;
  seasons: SeasonSummary[];
};

export type BidHistoryPlayer = {
  id: number;
  playerNumber: number;
  playerName: string;
  category: string;
  status: string;
  bidCount: number;
  teamCount: number;
  lastBidAt: string | null;
  bids: {
    id: number;
    sequence: number;
    amount: number;
    isWinning: boolean;
    createdAt: string;
    team: { id: number; teamName: string };
  }[];
  purchase: {
    id: number;
    points: number;
    purchasedAt: string;
    team: { id: number; teamName: string };
  } | null;
};
