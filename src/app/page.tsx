import { Suspense } from "react";
import Link from "next/link";
import SiteHeader from "@/components/layout/SiteHeader";
import SiteFooter from "@/components/layout/SiteFooter";
import Hero from "@/components/home/Hero";
import LandingLoadingScreen from "@/components/home/LandingLoadingScreen";
import SectionHeading from "@/components/home/SectionHeading";
import SkipLink from "@/components/ui/SkipLink";
import AppImage from "@/components/ui/AppImage";
import Icon, { type IconName } from "@/components/icons/Icon";
import SportLogo from "@/components/icons/SportLogo";
import { listPublicSports } from "@/lib/server/sports";
import { listPublicEvents } from "@/lib/server/events";
import { adminDb } from "@/lib/server/firebaseAdmin";
import { getFallbackSportCover } from "@/lib/utils/sportIcon";
import type { PublicSportListItem } from "@/lib/contracts/sports";
import type { PublicEventFeedItem } from "@/lib/contracts/events";

export const dynamic = "force-dynamic";

function formatEventDateBadge(iso: string | null): { month: string; day: string } {
  if (!iso) return { month: "TBA", day: "--" };
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return { month: "TBA", day: "--" };
  return {
    month: parsed.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
    day: String(parsed.getDate()).padStart(2, "0"),
  };
}

