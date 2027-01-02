"use client";

import { use, useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import Icon from "@/components/icons/Icon";
import SportLogo from "@/components/icons/SportLogo";
import AppImage from "@/components/ui/AppImage";
import Button from "@/components/ui/Button";
import IconButton from "@/components/ui/IconButton";
import Dropdown from "@/components/ui/Dropdown";
import Modal from "@/components/ui/Modal";
import EmptyState from "@/components/ui/EmptyState";
import { SportDetailSkeleton } from "@/components/ui/Skeleton";
import SportEventsSection from "@/components/sports/SportEventsSection";
import { useAuth } from "@/hooks/useAuth";
import { listMyRegistrations, registerForSport } from "@/lib/services/registrations";
import type { RegistrationStatus } from "@/lib/contracts/registrations";
import {
  formatIsoDate,
  getFallbackSportCover,
  getInitials,
} from "@/lib/utils/sportIcon";
import type { PublicSportBundle, PublicTeamMember } from "@/lib/contracts/sports";
import {
  TEAM_ROLES,
  type PublicHistoricalTeamMember,
  type PublicHistoricalTeamRecord,
} from "@/lib/contracts/roster";

const ROLE_ORDER = new Map<string, number>(TEAM_ROLES.map((r, i) => [r, i]));

function sortTeamByRole(members: PublicTeamMember[]): PublicTeamMember[] {
  return [...members].sort((a, b) => {
    const roleDiff = (ROLE_ORDER.get(a.role) ?? 99) - (ROLE_ORDER.get(b.role) ?? 99);
    if (roleDiff !== 0) return roleDiff;
    return a.fullName.localeCompare(b.fullName);
  });
}

type PageProps = {
  params: Promise<{ slug: string }>;
};

type GalleryPhoto = {
  id: string;
  src: string;
  title: string;
  caption: string;
};

interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: { code?: string; message?: string };
}

