export type ManagedEvent = {
  id: number;
  title: string;
  type: "Match" | "Announcement";
  date: string;
  time: string;
  location: string;
  description: string;
  status: "Scheduled" | "Cancelled" | "Completed";
  postImage?: string;
  isPosted?: boolean;
  postedAt?: string;
};

export type UpcomingEvent = {
  month: string;
  day: string;
  title: string;
  location: string;
  sport: string;
};

export type FootballEvent = {
  date: string;
  title: string;
  location: string;
  status: "Upcoming" | "Completed";
};
