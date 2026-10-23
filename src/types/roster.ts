export type RosterMember = {
  id: number;
  name: string;
  studentId: string;
  position: string;
  faculty: string;
  batch: string;
  contactNumber: string;
  category?: string;
  jerseyNumber?: string;
};

export type HistoricalTeamMember = {
  id: number | string;
  name: string;
  studentId?: string;
  position: string;
  faculty?: string;
  batch?: string;
  contactNumber?: string;
  category?: string;
  jerseyNumber?: string;
};

export type HistoricalTeamRecord = {
  id: string;
  sport: string;
  year: string;
  createdAt: string;
  savedBy?: string;
  memberCount: number;
  members: HistoricalTeamMember[];
};

export type PublicHistoricalTeamMember = {
  id: number | string;
  name: string;
  position: string;
  category?: string;
  jerseyNumber?: string;
  faculty?: string;
  batch?: string;
  studentId?: string;
};

export type PublicHistoricalTeamRecord = {
  id: string;
  sport: string;
  year: string;
  createdAt: string;
  memberCount: number;
  members: PublicHistoricalTeamMember[];
};