async function HomeContent() {
  let allSports: PublicSportListItem[] = [];
  let upcomingEvents: PublicEventFeedItem[] = [];
  let activeStudentsCount = 0;
  let activeTeamMembersCount = 0;

  const [sportsResult, eventsResult] = await Promise.allSettled([
    listPublicSports({ sort: "popularity" }),
    listPublicEvents({ scope: "upcoming", limit: 6 }),
  ]);

  if (sportsResult.status === "fulfilled") {
    allSports = sportsResult.value;
  } else {
    console.warn("HomePage failed to load sports:", sportsResult.reason);
  }

  if (eventsResult.status === "fulfilled") {
    upcomingEvents = eventsResult.value;
  } else {
    console.warn("HomePage failed to load upcoming events:", eventsResult.reason);
  }

  try {
    const [studentsResult, ...teamResults] = await Promise.allSettled([
      adminDb.collection("students").where("status", "==", "active").count().get(),
      ...allSports.map((s) =>
        adminDb.collection(`sports/${s.slug}/team`).where("status", "==", "active").count().get()
      ),
    ]);

    if (studentsResult.status === "fulfilled") {
      activeStudentsCount = studentsResult.value.data().count;
    } else {
      console.warn("HomePage failed to load active students count:", studentsResult.reason);
    }

    activeTeamMembersCount = teamResults.reduce((sum, result) => {
      if (result.status === "fulfilled") {
        return sum + result.value.data().count;
      }
      console.warn("HomePage failed to load team count:", result.reason);
      return sum;
    }, 0);
  } catch (err) {
    console.warn("HomePage failed to load counts:", err);
  }

  const featuredSports = allSports.slice(0, 4);

  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        <Hero activeStudentsCount={activeStudentsCount} totalSportsCount={allSports.length} />

        {/* Featured Sports */}
        <section className="py-16 sm:py-20 lg:py-24" id="sports">
          <div className="page-container">
            <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <SectionHeading
                eyebrow="Find your sport"
                title="Featured sports"
                copy="Find your game, meet your team, and become part of our sporting community."
              />
              <Link
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-700 transition-colors hover:text-primary-800 dark:text-primary-400 dark:hover:text-primary-300"
                href="/sports"
              >
                <span>View all sports</span>
                <Icon name="arrow" size={16} />
              </Link>
            </div>

            {featuredSports.length > 0 ? (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {featuredSports.map((sport, index) => (
                  <article
                    className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-primary-300 hover:shadow-xl dark:border-slate-800 dark:bg-slate-900"
                    key={sport.slug}
                  >
                    <Link
                      href={`/sports/${sport.slug}`}
                      className="flex h-full flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-700"
                      aria-label={`View ${sport.name}`}
                    >
                      {/* Photographic Cover Image on Top Half with Dark Gradient */}
                      <div className="relative h-48 w-full overflow-hidden bg-slate-950">
                        <AppImage
                          src={sport.coverImageUrl || getFallbackSportCover(sport.slug)}
                          alt={sport.name}
                          fill
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                          cloudinary={{ width: 640, height: 384, crop: "fill" }}
                          fallbackSrc={getFallbackSportCover(sport.slug)}
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        {/* Dark gradient scrim overlay */}
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />

                        {/* Translucent number badge (01 - 04) */}
                        <div className="absolute right-3.5 top-3.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-black/50 text-xs font-bold text-white shadow-xs backdrop-blur-xs">
                          0{index + 1}
                        </div>

                        {/* Bottom overlay: category pills */}
                        <div className="absolute inset-x-3.5 bottom-3 flex items-center justify-between gap-2">
                          <span className="rounded-full bg-primary-700 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-white shadow-xs">
                            {sport.participationType}
                          </span>
                          <span className="truncate text-xs font-medium text-white/90">
                            {sport.venueType}
                          </span>
                        </div>
                      </div>

                      {/* Bottom Content: Logo/Icon, Title, Member Count, and Circular Arrow Button */}
                      <div className="flex flex-1 items-center justify-between gap-3 p-5 dark:bg-slate-900">
                        <div className="flex min-w-0 items-center gap-3">
                          <SportLogo
                            logoUrl={sport.logoUrl}
                            name={sport.name}
                            slug={sport.slug}
                            variant="tile"
                            size="sm"
                          />
                          <div className="min-w-0">
                            <h3 className="truncate text-base font-bold text-slate-900 transition-colors group-hover:text-primary-700 dark:text-slate-100 dark:group-hover:text-primary-400">
                              {sport.name}
                            </h3>
                            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                              <Icon name="people" size={15} />
                              <span>{sport.memberCount} registered</span>
                            </p>
                          </div>
                        </div>

                        <span
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-primary-100/80 bg-rose-50/80 text-primary-700 transition-all duration-200 group-hover:border-primary-700 group-hover:bg-primary-700 group-hover:text-white dark:border-primary-900/60 dark:bg-primary-950/50 dark:text-primary-300 dark:group-hover:bg-primary-700 dark:group-hover:text-white"
                          aria-hidden="true"
                        >
                          <Icon name="arrow" size={16} />
                        </span>
                      </div>
                    </Link>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                Active sports will appear here once published by the Department of Physical
                Education.
              </div>
            )}
          </div>
        </section>

        {/* Upcoming Events */}
        <section
          className="border-t border-slate-200/80 bg-slate-50/50 py-16 sm:py-20 lg:py-24 dark:border-slate-800/80 dark:bg-slate-900/30"
          id="events"
        >
          <div className="page-container">
            <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <SectionHeading
                eyebrow="On the calendar"
                title="Upcoming events"
                copy="Mark your calendar and show up for the moments that bring our university together."
              />
              <Link
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-700 transition-colors hover:text-primary-800 dark:text-primary-400 dark:hover:text-primary-300"
                href="/sports"
              >
                <span>Explore sports calendars</span>
                <Icon name="calendar" size={16} />
              </Link>
            </div>

            {upcomingEvents.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {upcomingEvents.map((event) => {
                  const badge = formatEventDateBadge(event.date);
                  return (
                    <article
                      className="group flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-4.5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-300 hover:shadow-md sm:gap-4.5 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
                      key={`${event.sportId}-${event.id}`}
                    >
                      {/* Red/maroon date badge */}
                      <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl border border-primary-200/80 bg-rose-50/70 text-center dark:border-primary-900/60 dark:bg-primary-950/40">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                          {badge.month}
                        </span>
                        <strong className="mt-0.5 text-xl font-black leading-none text-primary-900 sm:text-2xl dark:text-primary-200">
                          {badge.day}
                        </strong>
                      </div>

                      {/* Event details with red category eyebrow */}
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                          {event.sportName}
                        </span>
                        <h3 className="text-sm font-bold leading-snug text-slate-900 sm:text-[15px] dark:text-slate-100">
                          {event.title}
                        </h3>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <Icon
                            name="location"
                            size={13}
                            className="shrink-0 text-slate-400 dark:text-slate-500"
                          />
                          <span className="truncate">{event.location}</span>
                        </p>
                      </div>

                      {/* Circular arrow link to sport page */}
                      <Link
                        aria-label={`View ${event.title}`}
                        href={`/sports/${event.sportId}`}
                        className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-full border border-slate-200/90 bg-white text-slate-600 shadow-2xs transition-all duration-200 hover:border-primary-300 hover:bg-rose-50/80 hover:text-primary-700 sm:h-10 sm:w-10 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-primary-700 dark:hover:bg-primary-950/60 dark:hover:text-primary-300"
                      >
                        <Icon name="arrow" size={15} />
                      </Link>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                No upcoming events are currently scheduled. Check back soon for new fixtures and
                announcements.
              </div>
            )}
          </div>
        </section>

        {/* Stats Band */}
        <section
          className="border-y border-slate-200 bg-white py-12 dark:border-slate-800 dark:bg-slate-900/60"
          id="about"
        >
          <div className="page-container grid grid-cols-2 gap-4 sm:gap-8 lg:grid-cols-4">
            {[
              [allSports.length.toLocaleString(), "Total sports", "trophy"],
              [activeStudentsCount.toLocaleString(), "Active students", "people"],
              [upcomingEvents.length.toLocaleString(), "Upcoming events", "calendar"],
              [activeTeamMembersCount.toLocaleString(), "Varsity squad members", "shield"],
            ].map(([value, label, icon]) => (
              <div
                className="flex min-w-0 flex-col items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:border-0 sm:bg-transparent sm:p-0 dark:border-slate-800 dark:bg-slate-800/40 sm:dark:bg-transparent"
                key={label}
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700 sm:h-12 sm:w-12 dark:bg-primary-950/60 dark:text-primary-300">
                  <Icon name={icon as IconName} size={20} />
                </span>
                <div className="min-w-0">
                  <strong className="block truncate text-xl font-extrabold tracking-tight tabular-nums text-slate-900 sm:text-2xl dark:text-slate-100">
                    {value}
                  </strong>
                  <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                    {label}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* CTA Section */}
        <section className="bg-primary-800 py-16 text-white dark:bg-primary-950">
          <div className="page-container flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center sm:gap-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-primary-200">
                Ready to get moving?
              </span>
              <h2 className="mt-1 text-2xl font-extrabold sm:text-3xl">
                Your next team is waiting.
              </h2>
              <p className="mt-2 text-sm text-primary-100/90">
                Create your student profile and register for a sport in just a few minutes.
              </p>
            </div>
            <Link
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-primary-900 shadow-md transition-transform hover:-translate-y-px hover:bg-slate-100"
              href="/sports"
            >
              <span>Join the community</span>
              <Icon name="arrow" size={18} />
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<LandingLoadingScreen />}>
      <HomeContent />
    </Suspense>
  );
}
