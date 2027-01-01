import type { SportEvent } from "@/types/event";

export const sportEventsDatabase: Record<string, SportEvent[]> = {
  athletics: [
    {
      id: "ath-1",
      sport: "Athletics",
      title: "Inter-Faculty Athletics Championships 2025",
      type: "Championship Meet",
      date: "18 May 2025",
      time: "08:30 AM – 05:30 PM",
      location: "University Main Athletic Ground",
      status: "Upcoming",
      description:
        "The flagship varsity track and field championship featuring 100m–1500m sprints, 4x100m relays, high jump, long jump, and javelin throws across all faculties.",
      flyerImage:
        "https://images.unsplash.com/photo-1502904550040-7534597429ae?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Free Entry · Spectators Welcome",
      isPosted: true,
    },
    {
      id: "ath-2",
      sport: "Athletics",
      title: "Friendly: SUSL vs. University of Peradeniya",
      type: "Invitational Meet",
      date: "08 June 2025",
      time: "09:00 AM – 04:00 PM",
      location: "Main Sports Complex",
      status: "Upcoming",
      description:
        "A marquee inter-university duel between Sabaragamuwa University and University of Peradeniya track athletes ahead of the National University Games.",
      flyerImage:
        "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Open Seating · University ID Required",
      isPosted: true,
    },
    {
      id: "ath-3",
      sport: "Athletics",
      title: "Freshers' Track & Field Selection Trials",
      type: "Talent Scouting",
      date: "22 March 2025",
      time: "08:00 AM – 01:00 PM",
      location: "University Grounds",
      status: "Completed",
      description:
        "Talent identification trials for incoming students across sprint, middle-distance, hurdles, and throwing disciplines for the university squad pool.",
      flyerImage:
        "https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Completed · 28 Athletes Selected",
      isPosted: true,
    },
    {
      id: "ath-4",
      sport: "Athletics",
      title: "Pre-Season High-Altitude Training Camp",
      type: "Conditioning Camp",
      date: "15 February 2025",
      time: "06:30 AM – 03:30 PM",
      location: "Belihuloya Training Grounds",
      status: "Completed",
      description:
        "Intensive 5-day aerobic conditioning, biomechanical gait analysis, and strength fundamentals conducted by national athletic trainers in Belihuloya.",
      flyerImage:
        "https://images.unsplash.com/photo-1565992441121-4367c2967103?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Varsity Squad Camp",
      isPosted: true,
    },
  ],
  football: [
    {
      id: "fb-1",
      sport: "Football",
      title: "Inter-Faculty Football Final",
      type: "Championship Final",
      date: "18 May 2025",
      time: "04:00 PM – 06:15 PM",
      location: "University Grounds · Main Pitch",
      status: "Upcoming",
      description:
        "The grand finale of the collegiate football championship. The two top faculty powerhouses battle under the stadium lights for university supremacy.",
      flyerImage:
        "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Free Entry · Gates Open 03:00 PM",
      isPosted: true,
    },
    {
      id: "fb-2",
      sport: "Football",
      title: "Friendly: SUSL vs. University of Peradeniya",
      type: "Varsity Derby",
      date: "08 June 2025",
      time: "03:30 PM – 05:45 PM",
      location: "Main Sports Complex",
      status: "Upcoming",
      description:
        "Traditional varsity rivalry match testing tactical depth, high press execution, and new player combinations ahead of the All-Island Games.",
      flyerImage:
        "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Free Admission · Grandstand Open",
      isPosted: true,
    },
    {
      id: "fb-3",
      sport: "Football",
      title: "Freshers' Football Tournament",
      type: "Knockout Cup",
      date: "22 March 2025",
      time: "08:30 AM – 04:30 PM",
      location: "University Grounds",
      status: "Completed",
      description:
        "Knockout tournament welcoming new students to competitive university football and identifying promising talent for the varsity first team.",
      flyerImage:
        "https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Completed · Faculty of Tech Champions",
      isPosted: true,
    },
    {
      id: "fb-4",
      sport: "Football",
      title: "Pre-Season Training Camp",
      type: "Tactical Bootcamp",
      date: "15 February 2025",
      time: "07:00 AM – 02:00 PM",
      location: "Belihuloya Training Grounds",
      status: "Completed",
      description:
        "Comprehensive fitness assessments, video match analysis, and set-piece tactical training for the varsity first and second XI rosters.",
      flyerImage:
        "https://images.unsplash.com/photo-1551958219-acbc608c6377?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Varsity Squad",
      isPosted: true,
    },
  ],
  basketball: [
    {
      id: "bb-1",
      sport: "Basketball",
      title: "Inter-Faculty 5v5 Basketball Championship",
      type: "Championship Tournament",
      date: "20 May 2025",
      time: "05:00 PM – 09:30 PM",
      location: "Indoor Sports Complex · Court 1",
      status: "Upcoming",
      description:
        "Fast-paced full court tournament showcasing high-octane offense, perimeter shooting, and high-flying defense across all faculty teams.",
      flyerImage:
        "https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Free Admission · Bleacher Seating",
      isPosted: true,
    },
    {
      id: "bb-2",
      sport: "Basketball",
      title: "Varsity Invitational: SUSL vs. University of Colombo",
      type: "Invitational Match",
      date: "12 June 2025",
      time: "06:00 PM – 08:30 PM",
      location: "Main Gymnasium Arena",
      status: "Upcoming",
      description:
        "An intense prime-time clash between two of the island's top university basketball teams with full commentary and halftime student performances.",
      flyerImage:
        "https://images.unsplash.com/photo-1519766304817-4f37bda74a29?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Open to University Community",
      isPosted: true,
    },
    {
      id: "bb-3",
      sport: "Basketball",
      title: "Freshers' 3x3 Streetball Showcase",
      type: "3x3 Tournament",
      date: "28 March 2025",
      time: "09:00 AM – 03:00 PM",
      location: "Outdoor Basketball Pavilion",
      status: "Completed",
      description:
        "Exciting 3-on-3 half-court competition designed to discover rookie guards, forwards, and centers for the upcoming varsity season.",
      flyerImage:
        "https://images.unsplash.com/photo-1574623452334-1e0ac2b3ccb4?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Completed · 16 Teams Competed",
      isPosted: true,
    },
  ],
  badminton: [
    {
      id: "bad-1",
      sport: "Badminton",
      title: "All-Island Inter-University Badminton Open",
      type: "National Open",
      date: "25 May 2025",
      time: "09:00 AM – 06:00 PM",
      location: "Indoor Stadium · Wooden Courts",
      status: "Upcoming",
      description:
        "Singles, doubles, and mixed doubles showdown drawing the sharpest collegiate badminton players across Sri Lankan universities.",
      flyerImage:
        "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Free Entry · Spectators Welcome",
      isPosted: true,
    },
    {
      id: "bad-2",
      sport: "Badminton",
      title: "Varsity Shuttle Masters & Squad Trials",
      type: "Ranking Tournament",
      date: "14 June 2025",
      time: "08:30 AM – 02:00 PM",
      location: "Indoor Sports Complex",
      status: "Upcoming",
      description:
        "Official internal seeding tournament determining individual seedings and captaincy rankings for the National University Championship.",
      flyerImage:
        "https://images.unsplash.com/photo-1613918108466-292b78a8ef95?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Internal Seedings",
      isPosted: true,
    },
  ],
  swimming: [
    {
      id: "sw-1",
      sport: "Swimming",
      title: "Inter-Faculty Aquatics Gala 2025",
      type: "Championship Gala",
      date: "21 May 2025",
      time: "08:00 AM – 01:00 PM",
      location: "University Aquatic Center · 50m Pool",
      status: "Upcoming",
      description:
        "Exciting 50m and 100m freestyle, backstroke, butterfly, and medley relays celebrating collegiate swimming excellence.",
      flyerImage:
        "https://images.unsplash.com/photo-1530549387789-4c1017266635?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Free Entry · Poolside Viewing",
      isPosted: true,
    },
    {
      id: "sw-2",
      sport: "Swimming",
      title: "Invitational Inter-University Dual Meet",
      type: "Dual Meet",
      date: "10 June 2025",
      time: "09:00 AM – 02:30 PM",
      location: "University Aquatic Center",
      status: "Upcoming",
      description:
        "A competitive dual meet against visiting varsity swimmers featuring individual medley and synchronized race heats.",
      flyerImage:
        "https://images.unsplash.com/photo-1519315901367-f34ff9154487?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Free Admission",
      isPosted: true,
    },
  ],
  cricket: [
    {
      id: "cr-1",
      sport: "Cricket",
      title: "Inter-Faculty T20 Cricket Championship Final",
      type: "T20 Championship",
      date: "24 May 2025",
      time: "09:30 AM – 04:30 PM",
      location: "University Cricket Stadium",
      status: "Upcoming",
      description:
        "The grand finale of the collegiate T20 season. Big hits, fiery pace bowling, and roaring student fans at the university cricket grounds.",
      flyerImage:
        "https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Free Entry · Pavilions Open",
      isPosted: true,
    },
    {
      id: "cr-2",
      sport: "Cricket",
      title: "Red Bull Campus Cricket Qualifiers",
      type: "National Qualifier",
      date: "15 June 2025",
      time: "08:30 AM – 05:00 PM",
      location: "Main Oval Turf Pitch",
      status: "Upcoming",
      description:
        "Collegiate qualifiers deciding the university representative team for the prestigious national Red Bull Campus Cricket tournament.",
      flyerImage:
        "https://images.unsplash.com/photo-1531415074868-036b1c57e329?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Spectator Seating Available",
      isPosted: true,
    },
  ],
};

