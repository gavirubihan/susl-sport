"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Icon from "@/components/icons/Icon";
import Button from "@/components/ui/Button";
import Dropdown from "@/components/ui/Dropdown";
import EmptyState from "@/components/ui/EmptyState";
import { getSportIcon } from "@/lib/utils/sportIcon";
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
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                  key={sport.slug}
                >
                  {/* Top section: Cover image or icon badge & Member count pill */}
                  <div className="relative flex h-48 items-center justify-center overflow-hidden bg-slate-50/60 transition-colors dark:bg-slate-800/40">
                    {sport.coverImageUrl ? (
                      <img
                        src={sport.coverImageUrl}
                        alt={sport.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <span className="relative grid h-24 w-24 place-items-center overflow-hidden rounded-2xl border border-primary-100/60 bg-primary-50/70 text-primary-800 transition-transform duration-200 group-hover:scale-105 dark:border-primary-900/40 dark:bg-primary-950/40 dark:text-primary-300">
                        <Icon
                          name={getSportIcon(sport.slug)}
                          size={42}
                          className="stroke-[1.75]"
                        />
                      </span>
                    )}

                    <span className="absolute right-4 top-4 flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/95 px-3 py-1 text-xs font-semibold text-slate-600 shadow-xs backdrop-blur-xs dark:border-slate-700 dark:bg-slate-800/95 dark:text-slate-300">
                      <Icon name="people" size={14} className="text-slate-400" />
                      <span>{sport.memberCount}</span>
                    </span>
                  </div>

                  {/* Bottom section: Metadata, description & Right-aligned button */}
                  <div className="flex flex-1 flex-col border-t border-slate-100 p-6 dark:border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary-800 dark:text-primary-400">
                      {sport.participationType} · {sport.venueType}
                    </span>
                    <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-slate-100">
                      {sport.name}
                    </h2>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                      {sport.description}
                    </p>

                    <div className="mt-6 flex justify-end">
                      <Link
                        href={`/sports/${sport.slug}`}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-xs transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-700"
                      >
                        <span>View Sport</span>
                        <Icon name="arrow" size={15} />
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