export default function SportDetailPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const slug = (resolvedParams.slug || "").toLowerCase();

  const { user, isAuthenticated, isSuperAdmin, sportIds } = useAuth();

  const [bundle, setBundle] = useState<PublicSportBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [activeTab, setActiveTab] = useState("Overview");
  const [activeTeamTab, setActiveTeamTab] = useState<string>("");
  const [activeHistoryRosterId, setActiveHistoryRosterId] = useState<string>("");
  const [practiceRosterFilter, setPracticeRosterFilter] = useState<string>("all");
  const [selectedMember, setSelectedMember] = useState<PublicTeamMember | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<GalleryPhoto | null>(null);

  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [registrationUnderstood, setRegistrationUnderstood] = useState(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [regError, setRegError] = useState("");
  const [myRegistrationStatus, setMyRegistrationStatus] = useState<RegistrationStatus | null>(null);
  const [checkingRegistration, setCheckingRegistration] = useState(false);

  const [historicalTeams, setHistoricalTeams] = useState<PublicHistoricalTeamRecord[]>([]);
  const [selectedSeason, setSelectedSeason] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(true);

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
  }, [bundle]);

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

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setNotFound(false);
    setLoadError("");
    setLoadingHistory(true);

    const fetchBundle = fetch(`/api/sports/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (res.status === 404) {
          if (isMounted) setNotFound(true);
          return;
        }
        const json = (await res.json().catch(() => null)) as ApiEnvelope<PublicSportBundle> | null;
        if (!res.ok || !json?.ok || !json.data) {
          throw new Error(json?.error?.message ?? "Failed to load sport details.");
        }
        if (isMounted) setBundle(json.data);
      })
      .catch((err) => {
        if (isMounted) {
          setLoadError(err instanceof Error ? err.message : "Failed to load sport details.");
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    const fetchHistory = fetch(`/api/team-history?sportId=${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) return;
        const json = (await res.json().catch(() => null)) as ApiEnvelope<
          PublicHistoricalTeamRecord[]
        > | null;
        if (isMounted && json?.ok && Array.isArray(json.data)) {
          setHistoricalTeams(json.data);
          if (json.data.length > 0) {
            setSelectedSeason(json.data[0].year);
          }
        }
      })
      .catch((err) => {
        console.warn("Failed to load team history:", err);
      })
      .finally(() => {
        if (isMounted) setLoadingHistory(false);
      });

    void Promise.all([fetchBundle, fetchHistory]);

    return () => {
      isMounted = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!isAuthenticated || isSuperAdmin || !user?.uid) {
      setMyRegistrationStatus(null);
      setCheckingRegistration(false);
      return;
    }

    let isMounted = true;
    setCheckingRegistration(true);

    listMyRegistrations()
      .then((items) => {
        if (!isMounted) return;
        const match = items.find((item) => item.sportId === slug);
        setMyRegistrationStatus(match?.status ?? null);
      })
      .catch((err) => {
        if (isMounted) {
          console.warn("Failed to check existing registration:", err);
          setMyRegistrationStatus(null);
        }
      })
      .finally(() => {
        if (isMounted) setCheckingRegistration(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated, isSuperAdmin, user?.uid, slug]);

  const galleryPhotos = useMemo<GalleryPhoto[]>(() => {
    if (!bundle) return [];
    const items: GalleryPhoto[] = [];
    if (bundle.sport.coverImageUrl) {
      items.push({
        id: "cover",
        src: bundle.sport.coverImageUrl,
        title: `${bundle.sport.name} Cover`,
        caption: `${bundle.sport.participationType} · ${bundle.sport.venueType}`,
      });
    }
    const allEvents = [...bundle.events.upcoming, ...bundle.events.past];
    for (const ev of allEvents) {
      if (ev.postImage) {
        items.push({
          id: ev.id,
          src: ev.postImage,
          title: ev.title,
          caption: `${formatIsoDate(ev.date)} · ${ev.location}`,
        });
      }
    }
    return items;
  }, [bundle]);

  const rosterTabs = useMemo(() => {
    if (!bundle) return [] as Array<{ id: string; name: string; description: string | null; members: PublicTeamMember[] }>;

    const { rosters, team } = bundle;
    if (rosters.length > 0) {
      const grouped = new Map<string, PublicTeamMember[]>(rosters.map((r) => [r.id, []]));
      const unmapped: PublicTeamMember[] = [];
      const hasMale = grouped.has("male");
      const hasFemale = grouped.has("female");

      for (const member of team) {
        if (member.rosterId && grouped.has(member.rosterId)) {
          grouped.get(member.rosterId)!.push(member);
        } else if (!member.rosterId && member.gender === "Male" && hasMale) {
          grouped.get("male")!.push(member);
        } else if (!member.rosterId && member.gender === "Female" && hasFemale) {
          grouped.get("female")!.push(member);
        } else {
          unmapped.push(member);
        }
      }

      const tabsList = rosters.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        members: sortTeamByRole(grouped.get(r.id) ?? []),
      }));
      if (unmapped.length > 0) {
        tabsList.push({
          id: "other",
          name: "Other Squad Members",
          description: null,
          members: sortTeamByRole(unmapped),
        });
      }
      return tabsList;
    }

    // Legacy fallback when a sport has not been migrated to rosters subcollection yet.
    const male = sortTeamByRole(team.filter((m) => m.gender === "Male"));
    const female = sortTeamByRole(team.filter((m) => m.gender === "Female"));
    const other = sortTeamByRole(team.filter((m) => m.gender !== "Male" && m.gender !== "Female"));
    const legacyTabs = [
      { id: "male", name: "Men's Team", description: null, members: male },
      { id: "female", name: "Women's Team", description: null, members: female },
    ];
    if (other.length > 0) {
      legacyTabs.push({ id: "other", name: "Squad", description: null, members: other });
    }
    return legacyTabs;
  }, [bundle]);

  useEffect(() => {
    if (rosterTabs.length === 0) return;
    if (activeTeamTab && rosterTabs.some((t) => t.id === activeTeamTab)) return;
    const firstNonEmpty = rosterTabs.find((t) => t.members.length > 0);
    setActiveTeamTab((firstNonEmpty ?? rosterTabs[0]).id);
  }, [rosterTabs, activeTeamTab]);

  const rosterNameById = useMemo(() => {
    const map = new Map<string, string>();
    if (!bundle) return map;
    for (const r of bundle.rosters) {
      map.set(r.id, r.name);
    }
    return map;
  }, [bundle]);

  const historyByYear = useMemo(() => {
    const map = new Map<string, PublicHistoricalTeamRecord[]>();
    for (const rec of historicalTeams) {
      if (!map.has(rec.year)) map.set(rec.year, []);
      map.get(rec.year)!.push(rec);
    }
    return Array.from(map.entries()).map(([year, records]) => ({
      year,
      records,
      totalMembers: records.reduce((sum, r) => sum + r.memberCount, 0),
    }));
  }, [historicalTeams]);

  const currentSeasonGroup =
    historyByYear.find((g) => g.year === selectedSeason) ?? historyByYear[0] ?? null;

  useEffect(() => {
    if (!currentSeasonGroup) {
      setActiveHistoryRosterId("");
      return;
    }
    if (
      activeHistoryRosterId &&
      currentSeasonGroup.records.some((r) => r.id === activeHistoryRosterId)
    ) {
      return;
    }
    setActiveHistoryRosterId(currentSeasonGroup.records[0]?.id ?? "");
  }, [currentSeasonGroup, activeHistoryRosterId]);

  const currentSelectedHistory =
    currentSeasonGroup?.records.find((r) => r.id === activeHistoryRosterId) ??
    currentSeasonGroup?.records[0] ??
    null;

  const closeRegistration = () => {
    setRegistrationOpen(false);
    window.setTimeout(() => {
      setRegistrationUnderstood(false);
      setRegistrationComplete(false);
      setRegError("");
      setRegistering(false);
    }, 180);
  };

  const handleConfirmRegistration = async () => {
    if (!bundle) return;
    setRegistering(true);
    setRegError("");
    try {
      await registerForSport(bundle.sport.slug);
      setMyRegistrationStatus("active");
      setRegistrationComplete(true);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : "Registration failed. Please try again.");
    } finally {
      setRegistering(false);
    }
  };

  if (loading) {
    return <SportDetailSkeleton slug={slug} />;
  }

  if (notFound || (!bundle && !loadError)) {
    return (
      <div className="min-h-[70vh] bg-slate-50/60 py-20 dark:bg-slate-950">
        <div className="mx-auto w-[min(720px,calc(100%-32px))]">
          <EmptyState
            icon="trophy"
            title="Sport not found"
            description="This sport may have been archived or the link may be incorrect."
            action={
              <Link href="/sports">
                <Button variant="primary" size="sm">
                  Back to Sports Directory
                </Button>
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  if (loadError || !bundle) {
    return (
      <div className="min-h-[70vh] bg-slate-50/60 py-20 dark:bg-slate-950">
        <div className="mx-auto w-[min(720px,calc(100%-32px))]">
          <EmptyState
            icon="shield"
            title="Unable to load sport"
            description={loadError || "Please try again shortly."}
            action={
              <Link href="/sports">
                <Button variant="primary" size="sm">
                  Back to Sports Directory
                </Button>
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  const { sport, team, practiceSessions, events } = bundle;
  const heroImage = sport.coverImageUrl || getFallbackSportCover(sport.slug);
  const canManageSport = isSuperAdmin || sportIds.includes(sport.slug);

  const selectedTeamTabObj =
    rosterTabs.find((t) => t.id === activeTeamTab) ?? rosterTabs[0] ?? null;

  const practiceRosterOptions = Array.from(
    new Set(practiceSessions.map((s) => s.rosterId).filter((v): v is string => Boolean(v)))
  );
  const filteredPracticeSessions =
    practiceRosterFilter === "all"
      ? practiceSessions
      : practiceSessions.filter(
          (s) => s.rosterId === null || s.rosterId === practiceRosterFilter
        );

  const renderMemberGrid = (list: PublicTeamMember[]) => (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
      {list.map((member) => (
        <button
          key={member.id}
          aria-label={`View public profile for ${member.fullName}`}
          className="group flex min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-colors hover:border-primary-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
          onClick={() => setSelectedMember(member)}
          type="button"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-50 font-bold text-primary-700 dark:bg-primary-950/60 dark:text-primary-300">
              {getInitials(member.fullName)}
            </span>
            <div className="min-w-0">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {member.role}
              </span>
              <h3 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                {member.fullName}
              </h3>
              {(member.position || member.jerseyNumber) && (
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {[member.position, member.jerseyNumber ? `No. ${member.jerseyNumber}` : ""]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </div>
          </div>
          <span className="shrink-0 text-slate-500 transition-transform group-hover:translate-x-1 dark:text-slate-400">
            <Icon name="chevron" size={17} />
          </span>
        </button>
      ))}
    </div>
  );

  const renderHistoryTable = (list: PublicHistoricalTeamMember[]) => (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      {/* Mobile card list */}
      <ul className="divide-y divide-slate-100 sm:hidden dark:divide-slate-800">
        {list.map((member, index) => (
          <li key={`${member.name}-${index}`} className="p-3.5 text-sm">
            <div className="flex items-start justify-between gap-2">
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                {index + 1}. {member.name}
              </strong>
              {member.jerseyNumber && (
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  #{member.jerseyNumber}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              {[member.position, member.category].filter(Boolean).join(" · ") || "—"}
            </p>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
            <tr>
              <th className="w-12 px-5 py-3.5 text-center">No.</th>
              <th className="px-5 py-3.5">Player Name</th>
              <th className="px-5 py-3.5">Role / Position</th>
              <th className="px-5 py-3.5">Category</th>
              <th className="px-5 py-3.5">Jersey</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-300">
            {list.map((member, index) => (
              <tr
                key={`${member.name}-${index}`}
                className="transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
              >
                <td className="px-5 py-3.5 text-center font-mono font-bold text-slate-400">
                  {index + 1}
                </td>
                <td className="px-5 py-3.5">
                  <strong className="text-slate-900 dark:text-slate-100">{member.name}</strong>
                </td>
                <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                  {member.position || "—"}
                </td>
                <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                  {member.category || "-"}
                </td>
                <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                  {member.jerseyNumber ? `#${member.jerseyNumber}` : "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-slate-50/60 py-4 transition-colors sm:py-8 dark:bg-slate-950">
      <div className="page-container">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mb-3.5 flex items-center gap-2 text-xs text-slate-500 sm:mb-6 dark:text-slate-400"
        >
          <Link
            className="transition-colors hover:text-primary-700 dark:hover:text-primary-400"
            href="/"
          >
            Home
          </Link>
          <span className="text-slate-500 dark:text-slate-400">›</span>
          <Link
            className="transition-colors hover:text-primary-700 dark:hover:text-primary-400"
            href="/sports"
          >
            Sports
          </Link>
          <span className="text-slate-500 dark:text-slate-400">›</span>
          <span className="font-semibold text-slate-800 dark:text-slate-200">{sport.name}</span>
        </nav>

        {/* Top Hero Card */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="relative flex min-h-[220px] flex-col justify-center overflow-hidden p-5 sm:min-h-[320px] sm:p-10 md:min-h-[360px] md:p-14">
            <AppImage
              src={heroImage}
              alt=""
              fill
              priority
              sizes="100vw"
              cloudinary={{ width: 1400, crop: "limit" }}
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/75 to-slate-950/40" />

            <div className="relative z-10 flex flex-col justify-between gap-5 sm:gap-8 lg:flex-row lg:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-3.5 sm:gap-5">
                  <SportLogo
                    logoUrl={sport.logoUrl}
                    name={sport.name}
                    slug={sport.slug}
                    variant="hero"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold uppercase tracking-wider text-slate-300">
                      <span className="text-xs font-bold uppercase tracking-widest text-primary-200">
                        {sport.participationType} · {sport.venueType}
                      </span>
                      <span className="flex items-center gap-1.5 font-semibold normal-case tracking-normal text-emerald-400">
                        <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-emerald-400/30" />
                        <span className="text-slate-200">Open for registration</span>
                      </span>
                    </div>
                    <h1 className="mt-1 truncate text-2xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
                      {sport.name}
                    </h1>
                  </div>
                </div>

                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-200 sm:mt-3.5 sm:pl-[100px]">
                  {sport.description}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-300 sm:pl-[100px]">
                  <div className="flex items-center gap-2">
                    <Icon name="people" size={16} className="text-slate-300" />
                    <span>{team.length} squad members</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Icon name="calendar" size={16} className="text-slate-300" />
                    <span>{practiceSessions.length} weekly sessions</span>
                  </div>
                </div>
              </div>

              <div className="flex w-full shrink-0 flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center lg:self-center">
                {canManageSport && (
                  <Link
                    href={`/admin/${sport.slug}`}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold shadow-sm transition-colors sm:w-auto sm:py-3.5 ${
                      isSuperAdmin
                        ? "bg-white text-primary-800 hover:bg-slate-100 hover:shadow-md"
                        : "border border-white/35 bg-white/15 text-white backdrop-blur-md hover:border-white/60 hover:bg-white/25"
                    }`}
                  >
                    <Icon name="shield" size={16} />
                    <span>Manage Sport</span>
                    {isSuperAdmin && <Icon name="arrow" size={16} />}
                  </Link>
                )}

                {!isSuperAdmin &&
                  (myRegistrationStatus === "active" ? (
                    <button
                      aria-label={`Already registered for ${sport.name}`}
                      className="inline-flex w-full shrink-0 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-6 py-3 text-sm font-semibold text-emerald-200 shadow-sm backdrop-blur-md sm:w-auto sm:py-3.5"
                      disabled
                      type="button"
                    >
                      <Icon name="check" size={16} />
                      <span>Registered</span>
                    </button>
                  ) : myRegistrationStatus === "waitlisted" ? (
                    <button
                      aria-label={`Waitlisted for ${sport.name}`}
                      className="inline-flex w-full shrink-0 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/20 px-6 py-3 text-sm font-semibold text-amber-200 shadow-sm backdrop-blur-md sm:w-auto sm:py-3.5"
                      disabled
                      type="button"
                    >
                      <Icon name="clock" size={16} />
                      <span>Waitlisted</span>
                    </button>
                  ) : (
                    <button
                      disabled={checkingRegistration}
                      onClick={() => {
                        if (checkingRegistration) return;
                        setRegistrationOpen(true);
                      }}
                      className={`inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-primary-800 shadow-sm transition-colors sm:w-auto sm:py-3.5 ${
                        checkingRegistration
                          ? "cursor-wait opacity-80"
                          : "cursor-pointer hover:bg-slate-100 hover:shadow-md"
                      }`}
                      type="button"
                    >
                      <span>Register for this Sport</span>
                      <Icon name="arrow" size={16} />
                    </button>
                  ))}
              </div>
            </div>
          </div>

          {/* Integrated Tabs Navigation */}
          <div
            className="relative border-t border-slate-100 bg-white px-4 sm:px-8 dark:border-slate-800 dark:bg-slate-900"
            role="tablist"
            aria-label={`${sport.name} information`}
          >
            {canScrollLeft && (
              <div className="pointer-events-none absolute bottom-0 left-0 top-0 z-10 flex items-center bg-gradient-to-r from-white via-white/95 to-transparent pl-2 pr-6 sm:pointer-events-auto dark:from-slate-900 dark:via-slate-900/95">
                <button
                  type="button"
                  onClick={() => scrollTabs("left")}
                  aria-label="Scroll tabs left"
                  className="pointer-events-auto hidden h-6 w-6 cursor-pointer place-items-center rounded-full bg-slate-100 text-slate-600 shadow-xs transition-transform hover:bg-slate-200 active:scale-95 sm:grid dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  <Icon name="chevron" size={13} className="rotate-180" />
                </button>
              </div>
            )}

            <div
              ref={tabsContainerRef}
              className="no-scrollbar flex gap-6 overflow-x-auto scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] sm:gap-8 [&::-webkit-scrollbar]:hidden"
            >
              {tabs.map((tab) => (
                <button
                  key={tab}
                  role="tab"
                  aria-selected={activeTab === tab}
                  onClick={() => setActiveTab(tab)}
                  className={`shrink-0 cursor-pointer whitespace-nowrap pb-3.5 pt-4 text-sm font-semibold transition-colors ${
                    activeTab === tab
                      ? "border-b-[3px] border-primary-700 text-primary-700 dark:border-primary-400 dark:text-primary-400"
                      : "border-b-[3px] border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                  type="button"
                >
                  {tab}
                </button>
              ))}
            </div>

            {canScrollRight && (
              <div className="pointer-events-none absolute bottom-0 right-0 top-0 z-10 flex items-center bg-gradient-to-l from-white via-white/95 to-transparent pl-8 pr-2 sm:pointer-events-auto dark:from-slate-900 dark:via-slate-900/95">
                <button
                  type="button"
                  onClick={() => scrollTabs("right")}
                  aria-label="Scroll tabs right"
                  className="pointer-events-auto hidden h-6 w-6 cursor-pointer place-items-center rounded-full bg-slate-100 text-slate-600 shadow-xs transition-transform hover:bg-slate-200 active:scale-95 sm:grid dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  <Icon name="chevron" size={13} />
                </button>
                <div className="flex items-center gap-1 rounded-full border border-primary-200/60 bg-primary-50/90 px-2 py-0.5 text-xs font-bold text-primary-800 shadow-xs sm:hidden dark:bg-primary-950/90 dark:text-primary-400">
                  <span>Scroll</span>
                  <Icon name="chevron" size={10} />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Tab Content Panel */}
        <section className="pb-12 pt-6" role="tabpanel">
          {/* OVERVIEW TAB */}
          {activeTab === "Overview" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
              <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-7 md:p-8 dark:border-slate-800 dark:bg-slate-900">
                <span className="text-xs font-bold uppercase tracking-wider text-primary-800 dark:text-primary-400">
                  About the sport
                </span>
                <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {sport.name} at Sabaragamuwa
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {sport.description}
                </p>

                <div className="mt-6 grid grid-cols-3 divide-x divide-slate-200/80 rounded-xl border border-slate-100 bg-slate-50/70 py-3.5 text-center sm:mt-8 sm:py-5 dark:divide-slate-700/70 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="min-w-0 px-2 sm:px-4">
                    <strong className="block text-xl font-extrabold tabular-nums text-slate-900 sm:text-2xl dark:text-slate-100">
                      {team.length}
                    </strong>
                    <span className="mt-0.5 block text-xs leading-tight text-slate-500 dark:text-slate-400">
                      Squad members
                    </span>
                  </div>
                  <div className="min-w-0 px-2 sm:px-4">
                    <strong className="block text-xl font-extrabold tabular-nums text-slate-900 sm:text-2xl dark:text-slate-100">
                      {practiceSessions.length}
                    </strong>
                    <span className="mt-0.5 block text-xs leading-tight text-slate-500 dark:text-slate-400">
                      Weekly sessions
                    </span>
                  </div>
                  <div className="min-w-0 px-2 sm:px-4">
                    <strong className="block text-xl font-extrabold tabular-nums text-slate-900 sm:text-2xl dark:text-slate-100">
                      {events.upcoming.length}
                    </strong>
                    <span className="mt-0.5 block text-xs leading-tight text-slate-500 dark:text-slate-400">
                      Upcoming events
                    </span>
                  </div>
                </div>
              </article>

              <aside className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-7 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-primary-800 dark:text-primary-400">
                    Team contact
                  </span>
                  <div className="mt-5 flex items-center gap-3.5">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-primary-100/80 bg-primary-50 text-sm font-bold text-primary-900 dark:border-primary-900/60 dark:bg-primary-950/60 dark:text-primary-300">
                      {getInitials(sport.coachName || "Sports Coordinator")}
                    </span>
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-slate-100">
                        {sport.coachName || "Sports Coordinator"}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Head {sport.name} Coach
                      </p>
                    </div>
                  </div>

                  <div className="my-5 border-t border-slate-100 dark:border-slate-800" />

                  <div className="flex flex-col gap-3 text-xs text-slate-600 dark:text-slate-400">
                    {sport.contactEmail && (
                      <a
                        href={`mailto:${sport.contactEmail}`}
                        className="flex items-center gap-2.5 text-slate-600 transition-colors hover:text-primary-700 dark:text-slate-300 dark:hover:text-primary-400"
                      >
                        <Icon name="mail" size={16} className="text-slate-400" />
                        <span>{sport.contactEmail}</span>
                      </a>
                    )}
                    {sport.contactPhone && (
                      <a
                        href={`tel:${sport.contactPhone.replaceAll(" ", "")}`}
                        className="flex items-center gap-2.5 text-slate-600 transition-colors hover:text-primary-700 dark:text-slate-300 dark:hover:text-primary-400"
                      >
                        <Icon name="phone" size={16} className="text-slate-400" />
                        <span>{sport.contactPhone}</span>
                      </a>
                    )}
                    <p className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
                      <Icon name="location" size={16} className="text-slate-400" />
                      <span>Department of Physical Education</span>
                    </p>
                  </div>
                </div>

                <div className="mt-6 rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                  Office hours: Monday–Friday, 9:00 AM–4:00 PM
                </div>
              </aside>
            </div>
          )}

          {/* TEAM TAB */}
          {activeTab === "Team" && (
            <div className="flex flex-col gap-8">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-7 md:p-8 dark:border-slate-800 dark:bg-slate-900">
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

                <div
                  role="tablist"
                  aria-label="Select roster"
                  className="mb-5 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {rosterTabs.map((tab) => {
                    const active = selectedTeamTabObj?.id === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveTeamTab(tab.id)}
                        className={`inline-flex min-h-10 pointer-coarse:min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                          active
                            ? "border-primary-700 bg-primary-700 text-white dark:border-primary-500 dark:bg-primary-600"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800"
                        }`}
                      >
                        <span>{tab.name}</span>
                        <span
                          className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums ${
                            active
                              ? "bg-white/20 text-white"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          {tab.members.length}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedTeamTabObj?.description && (
                  <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
                    {selectedTeamTabObj.description}
                  </p>
                )}

                {selectedTeamTabObj && selectedTeamTabObj.members.length > 0 ? (
                  renderMemberGrid(selectedTeamTabObj.members)
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    No players in the {selectedTeamTabObj?.name ?? "selected"} roster yet.
                  </div>
                )}
              </div>

              {/* Team History */}
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-7 md:p-8 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-primary-800 dark:text-primary-400">
                      Archived Rosters
                    </span>
                    <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                      Team History
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Browse verified team rosters from previous academic years and seasons.
                    </p>
                  </div>

                  {historyByYear.length > 0 && (
                    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:self-end">
                      <span
                        className="text-xs font-semibold text-slate-600 dark:text-slate-300"
                        id="historySeasonLabel"
                      >
                        Season:
                      </span>
                      <Dropdown
                        ariaLabelledBy="historySeasonLabel"
                        className="w-full sm:w-auto sm:min-w-[210px]"
                        containerClassName="w-full sm:w-auto"
                        id="historySeasonSelect"
                        onChange={setSelectedSeason}
                        options={historyByYear.map((group) => ({
                          value: group.year,
                          label: `Season ${group.year} (${group.totalMembers} Players)`,
                        }))}
                        size="sm"
                        value={currentSeasonGroup?.year ?? selectedSeason}
                      />
                    </div>
                  )}
                </div>

                {historyByYear.length > 1 && (
                  <div className="mb-5 flex flex-wrap gap-2">
                    {historyByYear.map((group) => {
                      const isCurrent = group.year === (currentSeasonGroup?.year ?? selectedSeason);
                      return (
                        <button
                          key={group.year}
                          type="button"
                          onClick={() => setSelectedSeason(group.year)}
                          className={`flex min-h-9 cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all ${
                            isCurrent
                              ? "bg-primary-800 text-white shadow-xs"
                              : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:border-slate-700"
                          }`}
                        >
                          <Icon name="trophy" size={14} />
                          <span>Season {group.year}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs ${
                              isCurrent
                                ? "bg-white/20 text-white"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                            }`}
                          >
                            {group.totalMembers}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {currentSeasonGroup && currentSeasonGroup.records.length > 1 && (
                  <div
                    role="tablist"
                    aria-label={`Select archived roster for ${currentSeasonGroup.year}`}
                    className="mb-5 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                  >
                    {currentSeasonGroup.records.map((rec) => {
                      const active = currentSelectedHistory?.id === rec.id;
                      return (
                        <button
                          key={rec.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setActiveHistoryRosterId(rec.id)}
                          className={`inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                            active
                              ? "border-primary-700 bg-primary-50 text-primary-800 dark:border-primary-500 dark:bg-primary-950/60 dark:text-primary-300"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                          }`}
                        >
                          <span>{rec.rosterName ?? "Full Squad"}</span>
                          <span className="text-xs opacity-75">({rec.memberCount})</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {loadingHistory ? (
                  <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                    Loading historical rosters...
                  </div>
                ) : currentSelectedHistory && currentSelectedHistory.members.length > 0 ? (
                  <div>
                    <div className="mb-4 flex flex-col justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-800/40">
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary-100 text-xs font-bold text-primary-800 dark:bg-primary-950 dark:text-primary-300">
                          {currentSelectedHistory.year.slice(2, 4)}
                        </span>
                        <div>
                          <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                            Season {currentSelectedHistory.year} ·{" "}
                            {currentSelectedHistory.rosterName ?? "Official Roster"}
                          </strong>
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            Official season archive · {currentSelectedHistory.memberCount}{" "}
                            players
                          </span>
                        </div>
                      </div>
                    </div>

                    {!currentSelectedHistory.rosterId &&
                    currentSelectedHistory.members.some((m) => m.gender !== null) ? (
                      <div className="flex flex-col gap-6">
                        {(
                          [
                            {
                              title: "Men's Team",
                              list: currentSelectedHistory.members.filter(
                                (m) => m.gender === "Male"
                              ),
                              emptyText: "No players recorded for the Men's Team.",
                            },
                            {
                              title: "Women's Team",
                              list: currentSelectedHistory.members.filter(
                                (m) => m.gender === "Female"
                              ),
                              emptyText: "No players recorded for the Women's Team.",
                            },
                            {
                              title: "Other Squad Members",
                              list: currentSelectedHistory.members.filter(
                                (m) => m.gender !== "Male" && m.gender !== "Female"
                              ),
                              emptyText: "",
                            },
                          ] as const
                        )
                          .filter((group) => group.list.length > 0 || group.title !== "Other Squad Members")
                          .map((group) => (
                            <div key={group.title}>
                              <div className="mb-2.5 flex items-center justify-between gap-2">
                                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                  {group.title}
                                </h3>
                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                  {group.list.length}{" "}
                                  {group.list.length === 1 ? "member" : "members"}
                                </span>
                              </div>
                              {group.list.length > 0 ? (
                                renderHistoryTable(group.list)
                              ) : (
                                <div className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                                  {group.emptyText}
                                </div>
                              )}
                            </div>
                          ))}
                      </div>
                    ) : (
                      renderHistoryTable(currentSelectedHistory.members)
                    )}
                  </div>
                ) : (
                  <div className="py-12 text-center">
                    <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                      <Icon name="calendar" size={24} />
                    </span>
                    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      No historical team records available
                    </h3>
                    <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                      Archived rosters for past seasons will appear here once saved by the sports
                      administrator.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PRACTICE TIMETABLE TAB */}
          {activeTab === "Practice Timetable" && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-7 md:p-8 dark:border-slate-800 dark:bg-slate-900">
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

                <div className="flex items-center gap-1.5 self-start rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 sm:self-auto dark:bg-slate-800 dark:text-slate-300">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                  <span>{practiceSessions.length} active sessions</span>
                </div>
              </div>

              {practiceRosterOptions.length > 1 && (
                <div className="mb-5 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <button
                    type="button"
                    onClick={() => setPracticeRosterFilter("all")}
                    className={`min-h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      practiceRosterFilter === "all"
                        ? "border-primary-700 bg-primary-700 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    }`}
                  >
                    All Squads
                  </button>
                  {practiceRosterOptions.map((rId) => (
                    <button
                      key={rId}
                      type="button"
                      onClick={() => setPracticeRosterFilter(rId)}
                      className={`min-h-9 shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        practiceRosterFilter === rId
                          ? "border-primary-700 bg-primary-700 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      }`}
                    >
                      {rosterNameById.get(rId) ?? rId}
                    </button>
                  ))}
                </div>
              )}

              {filteredPracticeSessions.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                  No practice sessions have been scheduled yet.
                </div>
              ) : (
                <>
                  {/* Mobile View */}
                  <div className="flex flex-col gap-3 sm:hidden">
                    {filteredPracticeSessions.map((session) => (
                      <div
                        key={session.id}
                        className="flex items-start gap-3.5 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900/60"
                      >
                        <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border border-primary-200/50 bg-primary-50 font-bold text-primary-800 dark:border-primary-800/40 dark:bg-primary-950/60 dark:text-primary-300">
                          <span className="text-xs font-extrabold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                            {session.day.slice(0, 3)}
                          </span>
                          <Icon
                            name="calendar"
                            size={13}
                            className="mt-0.5 text-primary-600 dark:text-primary-400"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              {session.day}
                            </h3>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {session.rosterId && (
                                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  {rosterNameById.get(session.rosterId) ?? session.rosterId}
                                </span>
                              )}
                              <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                                {session.sessionType}
                              </span>
                            </div>
                          </div>

                          <div className="mt-1.5 space-y-1 text-xs">
                            <p className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                              <Icon
                                name="clock"
                                size={13}
                                className="shrink-0 text-primary-700 dark:text-primary-400"
                              />
                              <span>
                                {session.startTime} – {session.endTime}
                              </span>
                            </p>
                            <p className="flex items-center gap-1.5 truncate text-slate-500 dark:text-slate-400">
                              <Icon name="location" size={13} className="shrink-0 text-slate-400" />
                              <span className="truncate">{session.location}</span>
                            </p>
                            {session.notes && (
                              <p className="text-xs text-slate-500 dark:text-slate-400">{session.notes}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop View */}
                  <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs sm:block dark:border-slate-800 dark:bg-slate-900">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                        <tr>
                          <th className="px-5 py-3.5">Day</th>
                          <th className="px-5 py-3.5">Time</th>
                          <th className="px-5 py-3.5">Squad</th>
                          <th className="px-5 py-3.5">Location</th>
                          <th className="px-5 py-3.5">Type</th>
                          <th className="px-5 py-3.5">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-300">
                        {filteredPracticeSessions.map((session) => (
                          <tr
                            key={session.id}
                            className="transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                          >
                            <td className="flex items-center gap-2 px-5 py-3.5 font-bold text-slate-900 dark:text-slate-100">
                              <span className="grid h-6 w-6 place-items-center rounded-md bg-primary-50 text-xs font-extrabold text-primary-800 dark:bg-primary-950 dark:text-primary-300">
                                {session.day.slice(0, 2)}
                              </span>
                              <span>{session.day}</span>
                            </td>
                            <td className="px-5 py-3.5">
                              <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                                <Icon
                                  name="clock"
                                  size={13}
                                  className="shrink-0 text-primary-700 dark:text-primary-400"
                                />
                                <span>
                                  {session.startTime} – {session.endTime}
                                </span>
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              {session.rosterId ? (
                                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  {rosterNameById.get(session.rosterId) ?? session.rosterId}
                                </span>
                              ) : (
                                <span className="text-slate-500 dark:text-slate-400">All Squads</span>
                              )}
                            </td>
                            <td className="px-5 py-3.5">
                              <span className="flex items-center gap-1.5">
                                <Icon name="location" size={14} className="shrink-0 text-slate-400" />
                                <span>{session.location}</span>
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                                {session.sessionType}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400">
                              {session.notes || "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              <div className="mt-4 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <Icon name="shield" size={14} className="shrink-0 text-slate-400" />
                <span>
                  Training times and venue allocations may adjust during tournaments and examination
                  periods.
                </span>
              </div>
            </div>
          )}

          {/* EVENTS TAB */}
          {activeTab === "Events" && (
            <SportEventsSection
              sportName={sport.slug}
              displayName={sport.name}
              upcomingEvents={events.upcoming}
              pastEvents={events.past}
            />
          )}

          {/* GALLERY TAB */}
          {activeTab === "Gallery" && (
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-7 md:p-8 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-6">
                <span className="text-xs font-bold uppercase tracking-wider text-primary-800 dark:text-primary-400">
                  Public gallery
                </span>
                <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {sport.name} in action
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Highlights and event flyers published by the team administrator.
                </p>
              </div>

              {galleryPhotos.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                  {galleryPhotos.map((photo, index) => (
                    <button
                      key={photo.id}
                      aria-label={`Open photo: ${photo.title}`}
                      className={`group relative cursor-pointer overflow-hidden rounded-xl bg-slate-900 ${
                        index === 0 ? "min-h-[300px] sm:col-span-2 sm:row-span-2" : "h-56"
                      }`}
                      onClick={() => setSelectedPhoto(photo)}
                      type="button"
                    >
                      <AppImage
                        alt={photo.caption}
                        fill
                        sizes={index === 0 ? "(max-width: 640px) 100vw, 66vw" : "(max-width: 640px) 100vw, 33vw"}
                        cloudinary={{ width: index === 0 ? 1000 : 600, height: index === 0 ? 700 : 420, crop: "fill" }}
                        src={photo.src}
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/80 via-transparent to-transparent p-4 text-left text-white opacity-90 transition-opacity group-hover:opacity-100">
                        <strong className="text-sm font-bold">{photo.title}</strong>
                        <small className="text-xs text-slate-300">{photo.caption}</small>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                  No gallery photos have been published yet.
                </div>
              )}
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                Public gallery photos are reviewed by the Department of Physical Education before
                publication.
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
                  {getInitials(selectedMember.fullName)}
                </span>
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                    {selectedMember.role}
                  </span>
                  <h2
                    id="member-dialog-title"
                    className="text-xl font-bold text-slate-900 dark:text-slate-100"
                  >
                    {selectedMember.fullName}
                  </h2>
                  {(selectedMember.position || selectedMember.jerseyNumber) && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {[
                        selectedMember.position,
                        selectedMember.jerseyNumber
                          ? `Squad No. ${selectedMember.jerseyNumber}`
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>
              </div>
              <IconButton
                data-autofocus
                label="Close team member profile"
                onClick={() => setSelectedMember(null)}
              >
                <Icon name="x" size={19} />
              </IconButton>
            </div>

            <div className="my-5 grid grid-cols-3 divide-x divide-slate-200/80 rounded-xl border border-slate-200 bg-slate-50 py-3.5 text-center dark:divide-slate-700/70 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="min-w-0 px-2">
                <span className="block truncate text-xs uppercase text-slate-500 dark:text-slate-400">Appearances</span>
                <strong className="mt-0.5 block text-lg font-extrabold tabular-nums text-slate-900 dark:text-slate-100">
                  {selectedMember.appearances ?? "—"}
                </strong>
              </div>
              <div className="min-w-0 px-2">
                <span className="block truncate text-xs uppercase text-slate-500 dark:text-slate-400">Joined</span>
                <strong className="mt-0.5 block truncate text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  {selectedMember.joinDate
                    ? formatIsoDate(selectedMember.joinDate, { month: "short", year: "numeric" })
                    : "—"}
                </strong>
              </div>
              <div className="min-w-0 px-2">
                <span className="block truncate text-xs uppercase text-slate-500 dark:text-slate-400">Preferred</span>
                <strong className="mt-0.5 block truncate text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  {selectedMember.preferredFoot ?? "—"}
                </strong>
              </div>
            </div>

            {selectedMember.bio && (
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Player profile
                </span>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {selectedMember.bio}
                </p>
              </div>
            )}

            {selectedMember.role === "Captain" && selectedMember.publicContactEmail && (
              <div className="mt-5 rounded-xl border border-primary-200/80 bg-primary-50/60 p-4 dark:border-primary-900 dark:bg-primary-950/40">
                <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                  Captain contact
                </span>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  For public team and fixture enquiries
                </p>
                <div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold">
                  <a
                    href={`mailto:${selectedMember.publicContactEmail}`}
                    className="flex items-center gap-1.5 text-primary-700 hover:underline dark:text-primary-300"
                  >
                    <Icon name="mail" size={16} />
                    <span>{selectedMember.publicContactEmail}</span>
                  </a>
                </div>
              </div>
            )}

            <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500 dark:text-slate-400 dark:border-slate-800">
              <Icon name="shield" size={16} />
              <p>
                This public profile excludes student IDs, personal addresses, registration records,
                and other private student information.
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
              <IconButton
                data-autofocus
                label="Close photo"
                onClick={() => setSelectedPhoto(null)}
              >
                <Icon name="x" size={20} />
              </IconButton>
            </div>
            <div className="relative h-[60dvh] w-full overflow-hidden rounded-lg bg-slate-950">
              <AppImage
                alt={selectedPhoto.caption}
                fill
                sizes="100vw"
                cloudinary={{ width: 1400, crop: "limit" }}
                src={selectedPhoto.src}
                className="object-contain"
              />
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <p>{selectedPhoto.caption}</p>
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
            <span className="flex items-center gap-2.5 font-bold text-slate-900 dark:text-slate-100">
              <SportLogo
                logoUrl={sport.logoUrl}
                name={sport.name}
                size="sm"
                slug={sport.slug}
                variant="tile"
              />
              <span>Register for {sport.name}</span>
            </span>
            <button
              aria-label="Close registration dialog"
              autoFocus
              className="grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              onClick={closeRegistration}
              type="button"
            >
              <Icon name="x" size={19} />
            </button>
          </div>

          {!isAuthenticated ? (
            <div className="py-6 text-center">
              <h2
                id="registration-dialog-title"
                className="text-lg font-bold text-slate-900 dark:text-slate-100"
              >
                Sign in to register
              </h2>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Please log in with your verified student account to register your interest in{" "}
                {sport.name}.
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <Button variant="ghost" size="sm" onClick={closeRegistration}>
                  Cancel
                </Button>
                <Link href={`/login?next=/sports/${encodeURIComponent(sport.slug)}`}>
                  <Button variant="primary" size="sm">
                    Log in to Register
                  </Button>
                </Link>
              </div>
            </div>
          ) : isSuperAdmin ? (
            <div className="py-6 text-center">
              <h2
                id="registration-dialog-title"
                className="text-lg font-bold text-slate-900 dark:text-slate-100"
              >
                Student account required
              </h2>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Super Admin accounts cannot register for sports. Use a verified student account to
                submit a registration.
              </p>
              <div className="mt-6 flex justify-center">
                <Button variant="ghost" size="sm" onClick={closeRegistration}>
                  Close
                </Button>
              </div>
            </div>
          ) : registrationComplete ? (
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
                You&apos;re registered!
              </h2>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Your interest in {sport.name} has been recorded for the Department of Physical
                Education.
              </p>
              <Link href="/profile" className="mt-6 inline-block">
                <Button variant="primary" onClick={closeRegistration}>
                  <span>View My Registrations</span>
                  <Icon name="arrow" size={16} />
                </Button>
              </Link>
            </div>
          ) : (
            <div className="py-4">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                We&apos;ll use the student details connected to your verified Sports Portal account
                for this registration.
              </p>
              <div className="my-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50">
                <div className="min-w-0">
                  <span className="block text-xs text-slate-500 dark:text-slate-400">Student name</span>
                  <strong className="block truncate font-bold text-slate-800 dark:text-slate-200">
                    {user?.displayName || user?.indexNo || "Student"}
                  </strong>
                </div>
                <div className="min-w-0">
                  <span className="block text-xs text-slate-500 dark:text-slate-400">Index number</span>
                  <strong className="block truncate font-bold text-slate-800 dark:text-slate-200">
                    {user?.indexNo || "—"}
                  </strong>
                </div>
              </div>

              {regError && (
                <div
                  role="alert"
                  className="mb-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                >
                  {regError}
                </div>
              )}

              <div className="flex items-center gap-2 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                <Icon name="shield" size={17} />
                <p>Registration is separate from official team membership.</p>
              </div>

              <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={registrationUnderstood}
                  onChange={(event) => setRegistrationUnderstood(event.target.checked)}
                  className="rounded border-slate-300 text-primary-700 focus:ring-primary-700"
                />
                <span>
                  I understand this is a registration of interest, not a team placement
                </span>
              </label>

              <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <Button variant="ghost" onClick={closeRegistration} size="sm">
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  disabled={!registrationUnderstood || registering}
                  onClick={() => void handleConfirmRegistration()}
                  size="sm"
                >
                  {registering ? "Registering..." : "Confirm Registration"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
