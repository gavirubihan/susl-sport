"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Icon from "@/components/icons/Icon";
import SportIcon from "@/components/icons/SportsIconLibrary";
import SportLogo from "@/components/icons/SportLogo";
import Button from "@/components/ui/Button";
import Dropdown from "@/components/ui/Dropdown";
import EmptyState from "@/components/ui/EmptyState";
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
    <div className="min-h-[80vh] bg-white transition-colors dark:bg-slate-950">
      {/* Page Header */}
      <section className="border-b border-slate-200 bg-slate-50/70 py-14 transition-colors max-[720px]:py-10 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="mx-auto w-[min(1200px,calc(100%-48px))] max-[720px]:w-[min(100%-32px,1200px)]">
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
      <div className="mx-auto w-[min(1200px,calc(100%-48px))] py-10 max-[720px]:w-[min(100%-32px,1200px)]">
        {/* Controls Bar: Search, Filters & Sort */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
          <div className="flex w-full flex-wrap items-center gap-3 md:w-auto">
            <label className="relative flex w-full max-w-sm items-center sm:w-64">
              <span className="pointer-events-none absolute left-3.5 text-slate-400">
                <Icon name="search" size={18} />
              </span>
              <span className="sr-only">Search sports</span>
              <input
                aria-label="Search sports by name or keyword"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-xs text-slate-800 shadow-xs transition-colors placeholder:text-slate-400 focus:border-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-700/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-primary-500"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setVisibleCount(9);
                }}
                placeholder="Search sports by name..."
                type="search"
                value={query}
              />
            </label>

            <Dropdown
              ariaLabel="Filter by participation type"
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

          <div className="flex items-center gap-4 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              <strong className="font-bold text-slate-900 dark:text-slate-100">
                {loading ? "—" : filteredSports.length}
              </strong>{" "}
              sports available
            </span>
            <div className="flex items-center gap-2">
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
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="h-48 animate-pulse bg-slate-100 dark:bg-slate-800" />
                <div className="space-y-3 p-6">
                  <div className="h-3 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-5 w-40 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
                  <div className="h-10 w-full animate-pulse rounded bg-slate-100 dark:bg-slate-800" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredSports.length ? (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSports.slice(0, visibleCount).map((sport) => (
                <article
                  className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-primary-900/60"
                  key={sport.slug}
                >
                  {/* Top cover banner */}
                  <div className="relative h-44 w-full overflow-hidden bg-slate-950">
                    {sport.coverImageUrl ? (
                      <>
                        <img
                          src={sport.coverImageUrl}
                          alt={sport.name}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/55 via-slate-950/10 to-slate-950/20" />
                      </>
                    ) : (
                      <div className="relative h-full w-full bg-gradient-to-br from-[#671c26] via-[#4a141c] to-slate-950">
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
                      <span className="rounded-full bg-primary-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary-800 dark:bg-primary-950/60 dark:text-primary-300">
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
