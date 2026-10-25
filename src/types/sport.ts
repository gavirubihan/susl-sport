import type { IconName } from "./icon";
export type { FootballEvent } from "./event";

export type SportItem = {
  name: string;
  slug?: string;
  members: string;
  categoryTag: string;
  image: string;
  photoCredit: string;
  icon?: IconName;
};

export type SportCatalogItem = {
  name: string;
  description: string;
  category: string;
  filters: string[];
  members: number;
  icon: IconName;
  logo?: string;
};

export type ManagedSportRecord = {
  id: number;
  name: string;
  slug: string;
  category: string;
  description: string;
  icon: IconName;
  logo?: string;
  status: "Active" | "Inactive";
  registrations: number;
  members: number;
  admin: string | null;
  adminEmail: string | null;
  lastUpdated: string;
};

export type FootballTeamMember = {
  name: string;
  role: string;
  position: string;
  initials: string;
  number: string;
  year: string;
  appearances: string;
  preferredFoot: string;
  bio: string;
  email?: string;
  phone?: string;
};

export type FootballScheduleItem = {
  day: string;
  time: string;
  location: string;
};

export type FootballGalleryItem = {
  src: string;
  title: string;
  caption: string;
  credit: string;
};
