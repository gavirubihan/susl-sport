"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Icon from "@/components/icons/Icon";
import SportIcon from "@/components/icons/SportsIconLibrary";
import SportLogo from "@/components/icons/SportLogo";
import AppImage from "@/components/ui/AppImage";
import Button from "@/components/ui/Button";
import Dropdown from "@/components/ui/Dropdown";
import EmptyState from "@/components/ui/EmptyState";
import { Skeleton, SportsDirectorySkeleton } from "@/components/ui/Skeleton";
import type { PublicSportListItem } from "@/lib/contracts/sports";

interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: { message?: string };
}

export default function BrowseSportsPage() {
  const [sports, setSports] = useState<PublicSportListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [query, setQuery] = useState("");
  const [participationFilter, setParticipationFilter] = useState("All");
  const [venueFilter, setVenueFilter] = useState("All");
  const [sort, setSort] = useState("Name");
  const [visibleCount, setVisibleCount] = useState(9);

  const loadSports = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/sports?sort=name");
      const json = (await res.json().catch(() => null)) as ApiEnvelope<
        PublicSportListItem[]
      > | null;
      if (!res.ok || !json?.ok || !Array.isArray(json.data)) {
        throw new Error(json?.error?.message ?? "Failed to load sports directory.");
      }
      setSports(json.data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to load sports directory."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSports();
  }, [loadSports]);

  const filteredSports = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const results = sports.filter((sport) => {
      if (participationFilter !== "All" && sport.participationType !== participationFilter) {
        return false;
      }
      if (venueFilter !== "All" && sport.venueType !== venueFilter) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        sport.name.toLowerCase().includes(normalizedQuery) ||
        sport.description.toLowerCase().includes(normalizedQuery) ||
        sport.participationType.toLowerCase().includes(normalizedQuery) ||
        sport.venueType.toLowerCase().includes(normalizedQuery)
      );
    });

    return [...results].sort((a, b) =>
      sort === "Popularity"
        ? b.memberCount - a.memberCount || a.name.localeCompare(b.name)
        : a.name.localeCompare(b.name)
    );
  }, [sports, query, participationFilter, venueFilter, sort]);

  const clearFilters = () => {
    setQuery("");
    setParticipationFilter("All");
    setVenueFilter("All");
    setSort("Name");
    setVisibleCount(9);
  };

  return (
    <div className="min-h-[80dvh] bg-white transition-colors dark:bg-slate-950">
      {/* Page Header */}
      <section className="border-b border-slate-200 bg-slate-50/70 py-7 transition-colors sm:py-14 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="page-container">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              Sports directory
            </span>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-100">
              All Sports
            </h1>
            <p className="mt-2 max-w-xl text-sm text-slate-600 dark:text-slate-400">
              Explore every sport available at Sabaragamuwa University and find your community.
            </p>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <div className="page-container py-6 sm:py-10">
        {/* Controls Bar: Search, Filters & Sort */}
        <div className="mb-6 flex flex-col gap-3 border-b border-slate-200 pb-5 sm:mb-8 sm:gap-4 sm:pb-6 dark:border-slate-800">
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-2.5 md:flex-1 md:flex-row md:items-center">
              <label className="relative flex w-full items-center md:max-w-xs lg:max-w-sm">
                <span className="pointer-events-none absolute left-3.5 text-slate-500 dark:text-slate-400">
                  <Icon name="search" size={18} />
                </span>
                <span className="sr-only">Search sports</span>
                <input
                  aria-label="Search sports by name or keyword"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-800 shadow-xs transition-colors placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/12 sm:h-11 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-slate-200 dark:focus:ring-slate-200/15"
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setVisibleCount(9);
                  }}
                  placeholder="Search sports by name..."
                  type="search"
                  value={query}
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setQuery("");
                      setVisibleCount(9);
                    }}
                    className="absolute right-1.5 grid size-8 cursor-pointer place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                  >
                    <Icon name="x" size={15} />
                  </button>
                )}
              </label>

              <div className="grid grid-cols-2 gap-2.5 md:flex md:shrink-0">
                <Dropdown
                  ariaLabel="Filter by participation type"
                  containerClassName="w-full md:w-auto"
                  fullWidth
                  onChange={(val) => {
                    setParticipationFilter(val);
                    setVisibleCount(9);
                  }}
                  options={[
                    { value: "All", label: "All Types" },
                    { value: "Team Sports", label: "Team Sports" },
                    { value: "Individual", label: "Individual" },
                  ]}
                  size="sm"
                  value={participationFilter}
                />

                <Dropdown
                  ariaLabel="Filter by venue type"
                  containerClassName="w-full md:w-auto"
                  fullWidth
                  onChange={(val) => {
                    setVenueFilter(val);
                    setVisibleCount(9);
                  }}
                  options={[
                    { value: "All", label: "All Venues" },
                    { value: "Outdoor", label: "Outdoor" },
                    { value: "Indoor", label: "Indoor" },
                  ]}
                  size="sm"
                  value={venueFilter}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-0.5 lg:shrink-0 lg:pt-0">
              <div className="flex items-center gap-2.5 text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  <strong className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {loading ? (
                      <Skeleton as="span" className="inline-block h-3.5 w-6 align-middle" />
                    ) : (
                      filteredSports.length
                    )}
                  </strong>{" "}
                  sport{filteredSports.length === 1 ? "" : "s"}
                </span>
                {(query || participationFilter !== "All" || venueFilter !== "All") && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="cursor-pointer font-semibold text-primary-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 dark:text-primary-400"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span aria-hidden="true" className="text-slate-500 dark:text-slate-400">
                  Sort:
                </span>
                <Dropdown
                  ariaLabel="Sort sports"
                  onChange={setSort}
                  options={[
                    { value: "Name", label: "Name (A-Z)" },
                    { value: "Popularity", label: "Most Popular" },
                  ]}
                  size="sm"
                  value={sort}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Error state */}
        {errorMsg && (
          <div className="mb-6 flex flex-col items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700 sm:flex-row sm:items-center dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            <span>{errorMsg}</span>
            <Button variant="ghost" size="sm" onClick={() => void loadSports()}>
              Retry
            </Button>
          </div>
        )}

        {/* Loading skeletons */}
        {loading ? (
          <SportsDirectorySkeleton count={6} />
        ) : filteredSports.length ? (
          <>
            {/* Mobile compact horizontal list */}
            <div className="flex flex-col gap-3 sm:hidden">
              {filteredSports.slice(0, visibleCount).map((sport) => (
                <Link
                  key={sport.slug}
                  href={`/sports/${sport.slug}`}
                  className="group flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-3 shadow-xs transition-colors hover:border-primary-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-primary-800"
                >
                  <div className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-slate-950">
                    {sport.coverImageUrl ? (
                      <>
                        <AppImage
                          src={sport.coverImageUrl}
                          alt={sport.name}
                          fill
                          sizes="80px"
                          cloudinary={{ width: 180, height: 180, crop: "fill" }}
                          className="object-cover"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/35 to-transparent" />
                      </>
                    ) : (
                      <div className="grid h-full w-full place-items-center bg-gradient-to-br from-primary-800 via-primary-950 to-slate-950 text-white/90">
                        <SportIcon sport={sport.slug} size={34} strokeWidth={1.45} />
                      </div>
                    )}
                    {sport.logoUrl && (
                      <SportLogo
                        logoUrl={sport.logoUrl}
                        name={sport.name}
                        slug={sport.slug}
                        variant="badge"
                        size="sm"
                        className="absolute bottom-1.5 left-1.5 z-10 h-7 w-7 rounded-md p-1"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold text-primary-700 dark:text-primary-400">
                        {sport.participationType} · {sport.venueType}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-medium tabular-nums text-slate-500 dark:text-slate-400">
                        <Icon name="people" size={12} />
                        {sport.memberCount}
                      </span>
                    </div>
                    <h2 className="mt-0.5 truncate text-base font-bold text-slate-900 dark:text-slate-100">
                      {sport.name}
                    </h2>
                    <p className="mt-0.5 line-clamp-1 text-xs text-slate-600 dark:text-slate-400">
                      {sport.description}
                    </p>
                  </div>

                  <span
                    aria-hidden="true"
                    className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-700 transition-colors group-hover:bg-primary-700 group-hover:text-white dark:bg-primary-950/60 dark:text-primary-300"
                  >
                    <Icon name="arrow" size={15} />
                  </span>
                </Link>
              ))}
            </div>

            {/* Tablet & Desktop editorial grid */}
            <div className="hidden gap-6 sm:grid sm:grid-cols-2 lg:grid-cols-3">
              {filteredSports.slice(0, visibleCount).map((sport) => (
                <article
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-primary-900/60"
                  key={sport.slug}
                >
                  {/* Top cover banner */}
                  <div className="relative h-44 w-full overflow-hidden bg-slate-950">
                    {sport.coverImageUrl ? (
                      <>
                        <AppImage
                          src={sport.coverImageUrl}
                          alt={sport.name}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          cloudinary={{ width: 720, height: 352, crop: "fill" }}
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/55 via-slate-950/10 to-slate-950/20" />
                      </>
                    ) : (
                      <div className="relative h-full w-full bg-gradient-to-br from-primary-800 via-primary-950 to-slate-950">
                        <SportIcon
                          sport={sport.slug}
                          size={132}
                          strokeWidth={1.15}
                          className="pointer-events-none absolute -bottom-5 -right-5 text-white/[0.09] transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>
                    )}

                    <span className="absolute right-3.5 top-3.5 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/60 px-3 py-1 text-xs font-semibold text-white shadow-xs backdrop-blur-md">
                      <Icon name="people" size={13} className="text-white/80" />
                      <span>{sport.memberCount}</span>
                    </span>
                  </div>

                  {/* Card body with overlapping crest */}
                  <div className="flex flex-1 flex-col px-6 pb-6 pt-0">
                    <div className="-mt-7 mb-3.5 flex items-end justify-between gap-3">
                      <SportLogo
                        logoUrl={sport.logoUrl}
                        name={sport.name}
                        slug={sport.slug}
                        variant="crest"
                        className="relative z-10 transition-transform duration-200 group-hover:scale-105"
                      />
                      <span className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-primary-800 dark:bg-primary-950/60 dark:text-primary-300">
                        {sport.participationType} · {sport.venueType}
                      </span>
                    </div>

                    <h2 className="text-lg font-bold tracking-tight text-slate-900 transition-colors group-hover:text-primary-700 dark:text-slate-100 dark:group-hover:text-primary-400">
                      {sport.name}
                    </h2>
                    <p className="mt-1.5 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                      {sport.description}
                    </p>

                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Open to join
                      </span>
                      <Link
                        href={`/sports/${sport.slug}`}
                        className="group/link inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition-all hover:border-primary-700 hover:bg-primary-700 hover:text-white active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-primary-600 dark:hover:bg-primary-600"
                      >
                        <span>View Sport</span>
                        <Icon
                          name="arrow"
                          size={14}
                          className="transition-transform group-hover/link:translate-x-0.5"
                        />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {visibleCount < filteredSports.length && (
              <div className="mt-12 flex justify-center">
                <Button
                  variant="ghost"
                  onClick={() => setVisibleCount((count) => count + 6)}
                  className="gap-2"
                >
                  <span>Load more sports</span>
                  <Icon name="chevron" size={16} />
                </Button>
              </div>
            )}
          </>
        ) : (
          <EmptyState
            icon="search"
            title="No sports found"
            description="We couldn't find any sport matching your search or filter criteria."
            action={
              <Button variant="ghost" onClick={clearFilters}>
                Clear all filters
              </Button>
            }
          />
        )}
      </div>
    </div>
  );
}
