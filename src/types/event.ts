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
  id?: string | number;
  date: string;
  time?: string;
  title: string;
  location: string;
  status: "Upcoming" | "Completed" | "Scheduled" | "Cancelled";
  type?: string;
  description?: string;
  flyerImage?: string;
  postImage?: string;
  admissionFee?: string;
};

export type SportEvent = {
  id: string | number;
  title: string;
  sport?: string;
  type: string;
  date: string;
  time: string;
  location: string;
  status: "Upcoming" | "Completed" | "Scheduled" | "Cancelled";
  description: string;
  flyerImage: string;
  admissionFee?: string;
  isPosted?: boolean;
};
