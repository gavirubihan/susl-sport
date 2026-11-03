"use client";

import { use, useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import Icon, { type IconName } from "@/components/icons/Icon";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import StatusPill from "@/components/ui/StatusPill";
import SportEventsSection from "@/components/sports/SportEventsSection";
import { sports, sportsCatalog } from "@/data/sports";
import {
  footballTeam,
  footballSchedule,
  footballEvents,
  footballGallery,
} from "@/data/mockSportDetail";
import type { FootballTeamMember, FootballGalleryItem } from "@/types/sport";
import type { PublicHistoricalTeamRecord } from "@/types/roster";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default function SportDetailPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const sportName = resolvedParams.slug || "football";

  const [activeTab, setActiveTab] = useState("Overview");
  const [customLogo, setCustomLogo] = useState<string | null>(null);
  const [galleryPhotos, setGalleryPhotos] = useState<FootballGalleryItem[]>(footballGallery);
  const [selectedMember, setSelectedMember] = useState<FootballTeamMember | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<FootballGalleryItem | null>(null);
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [registrationUnderstood, setRegistrationUnderstood] = useState(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);

  // Historical teams state
  const [historicalTeams, setHistoricalTeams] = useState<
    PublicHistoricalTeamRecord[]
  >([]);
  const [selectedSeason, setSelectedSeason] = useState<string>("");
  const [loadingHistory, setLoadingHistory] = useState<boolean>(true);

  const tabs = ["Overview", "Team", "Practice Timetable", "Events", "Gallery"];
  const tabsContainerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkTabScroll = () => {
    const el = tabsContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 6);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 6);
  };

  useEffect(() => {
    const el = tabsContainerRef.current;
    if (!el) return;
    checkTabScroll();
    el.addEventListener("scroll", checkTabScroll, { passive: true });
    window.addEventListener("resize", checkTabScroll);
    return () => {
      el.removeEventListener("scroll", checkTabScroll);
      window.removeEventListener("resize", checkTabScroll);
    };
  }, []);

  useEffect(() => {
    const el = tabsContainerRef.current;
    if (!el) return;
    const activeBtn = el.querySelector<HTMLButtonElement>('[aria-selected="true"]');
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
    checkTabScroll();
  }, [activeTab]);

  const scrollTabs = (direction: "left" | "right") => {
    const el = tabsContainerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction === "left" ? -150 : 150, behavior: "smooth" });
  };

  const currentSport = sportsCatalog.find(
    (s) =>
      s.name.toLowerCase() === sportName.toLowerCase() ||
      s.name.toLowerCase().replaceAll(" ", "-") === sportName.toLowerCase(),
  );

  const sportMeta = sports.find(
    (s) =>
      s.name.toLowerCase() === sportName.toLowerCase() ||
      s.slug?.toLowerCase() === sportName.toLowerCase() ||
      s.name.toLowerCase().replaceAll(" ", "-") === sportName.toLowerCase(),
  );

  const displayName =
    currentSport?.name ||
    sportMeta?.name ||
    sportName.charAt(0).toUpperCase() + sportName.slice(1).replaceAll("-", " ");

  const scheduleItems = useMemo(() => {
    const isAthletics =
      displayName.toLowerCase().includes("athletic") ||
      sportName.toLowerCase().includes("athletic");
    if (isAthletics) {
      return [
        { day: "Tuesday", time: "4:00 PM – 6:00 PM", location: "University Athletic Track" },
        { day: "Thursday", time: "4:00 PM – 6:00 PM", location: "Main Sports Complex" },
        { day: "Friday", time: "3:30 PM – 5:30 PM", location: "University Athletic Track" },
        { day: "Saturday", time: "7:00 AM – 9:30 AM", location: "Main Track & Field Arena" },
      ];
    }
    return footballSchedule;
  }, [displayName, sportName]);
  const iconName: IconName =
    (currentSport?.icon as IconName) ||
    (sportMeta?.icon as IconName) ||
    "athletics";
  const categoryName = (currentSport?.category || "Team Sports").toUpperCase();

  const heroImage =
    sportMeta?.image ||
    "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=1200&q=80";

  const photoCredit = sportMeta?.photoCredit
    ? sportMeta.photoCredit.toLowerCase().includes("unsplash")
      ? sportMeta.photoCredit
      : `${sportMeta.photoCredit} on Unsplash`
    : "Photo by Steven Lelham on Unsplash";

  const eyebrowCategory =
    currentSport?.filters && currentSport.filters.length > 0
      ? currentSport.filters.map((f) => f.toUpperCase()).join(" · ")
      : sportMeta?.categoryTag || categoryName;

  const heroDescription =
    displayName.toLowerCase() === "athletics"
      ? "Train with purpose, reach your personal best, and represent the university on track and field."
      : currentSport?.description ||
        `Build skill, fitness, and lasting friendships as part of our competitive university ${displayName.toLowerCase()} community.`;

  const activeMembers =
    displayName.toLowerCase() === "athletics"
      ? 248
      : currentSport?.members ||
        (sportMeta?.members ? parseInt(sportMeta.members) : 248);

  useEffect(() => {
    let isMounted = true;
    setLoadingHistory(true);
    fetch(
      `/api/team-history?sport=${encodeURIComponent(displayName)}&public=true`,
    )
      .then((res) => res.json())
      .then((json) => {
        if (!isMounted) return;
        if (json.success && Array.isArray(json.data)) {
          setHistoricalTeams(json.data);
          if (json.data.length > 0) {
            setSelectedSeason(json.data[0].year);
          }
        }
      })
      .catch((err) => {
        console.warn("Failed to load historical teams:", err);
      })
      .finally(() => {
        if (isMounted) setLoadingHistory(false);
      });

    return () => {
      isMounted = false;
    };
  }, [displayName]);

  useEffect(() => {
    let isMounted = true;
    const loadData = () => {
      if (typeof window !== "undefined") {
        const savedLogo = localStorage.getItem(`sport_logo_${sportName.toLowerCase()}`);
        if (savedLogo) setCustomLogo(savedLogo);

        const savedGallery = localStorage.getItem(`sport_gallery_${sportName.toLowerCase()}`);
        if (savedGallery) {
          try {
            const parsed = JSON.parse(savedGallery);
            if (Array.isArray(parsed) && parsed.length > 0) setGalleryPhotos(parsed);
          } catch { }
        }
      }
    };
    loadData();

    // Fetch from backend API so all Normal Users get the uploaded logo and gallery
    fetch(`/api/sports/${encodeURIComponent(sportName.toLowerCase())}`)
      .then((res) => res.json())
      .then((json) => {
        if (!isMounted) return;
        if (json.success) {
          if (json.data?.logo) {
            setCustomLogo(json.data.logo);
          }
          if (Array.isArray(json.data?.gallery) && json.data.gallery.length > 0) {
            setGalleryPhotos(json.data.gallery);
          }
        }
      })
      .catch((err) => console.warn("Failed to fetch sport details from API:", err));

    window.addEventListener("storage", loadData);
    return () => {
      isMounted = false;
      window.removeEventListener("storage", loadData);
    };
  }, [sportName]);

  const currentSelectedHistory =
    historicalTeams.find((h) => h.year === selectedSeason) ||
    historicalTeams[0];

  const closeRegistration = () => {
    setRegistrationOpen(false);
    window.setTimeout(() => {
      setRegistrationUnderstood(false);
      setRegistrationComplete(false);
    }, 180);
  };

  return (
    <div className="min-h-screen bg-slate-50/60 py-8 transition-colors dark:bg-slate-950">
      <div className="mx-auto w-[min(1200px,calc(100%-48px))] max-[720px]:w-[min(100%-32px,1200px)]">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mb-6 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400"
        >
          <Link
            className="hover:text-primary-700 dark:hover:text-primary-400 transition-colors"
            href="/"
          >
            Home
          </Link>
          <span className="text-slate-400">›</span>
          <Link
            className="hover:text-primary-700 dark:hover:text-primary-400 transition-colors"
            href="/sports"
          >
            Sports
          </Link>
          <span className="text-slate-400">›</span>
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {displayName}
          </span>
        </nav>

        {/* Top Hero Card */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          {/* Hero Banner with Background Image */}
          <div className="relative overflow-hidden min-h-[280px] sm:min-h-[320px] md:min-h-[360px] p-6 sm:p-10 md:p-14 flex flex-col justify-center">
            {/* Background Image */}
            <div
              className="absolute inset-0 bg-cover bg-center transition-transform duration-700"
              style={{ backgroundImage: `url(${heroImage})` }}
            />
            {/* Dark Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/75 to-slate-950/40" />

            {/* Photo Credit in top right */}
            {photoCredit && (
              <div className="absolute top-4 right-5 sm:top-5 sm:right-7 z-10 text-[11px] font-normal text-white/50 tracking-wide select-none">
                {photoCredit}
              </div>
            )}

            {/* Content Container */}
            <div className="relative z-10 flex flex-col justify-between gap-6 sm:gap-8 lg:flex-row lg:items-center">
              {/* Left: Squircle Icon/Logo + Eyebrow, Title, Description, Stats */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 sm:gap-6">
                <div className="relative grid h-16 w-16 sm:h-20 sm:w-20 shrink-0 place-items-center rounded-2xl border border-white/10 bg-slate-900/60 text-white shadow-md backdrop-blur-md overflow-hidden">
                  {customLogo || currentSport?.logo ? (
                    <img
                      src={customLogo || currentSport?.logo}
                      alt={`${displayName} logo`}
                      className="h-full w-full object-contain p-2"
                    />
                  ) : (
                    <Icon
                      name={iconName}
                      size={36}
                      className="text-white stroke-[1.75]"
                    />
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[#f2b8c1]">
                      {eyebrowCategory}
                    </span>
                    <span className="ml-1.5 flex items-center gap-1.5 font-semibold normal-case tracking-normal text-emerald-400">
                      <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-emerald-400/30" />
                      <span className="text-slate-300">
                        Open for registration
                      </span>
                    </span>
                  </div>
                  <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
                    {displayName}
                  </h1>
                  <p className="mt-2 max-w-2xl text-xs sm:text-sm text-slate-200 leading-relaxed font-normal">
                    {heroDescription}
                  </p>
                  <div className="mt-3.5 flex flex-wrap items-center gap-5 text-xs text-slate-300">
                    <div className="flex items-center gap-2">
                      <Icon
                        name="people"
                        size={16}
                        className="text-slate-300"
                      />
                      <span>{activeMembers} active members</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Icon
                        name="calendar"
                        size={16}
                        className="text-slate-300"
                      />
                      <span>3 weekly sessions</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Register Button */}
              <button
                onClick={() => setRegistrationOpen(true)}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-[#671c26] shadow-sm transition-all hover:bg-slate-100 hover:shadow-md active:scale-[0.98] cursor-pointer self-start lg:self-center"
                type="button"
              >
                <span>Register for this Sport</span>
                <Icon name="arrow" size={16} />
              </button>
            </div>
          </div>

          {/* Integrated Tabs Navigation inside the Card at the Bottom */}
          <div
            className="relative bg-white px-4 sm:px-8 border-t border-slate-100 dark:bg-slate-900 dark:border-slate-800"
            role="tablist"
            aria-label={`${displayName} information`}
          >
            {/* Left Scroll Gradient Affordance */}
            {canScrollLeft && (
              <div className="absolute left-0 top-0 bottom-0 z-10 flex items-center bg-gradient-to-r from-white via-white/95 to-transparent pl-2 pr-6 dark:from-slate-900 dark:via-slate-900/95 pointer-events-none sm:pointer-events-auto">
                <button
                  type="button"
                  onClick={() => scrollTabs("left")}
                  aria-label="Scroll tabs left"
                  className="hidden sm:grid h-6 w-6 place-items-center rounded-full bg-slate-100 text-slate-600 shadow-xs hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer pointer-events-auto transition-transform active:scale-95"
                >
                  <Icon name="chevron" size={13} className="rotate-180" />
                </button>
              </div>
            )}

            {/* Scrollable Tabs Track - Native scrollbar hidden */}
            <div
              ref={tabsContainerRef}
              className="flex gap-6 sm:gap-8 overflow-x-auto scroll-smooth no-scrollbar [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
            >
              {tabs.map((tab) => (
                <button
                  key={tab}
                  role="tab"
                  aria-selected={activeTab === tab}
                  onClick={() => setActiveTab(tab)}
                  className={`text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer pt-4 pb-3.5 shrink-0 ${
                    activeTab === tab
                      ? "border-b-[3px] border-[#7a1e2b] text-[#7a1e2b] dark:border-primary-400 dark:text-primary-400"
                      : "border-b-[3px] border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                  type="button"
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Right Scroll Gradient & Visual Indicator */}
            {canScrollRight && (
              <div className="absolute right-0 top-0 bottom-0 z-10 flex items-center bg-gradient-to-l from-white via-white/95 to-transparent pr-2 pl-8 dark:from-slate-900 dark:via-slate-900/95 pointer-events-none sm:pointer-events-auto">
                <button
                  type="button"
                  onClick={() => scrollTabs("right")}
                  aria-label="Scroll tabs right"
                  className="hidden sm:grid h-6 w-6 place-items-center rounded-full bg-slate-100 text-slate-600 shadow-xs hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer pointer-events-auto transition-transform active:scale-95"
                >
                  <Icon name="chevron" size={13} />
                </button>

                {/* Mobile scroll affordance indicator */}
                <div className="sm:hidden flex items-center gap-1 text-[10px] font-bold text-primary-800 dark:text-primary-400 bg-primary-50/90 dark:bg-primary-950/90 px-2 py-0.5 rounded-full border border-primary-200/60 shadow-xs">
                  <span>Scroll</span>
                  <Icon name="chevron" size={10} />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Tab Content Panel */}
        <section className="pt-6 pb-12" role="tabpanel">
          {/* OVERVIEW TAB */}
          {activeTab === "Overview" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
              {/* About the Sport Card */}
              <article className="rounded-2xl border border-slate-200/80 bg-white p-7 sm:p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <span className="text-xs font-bold uppercase tracking-wider text-primary-800 dark:text-primary-400">
                  About the sport
                </span>
                <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {displayName} at Sabaragamuwa
                </h2>
                <p className="mt-4 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  The university {displayName.toLowerCase()} programme welcomes
                  students who want to compete, develop their game, or simply
                  become part of an active sporting community. Our teams train
                  throughout the academic year and represent the university at
                  inter-university and regional competitions.
                </p>
                <p className="mt-4 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Training combines technical development, tactical sessions,
                  match preparation, and strength conditioning. New players can
                  attend an open practice before completing registration.
                </p>

                <div className="mt-8 grid grid-cols-3 gap-4 rounded-xl border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/40">
                  <div>
                    <strong className="block text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                      3
                    </strong>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Competitive teams
                    </span>
                  </div>
                  <div>
                    <strong className="block text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                      {currentSport?.members || 109}
                    </strong>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Active members
                    </span>
                  </div>
                  <div>
                    <strong className="block text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                      12
                    </strong>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Fixtures this season
                    </span>
                  </div>
                </div>
              </article>

              {/* Team Contact Card */}
              <aside className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-primary-800 dark:text-primary-400">
                    Team contact
                  </span>
                  <div className="mt-5 flex items-center gap-3.5">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-primary-100/80 bg-primary-50 font-bold text-sm text-primary-900 dark:border-primary-900/60 dark:bg-primary-950/60 dark:text-primary-300">
                      SW
                    </span>
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100">
                        Coach S. Wijesinghe
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Head {displayName} Coach
                      </p>
                    </div>
                  </div>

                  <div className="my-5 border-t border-slate-100 dark:border-slate-800" />

                  <div className="flex flex-col gap-3 text-xs text-slate-600 dark:text-slate-400">
                    <a
                      href={`mailto:${sportName}@sab.ac.lk`}
                      className="flex items-center gap-2.5 text-slate-600 hover:text-primary-700 dark:text-slate-300 dark:hover:text-primary-400 transition-colors"
                    >
                      <Icon name="mail" size={16} className="text-slate-400" />
                      <span>{sportName.toLowerCase()}@sab.ac.lk</span>
                    </a>
                    <p className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
                      <Icon
                        name="location"
                        size={16}
                        className="text-slate-400"
                      />
                      <span>Department of Physical Education</span>
                    </p>
                  </div>
                </div>

                <div className="mt-6 rounded-xl bg-slate-50 p-3 text-[11.5px] text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                  Office hours: Monday–Friday, 9:00 AM–4:00 PM
                </div>
              </aside>
            </div>
          )}

          {/* TEAM TAB */}
          {activeTab === "Team" && (
            <div className="flex flex-col gap-8">
              {/* Current Active Squad - Meet the team */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-7 sm:p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-primary-800 dark:text-primary-400">
                      Public roster
                    </span>
                    <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                      Meet the team
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Only public team information is shown here.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {footballTeam.map((member) => (
                    <button
                      key={member.name}
                      aria-label={`View public profile for ${member.name}`}
                      className="group flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:-translate-y-1 hover:border-primary-300 hover:shadow-md cursor-pointer dark:border-slate-800 dark:bg-slate-900"
                      onClick={() => setSelectedMember(member)}
                      type="button"
                    >
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-50 font-bold text-primary-700 dark:bg-primary-950/60 dark:text-primary-300">
                          {member.initials}
                        </span>
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {member.role}
                          </span>
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {member.name}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {member.position} · No. {member.number}
                          </p>
                        </div>
                      </div>
                      <span className="text-slate-400 transition-transform group-hover:translate-x-1">
                        <Icon name="chevron" size={17} />
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Team History / Previous Teams Section */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-7 sm:p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end border-b border-slate-100 pb-5 dark:border-slate-800">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-primary-800 dark:text-primary-400">
                      Archived Rosters
                    </span>
                    <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                      Team History
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Browse verified team rosters from previous academic years
                      and seasons.
                    </p>
                  </div>

                  {historicalTeams.length > 0 && (
                    <div className="flex items-center gap-2 self-start sm:self-end">
                      <label
                        htmlFor="historySeasonSelect"
                        className="text-xs font-semibold text-slate-600 dark:text-slate-300"
                      >
                        Season:
                      </label>
                      <select
                        id="historySeasonSelect"
                        value={selectedSeason}
                        onChange={(e) => setSelectedSeason(e.target.value)}
                        className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        {historicalTeams.map((ht) => (
                          <option key={ht.id} value={ht.year}>
                            Season {ht.year} ({ht.memberCount} Players)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Season selection pills */}
                {historicalTeams.length > 1 && (
                  <div className="mb-6 flex flex-wrap gap-2">
                    {historicalTeams.map((ht) => {
                      const isCurrent = ht.year === selectedSeason;
                      return (
                        <button
                          key={ht.id}
                          type="button"
                          onClick={() => setSelectedSeason(ht.year)}
                          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${isCurrent
                              ? "bg-[#671c26] text-white shadow-xs"
                              : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:border-slate-700"
                            }`}
                        >
                          <Icon name="trophy" size={14} />
                          <span>Season {ht.year}</span>
                          <span
                            className={`rounded-full px-2 py-0.2 text-[10px] ${isCurrent
                                ? "bg-white/20 text-white"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                              }`}
                          >
                            {ht.memberCount}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Historical Team Table */}
                {loadingHistory ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    Loading historical rosters...
                  </div>
                ) : currentSelectedHistory &&
                  currentSelectedHistory.members.length > 0 ? (
                  <div>
                    <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center rounded-xl bg-slate-50/80 px-4 py-3 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary-100 font-bold text-primary-800 dark:bg-primary-950 dark:text-primary-300 text-xs">
                          {currentSelectedHistory.year.slice(2, 4)}
                        </span>
                        <div>
                          <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                            Season {currentSelectedHistory.year} Official Roster
                          </strong>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            Verified historical snapshot ·{" "}
                            {currentSelectedHistory.memberCount} players
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-slate-400">
                        Archived{" "}
                        {new Date(
                          currentSelectedHistory.createdAt,
                        ).toLocaleDateString("en-GB", {
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                            <tr>
                              <th className="px-5 py-3.5 w-12 text-center">
                                No.
                              </th>
                              <th className="px-5 py-3.5">Player Name</th>
                              <th className="px-5 py-3.5">
                                Team Role / Position
                              </th>
                              <th className="px-5 py-3.5">Faculty / Batch</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                            {currentSelectedHistory.members.map(
                              (member, index) => (
                                <tr
                                  key={member.id}
                                  className="hover:bg-slate-50/60 transition-colors dark:hover:bg-slate-800/40"
                                >
                                  <td className="px-5 py-3.5 text-center font-mono font-bold text-slate-400">
                                    {index + 1}
                                  </td>
                                  <td className="px-5 py-3.5">
                                    <strong className="text-slate-900 dark:text-slate-100">
                                      {member.name}
                                    </strong>
                                  </td>
                                  <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                                    {member.position}
                                  </td>
                                  <td className="px-5 py-3.5 text-slate-500 text-[11.5px] dark:text-slate-400">
                                    {member.faculty || "-"}{" "}
                                    {member.batch ? `(${member.batch})` : ""}
                                  </td>
                                </tr>
                              ),
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="py-12 text-center">
                    <span className="grid h-12 w-12 mx-auto place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500 mb-3">
                      <Icon name="calendar" size={24} />
                    </span>
                    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      No historical team records available
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                      Archived rosters for past seasons will appear here once
                      saved by the sports administrator.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PRACTICE TIMETABLE TAB */}
          {activeTab === "Practice Timetable" && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-7 md:p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              {/* Header */}
              <div className="mb-6 flex flex-col justify-between gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-primary-800 dark:text-primary-400">
                    Weekly sessions
                  </span>
                  <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                    Practice timetable
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Scheduled training sessions for varsity squads and active members.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 self-start sm:self-auto rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                  <span>{scheduleItems.length} active sessions</span>
                </div>
              </div>

              {/* MOBILE VIEW (Sleek session cards for screens < 640px) */}
              <div className="flex flex-col gap-3 sm:hidden">
                {scheduleItems.map((session, index) => (
                  <div
                    key={`${session.day}-${index}`}
                    className="flex items-start gap-3.5 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900/60"
                  >
                    {/* Day Pill */}
                    <div className="flex flex-col items-center justify-center w-12 h-12 rounded-xl bg-primary-50 text-primary-800 dark:bg-primary-950/60 dark:text-primary-300 border border-primary-200/50 dark:border-primary-800/40 shrink-0 font-bold">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                        {session.day.slice(0, 3)}
                      </span>
                      <Icon name="calendar" size={13} className="mt-0.5 text-primary-600 dark:text-primary-400" />
                    </div>

                    {/* Details Column */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                          {session.day}
                        </h3>
                        <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                          Active
                        </span>
                      </div>

                      <div className="mt-1.5 space-y-1 text-xs">
                        <p className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                          <Icon name="clock" size={13} className="text-primary-700 dark:text-primary-400 shrink-0" />
                          <span>{session.time}</span>
                        </p>
                        <p className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 truncate">
                          <Icon name="location" size={13} className="text-slate-400 shrink-0" />
                          <span className="truncate">{session.location}</span>
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* TABLET & DESKTOP VIEW (Refined timetable table for screens >= 640px) */}
              <div className="hidden sm:block overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                    <tr>
                      <th className="px-5 py-3.5">Day</th>
                      <th className="px-5 py-3.5">Time</th>
                      <th className="px-5 py-3.5">Location</th>
                      <th className="px-5 py-3.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                    {scheduleItems.map((session, index) => (
                      <tr
                        key={`${session.day}-${index}`}
                        className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-5 py-3.5 font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                          <span className="grid h-6 w-6 place-items-center rounded-md bg-primary-50 text-primary-800 text-[11px] font-extrabold dark:bg-primary-950 dark:text-primary-300">
                            {session.day.slice(0, 2)}
                          </span>
                          <span>{session.day}</span>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                            <Icon name="clock" size={13} className="text-primary-700 dark:text-primary-400 shrink-0" />
                            <span>{session.time}</span>
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="flex items-center gap-1.5">
                            <Icon name="location" size={14} className="text-slate-400 shrink-0" />
                            <span>{session.location}</span>
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                            Active
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Informational Footer Notice */}
              <div className="mt-4 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Icon name="shield" size={14} className="text-slate-400 shrink-0" />
                <span>Training times and venue allocations may adjust during tournaments and examination periods.</span>
              </div>
            </div>
          )}

          {/* EVENTS TAB */}
          {activeTab === "Events" && (
            <SportEventsSection
              sportName={sportName}
              displayName={displayName}
            />
          )}

          {/* GALLERY TAB */}
          {activeTab === "Gallery" && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-7 sm:p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-6">
                <span className="text-xs font-bold uppercase tracking-wider text-primary-800 dark:text-primary-400">
                  Public gallery
                </span>
                <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {displayName} in action
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Highlights from training, competitions, and community events.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                {galleryPhotos.map((photo, index) => (
                  <button
                    key={photo.src}
                    aria-label={`Open photo: ${photo.title}`}
                    className={`group relative overflow-hidden rounded-xl bg-slate-900 cursor-pointer ${
                      index === 0
                        ? "sm:col-span-2 sm:row-span-2 min-h-[300px]"
                        : "h-56"
                    }`}
                    onClick={() => setSelectedPhoto(photo)}
                    type="button"
                  >
                    <img
                      alt={photo.caption}
                      loading="lazy"
                      src={photo.src}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent p-4 flex flex-col justify-end text-left text-white opacity-90 transition-opacity group-hover:opacity-100">
                      <strong className="text-sm font-bold">
                        {photo.title}
                      </strong>
                      <small className="text-xs text-slate-300">
                        {photo.caption}
                      </small>
                    </div>
                  </button>
                ))}
              </div>
              <p className="mt-4 text-xs text-slate-400">
                Public gallery photos are reviewed by the Department of Physical
                Education before publication.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* TEAM MEMBER PROFILE MODAL */}
      <Modal
        isOpen={Boolean(selectedMember)}
        onClose={() => setSelectedMember(null)}
        size="md"
        ariaLabelledBy="member-dialog-title"
      >
        {selectedMember && (
          <div>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <span className="grid h-14 w-14 place-items-center rounded-full bg-primary-100 text-lg font-bold text-primary-800 dark:bg-primary-950 dark:text-primary-300">
                  {selectedMember.initials}
                </span>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                    {selectedMember.role}
                  </span>
                  <h2
                    id="member-dialog-title"
                    className="text-xl font-bold text-slate-900 dark:text-slate-100"
                  >
                    {selectedMember.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedMember.position} · Squad No.{" "}
                    {selectedMember.number}
                  </p>
                </div>
              </div>
              <button
                aria-label="Close team member profile"
                autoFocus
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
                onClick={() => setSelectedMember(null)}
                type="button"
              >
                <Icon name="x" size={19} />
              </button>
            </div>

            <div className="my-5 grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center dark:border-slate-800 dark:bg-slate-800/50">
              <div>
                <span className="block text-[10px] uppercase text-slate-400">
                  Appearances
                </span>
                <strong className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                  {selectedMember.appearances}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-slate-400">
                  With the team
                </span>
                <strong className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                  {selectedMember.year}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-slate-400">
                  Preferred foot
                </span>
                <strong className="text-lg font-extrabold text-slate-900 dark:text-slate-100">
                  {selectedMember.preferredFoot}
                </strong>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Player profile
              </span>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {selectedMember.bio}
              </p>
            </div>

            {selectedMember.role === "Team Captain" && (
              <div className="mt-5 rounded-xl border border-primary-200/80 bg-primary-50/60 p-4 dark:border-primary-900 dark:bg-primary-950/40">
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                  Captain contact
                </span>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  For public team and fixture enquiries
                </p>
                <div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold">
                  <a
                    href={`mailto:${selectedMember.email}`}
                    className="flex items-center gap-1.5 text-primary-700 hover:underline dark:text-primary-300"
                  >
                    <Icon name="mail" size={16} />
                    <span>{selectedMember.email}</span>
                  </a>
                  <a
                    href={`tel:${selectedMember.phone?.replaceAll(" ", "")}`}
                    className="flex items-center gap-1.5 text-primary-700 hover:underline dark:text-primary-300"
                  >
                    <Icon name="phone" size={16} />
                    <span>{selectedMember.phone}</span>
                  </a>
                </div>
              </div>
            )}

            <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-400 dark:border-slate-800">
              <Icon name="shield" size={16} />
              <p>
                This public profile excludes student IDs, personal addresses,
                registration records, and other private student information.
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* GALLERY LIGHTBOX MODAL */}
      <Modal
        isOpen={Boolean(selectedPhoto)}
        onClose={() => setSelectedPhoto(null)}
        size="lg"
        ariaLabelledBy="gallery-dialog-title"
      >
        {selectedPhoto && (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2
                id="gallery-dialog-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100"
              >
                {selectedPhoto.title}
              </h2>
              <button
                aria-label="Close photo"
                autoFocus
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
                onClick={() => setSelectedPhoto(null)}
                type="button"
              >
                <Icon name="x" size={20} />
              </button>
            </div>
            <img
              alt={selectedPhoto.caption}
              src={selectedPhoto.src}
              className="max-h-[60vh] w-full rounded-lg object-contain"
            />
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <p>{selectedPhoto.caption}</p>
              <span>Photo by {selectedPhoto.credit} on Unsplash</span>
            </div>
          </div>
        )}
      </Modal>

      {/* REGISTRATION MODAL */}
      <Modal
        isOpen={registrationOpen}
        onClose={closeRegistration}
        size="md"
        ariaLabelledBy="registration-dialog-title"
      >
        <div>
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <span className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
              <span className="flex h-6 w-6 items-center justify-center overflow-hidden rounded-md text-primary-700 dark:text-primary-400">
                {customLogo || currentSport?.logo ? (
                  <img
                    src={customLogo || currentSport?.logo}
                    alt=""
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <Icon name={iconName} size={22} />
                )}
              </span>
              <span>Register for {displayName}</span>
            </span>
            <button
              aria-label="Close registration dialog"
              autoFocus
              className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
              onClick={closeRegistration}
              type="button"
            >
              <Icon name="x" size={19} />
            </button>
          </div>

          {registrationComplete ? (
            <div className="flex flex-col items-center py-6 text-center">
              <span className="mb-3 grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                <Icon name="check" size={28} />
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                Interest recorded
              </span>
              <h2
                id="registration-dialog-title"
                className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100"
              >
                You're registered!
              </h2>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Your interest in {displayName} has been sent to the Department
                of Physical Education.
              </p>
              <Button
                variant="primary"
                className="mt-6"
                onClick={() => {
                  closeRegistration();
                  setActiveTab("Overview");
                }}
              >
                <span>View My Registrations</span>
                <Icon name="arrow" size={16} />
              </Button>
            </div>
          ) : (
            <div className="py-4">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                We'll use the student details connected to your verified Sports
                Portal account for this registration.
              </p>
              <div className="my-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50">
                <div>
                  <span className="block text-[10px] text-slate-400">
                    Student name
                  </span>
                  <strong className="font-bold text-slate-800 dark:text-slate-200">
                    Kasun Perera
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">
                    Index number
                  </span>
                  <strong className="font-bold text-slate-800 dark:text-slate-200">
                    22CIS0275
                  </strong>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                <Icon name="shield" size={17} />
                <p>Registration is separate from official team membership.</p>
              </div>

              <label className="mt-4 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={registrationUnderstood}
                  onChange={(event) =>
                    setRegistrationUnderstood(event.target.checked)
                  }
                  className="rounded border-slate-300 text-primary-700 focus:ring-primary-700"
                />
                <span>
                  I understand this is a registration of interest, not a team
                  placement
                </span>
              </label>

              <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <Button variant="ghost" onClick={closeRegistration} size="sm">
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  disabled={!registrationUnderstood}
                  onClick={() => setRegistrationComplete(true)}
                  size="sm"
                >
                  Confirm Registration
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