/**
 * Returns sport-specific events with 1:1 flyer images,
 * falling back to curated athletic defaults if the sport is unlisted.
 */
export function getSportEvents(sportName: string): SportEvent[] {
  const normalized = sportName.toLowerCase().trim().replace(/\s+/g, "-");
  
  // Direct match
  if (sportEventsDatabase[normalized]) {
    return sportEventsDatabase[normalized];
  }
  
  // Name match against common aliases
  if (normalized.includes("athletic") || normalized.includes("track")) {
    return sportEventsDatabase.athletics;
  }
  if (normalized.includes("football") || normalized.includes("soccer")) {
    return sportEventsDatabase.football;
  }
  if (normalized.includes("basket")) {
    return sportEventsDatabase.basketball;
  }
  if (normalized.includes("badminton")) {
    return sportEventsDatabase.badminton;
  }
  if (normalized.includes("swim")) {
    return sportEventsDatabase.swimming;
  }
  if (normalized.includes("cricket")) {
    return sportEventsDatabase.cricket;
  }

  // Generates custom-titled sport events using the given sport name
  const capitalized = sportName.charAt(0).toUpperCase() + sportName.slice(1);
  return [
    {
      id: `${normalized}-1`,
      sport: capitalized,
      title: `Inter-Faculty ${capitalized} Championship Final`,
      type: "Championship",
      date: "18 May 2025",
      time: "03:30 PM – 06:00 PM",
      location: "University Main Sports Complex",
      status: "Upcoming",
      description: `The culminating championship matchup of the ${capitalized.toLowerCase()} inter-faculty season, pitting the top two collegiate contenders for the trophy.`,
      flyerImage:
        "https://images.unsplash.com/photo-1502904550040-7534597429ae?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Free Entry · Open to All Students",
      isPosted: true,
    },
    {
      id: `${normalized}-2`,
      sport: capitalized,
      title: `Varsity Derby: SUSL vs. University of Peradeniya`,
      type: "Inter-University Friendly",
      date: "08 June 2025",
      time: "09:00 AM – 02:00 PM",
      location: "Main Sports Grounds",
      status: "Upcoming",
      description: `Annual varsity rivalry encounter testing squad depth, teamwork, and tactical execution before the All-Island University Games.`,
      flyerImage:
        "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Open Seating",
      isPosted: true,
    },
    {
      id: `${normalized}-3`,
      sport: capitalized,
      title: `Freshers' ${capitalized} Tournament & Trials`,
      type: "Selection Tournament",
      date: "22 March 2025",
      time: "08:00 AM – 01:30 PM",
      location: "University Grounds",
      status: "Completed",
      description: `Inaugural tournament introducing new batch athletes to collegiate ${capitalized.toLowerCase()} competition and selecting talent for the squad pool.`,
      flyerImage:
        "https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Completed · Squad Selected",
      isPosted: true,
    },
    {
      id: `${normalized}-4`,
      sport: capitalized,
      title: `Pre-Season High-Performance Training Camp`,
      type: "Conditioning Camp",
      date: "15 February 2025",
      time: "07:00 AM – 03:00 PM",
      location: "Belihuloya Training Grounds",
      status: "Completed",
      description: `High-altitude physical conditioning, strategy seminars, and technical skills workshop in Belihuloya to kick off the new season.`,
      flyerImage:
        "https://images.unsplash.com/photo-1565992441121-4367c2967103?auto=format&fit=crop&w=800&h=800&q=80",
      admissionFee: "Varsity Squad Camp",
      isPosted: true,
    },
  ];
}

