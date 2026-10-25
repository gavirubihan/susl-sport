"use client";

import { useMemo, useState, useEffect } from "react";
import Link from "next/link";
import Icon from "@/components/icons/Icon";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import { sportsCatalog } from "@/data/sports";

export default function BrowseSportsPage() {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("Name");
  const [visibleCount, setVisibleCount] = useState(6);
  const [customLogos, setCustomLogos] = useState<Record<string, string>>({});

  useEffect(() => {
    let isMounted = true;
    const loadLogos = () => {
      if (typeof window !== "undefined") {
        const logos: Record<string, string> = {};
        sportsCatalog.forEach((s) => {
          const saved = localStorage.getItem(`sport_logo_${s.name.toLowerCase()}`);
          if (saved) logos[s.name.toLowerCase()] = saved;
        });
        setCustomLogos((prev) => ({ ...prev, ...logos }));
      }
    };
    loadLogos();

    // Fetch from backend API so normal users see all uploaded logos
    fetch("/api/sports")
      .then((res) => res.json())
      .then((json) => {
        if (!isMounted) return;
        if (json.success && Array.isArray(json.data)) {
          const serverLogos: Record<string, string> = {};
          json.data.forEach((s: { name: string; logo?: string }) => {
            if (s.logo) serverLogos[s.name.toLowerCase()] = s.logo;
          });
          setCustomLogos((prev) => ({ ...serverLogos, ...prev }));
        }
      })
      .catch((err) => console.warn("Failed to load sports from API:", err));

    window.addEventListener("storage", loadLogos);
    return () => {
      isMounted = false;
      window.removeEventListener("storage", loadLogos);
    };
  }, []);

  const filteredSports = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const results = sportsCatalog.filter((sport) => {
      const matchesQuery =
        !normalizedQuery ||
        sport.name.toLowerCase().includes(normalizedQuery) ||
        sport.description.toLowerCase().includes(normalizedQuery);
      return matchesQuery;
    });

    return [...results].sort((a, b) =>
      sort === "Popularity" ? b.members - a.members : a.name.localeCompare(b.name),
    );
  }, [query, sort]);

  const clearFilters = () => {
    setQuery("");
    setSort("Name");
    setVisibleCount(6);
  };

  return (
    <div className="min-h-[80vh] bg-white transition-colors dark:bg-slate-900">
      {/* Page Header */}
      <section className="border-b border-slate-200 bg-slate-50/70 py-14 transition-colors dark:border-slate-800 dark:bg-slate-900/60 max-[720px]:py-10">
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
        {/* Controls Bar: Search & Sort */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
          <label className="relative flex w-full max-w-sm items-center">
            <span className="pointer-events-none absolute left-3.5 text-slate-400">
              <Icon name="search" size={18} />
            </span>
            <span className="sr-only">Search sports</span>
            <input
              aria-label="Search sports by name or keyword"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-xs text-slate-800 shadow-xs transition-colors placeholder:text-slate-400 focus:border-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-700/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-primary-500"
              onChange={(event) => {
                setQuery(event.target.value);
                setVisibleCount(6);
              }}
              placeholder="Search sports by name..."
              type="search"
              value={query}
            />
          </label>

          <div className="flex items-center gap-4 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              <strong className="font-bold text-slate-900 dark:text-slate-100">{filteredSports.length}</strong> sports available
            </span>
            <label className="flex items-center gap-2">
              <span className="text-slate-500 dark:text-slate-400">Sort:</span>
              <select
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 outline-none cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                onChange={(event) => setSort(event.target.value)}
                value={sort}
              >
                <option value="Name">Name (A-Z)</option>
                <option value="Popularity">Most Popular</option>
              </select>
            </label>
          </div>
        </div>

        {/* Sports Cards Grid or Empty State */}
        {filteredSports.length ? (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSports.slice(0, visibleCount).map((sport) => (
                <article
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
                  key={sport.name}
                >
                  {/* Top section: Squircle icon badge & Member count pill */}
                  <div className="relative flex h-48 items-center justify-center bg-slate-50/60 p-6 transition-colors dark:bg-slate-800/40">
                    <span className="relative grid h-24 w-24 place-items-center rounded-2xl border border-primary-100/60 bg-primary-50/70 text-primary-800 transition-transform duration-200 group-hover:scale-105 dark:border-primary-900/40 dark:bg-primary-950/40 dark:text-primary-300 overflow-hidden">
                      {customLogos[sport.name.toLowerCase()] || sport.logo ? (
                        <img
                          src={customLogos[sport.name.toLowerCase()] || sport.logo}
                          alt={`${sport.name} logo`}
                          className="h-full w-full object-contain p-2.5"
                        />
                      ) : (
                        <Icon name={sport.icon} size={42} className="stroke-[1.75]" />
                      )}
                    </span>

                    <span className="absolute right-4 top-4 flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/95 px-3 py-1 text-xs font-semibold text-slate-600 shadow-xs backdrop-blur-xs dark:border-slate-700 dark:bg-slate-800/95 dark:text-slate-300">
                      <Icon name="people" size={14} className="text-slate-400" />
                      <span>{sport.members}</span>
                    </span>
                  </div>

                  {/* Bottom section: Metadata, description & Right-aligned button */}
                  <div className="flex flex-1 flex-col border-t border-slate-100 p-6 dark:border-slate-800">
                    <span className="text-xs font-bold uppercase tracking-wider text-primary-800 dark:text-primary-400">
                      {sport.category}
                    </span>
                    <h2 className="mt-2 text-xl font-bold text-slate-900 dark:text-slate-100">
                      {sport.name}
                    </h2>
                    <p className="mt-2 flex-1 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                      {sport.description}
                    </p>

                    <div className="mt-6 flex justify-end">
                      <Link
                        href={`/sports/${sport.name.toLowerCase().replaceAll(" ", "-")}`}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 shadow-xs transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-750"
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
            description="We couldn't find any sport matching your search query."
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
