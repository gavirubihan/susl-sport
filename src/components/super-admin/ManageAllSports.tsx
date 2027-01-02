"use client";

import { useState, useEffect, useRef, useCallback, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import FloatingField from "../ui/FloatingField";
import Dropdown from "../ui/Dropdown";
import Button from "../ui/Button";
import IconButton from "../ui/IconButton";
import AppImage from "../ui/AppImage";
import Modal from "../ui/Modal";
import ConfirmDialog from "../ui/ConfirmDialog";
import { useToast } from "../ui/ToastProvider";
import StatusPill from "../ui/StatusPill";
import EmptyState from "../ui/EmptyState";
import { AdminSportsGridSkeleton } from "../ui/Skeleton";
import { useAdminReady } from "../layout/AdminAuthContext";
import Icon from "../icons/Icon";
import SportIcon from "../icons/SportsIconLibrary";
import SportLogo from "../icons/SportLogo";
import {
  createSport,
  deleteSport,
  getSportCounts,
  listAllSportsAdmin,
  setSportStatus,
  type SportCounts,
} from "@/lib/services/sportsAdmin";
import { listAssignments } from "@/lib/services/assignments";
import { uploadImage } from "@/lib/services/cloudinary";
import {
  SPORT_SLUG_REGEX,
  type ManagedSport,
  type ParticipationType,
  type SportStatus,
  type VenueType,
} from "@/lib/contracts/sports";
import type { AdminAssignmentRecord } from "@/lib/contracts/assignments";

function slugifyName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

type DraftSport = {
  name: string;
  slug: string;
  participationType: ParticipationType;
  venueType: VenueType;
  description: string;
  coachName: string;
  contactEmail: string;
  contactPhone: string;
  status: SportStatus;
};

const EMPTY_DRAFT: DraftSport = {
  name: "",
  slug: "",
  participationType: "Team Sports",
  venueType: "Outdoor",
  description: "",
  coachName: "",
  contactEmail: "",
  contactPhone: "",
  status: "active",
};

export default function ManageAllSports() {
  const router = useRouter();
  const adminReady = useAdminReady();
  const toast = useToast();
  const [sports, setSports] = useState<ManagedSport[]>([]);
  const [counts, setCounts] = useState<Record<string, SportCounts>>({});
  const [assignments, setAssignments] = useState<AdminAssignmentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [statusTarget, setStatusTarget] = useState<ManagedSport | null>(null);
  const [togglingSlug, setTogglingSlug] = useState<string | null>(null);

  // Create modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [draft, setDraft] = useState<DraftSport>(EMPTY_DRAFT);
  const [slugTouched, setSlugTouched] = useState(false);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState("");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [formError, setFormError] = useState("");
  const [creating, setCreating] = useState(false);
  const coverInput = useRef<HTMLInputElement | null>(null);
  const logoInput = useRef<HTMLInputElement | null>(null);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState<ManagedSport | null>(null);
  const [deleteConfirmName, setDeleteConfirmName] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [sportsList, activeAssignments] = await Promise.all([
        listAllSportsAdmin(),
        listAssignments({ status: "active" }),
      ]);
      setSports(sportsList);
      setAssignments(activeAssignments);

      const entries = await Promise.all(
        sportsList.map(async (s) => {
          try {
            return [s.slug, await getSportCounts(s.slug)] as const;
          } catch {
            return [s.slug, { registrationsCount: 0, teamMembersCount: 0 }] as const;
          }
        })
      );
      setCounts(Object.fromEntries(entries));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load sports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!adminReady) return;
    void loadData();
  }, [adminReady, loadData]);

  const adminsBySport = new Map<string, string[]>();
  for (const a of assignments) {
    const list = adminsBySport.get(a.sportId) ?? [];
    list.push(a.adminName || a.indexNo);
    adminsBySport.set(a.sportId, list);
  }

  const filteredSports = sports.filter((sport) => {
    const matchesStatus = statusFilter === "all" || sport.status === statusFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      sport.name.toLowerCase().includes(q) ||
      sport.slug.toLowerCase().includes(q) ||
      sport.description.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const closeCreateModal = () => {
    if (creating) return;
    setCreateModalOpen(false);
    setDraft(EMPTY_DRAFT);
    setSlugTouched(false);
    if (coverPreview) URL.revokeObjectURL(coverPreview);
    setCoverFile(null);
    setCoverPreview("");
    if (logoPreview) URL.revokeObjectURL(logoPreview);
    setLogoFile(null);
    setLogoPreview("");
    setFormError("");
  };

  const handleCreateSport = async (event: FormEvent) => {
    event.preventDefault();
    setFormError("");

    const trimmedName = draft.name.trim();
    const trimmedSlug = draft.slug.trim().toLowerCase();
    const trimmedDesc = draft.description.trim();

    if (trimmedName.length < 2) {
      setFormError("Sport name must be at least 2 characters.");
      return;
    }
    if (!SPORT_SLUG_REGEX.test(trimmedSlug)) {
      setFormError("Web address must use lowercase letters, numbers, and hyphens only.");
      return;
    }
    if (trimmedDesc.length < 10) {
      setFormError("Description must be at least 10 characters.");
      return;
    }

    setCreating(true);
    try {
      let coverImageUrl = "";
      let coverImagePublicId = "";
      let logoUrl = "";
      let logoPublicId = "";
      if (coverFile) {
        const uploaded = await uploadImage(coverFile, "sport-cover", trimmedSlug);
        coverImageUrl = uploaded.url;
        coverImagePublicId = uploaded.publicId;
      }
      if (logoFile) {
        const uploadedLogo = await uploadImage(logoFile, "sport-logo", trimmedSlug);
        logoUrl = uploadedLogo.url;
        logoPublicId = uploadedLogo.publicId;
      }

      await createSport({
        name: trimmedName,
        slug: trimmedSlug,
        participationType: draft.participationType,
        venueType: draft.venueType,
        description: trimmedDesc,
        status: draft.status,
        coverImageUrl,
        coverImagePublicId,
        logoUrl,
        logoPublicId,
        coachName: draft.coachName.trim(),
        contactEmail: draft.contactEmail.trim().toLowerCase(),
        contactPhone: draft.contactPhone.trim(),
      });

      await loadData();
      setCreating(false);
      setCreateModalOpen(false);
      setDraft(EMPTY_DRAFT);
      setSlugTouched(false);
      if (coverPreview) URL.revokeObjectURL(coverPreview);
      setCoverFile(null);
      setCoverPreview("");
      if (logoPreview) URL.revokeObjectURL(logoPreview);
      setLogoFile(null);
      setLogoPreview("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to create sport.");
      setCreating(false);
    }
  };

  const handleConfirmToggleStatus = async () => {
    if (!statusTarget) return;
    const sport = statusTarget;
    const nextStatus: SportStatus = sport.status === "active" ? "inactive" : "active";
    setTogglingSlug(sport.slug);
    setActionError("");
    try {
      await setSportStatus(sport.slug, nextStatus);
      setSports((current) =>
        current.map((item) => (item.slug === sport.slug ? { ...item, status: nextStatus } : item))
      );
      setStatusTarget(null);
      if (nextStatus === "inactive") {
        toast.success(`${sport.name} has been deactivated and hidden from students.`);
      } else {
        toast.success(`${sport.name} is now active and visible on the public portal.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update sport status.";
      setActionError(msg);
      toast.error(msg);
      setStatusTarget(null);
    } finally {
      setTogglingSlug(null);
    }
  };

  const handleDeleteSport = async () => {
    if (!deleteTarget) return;
    if (deleteConfirmName.trim() !== deleteTarget.name) {
      setDeleteError(`Please type "${deleteTarget.name}" exactly to confirm deletion.`);
      return;
    }

    setDeleting(true);
    setDeleteError("");
    try {
      await deleteSport(deleteTarget.slug, deleteTarget.name);
      setDeleteTarget(null);
      setDeleteConfirmName("");
      await loadData();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Failed to delete sport.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 pb-12 sm:gap-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end sm:gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            All Sports
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create, review, activate, and manage every sport available through the portal.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => setCreateModalOpen(true)}
          size="sm"
          className="gap-2 self-start sm:self-end"
        >
          <Icon name="plus" size={17} />
          <span>Add New Sport</span>
        </Button>
      </div>

      {(loadError || actionError) && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          <span>{loadError || actionError}</span>
          {loadError && (
            <Button variant="ghost" size="sm" onClick={() => void loadData()}>
              Retry
            </Button>
          )}
        </div>
      )}

      {/* Search & Status Filter */}
      <div className="flex flex-col gap-2.5 xs:flex-row xs:items-center xs:justify-between">
        <label className="relative flex w-full flex-1 items-center xs:max-w-sm">
          <span className="pointer-events-none absolute left-3.5 text-slate-500 dark:text-slate-400">
            <Icon name="search" size={17} />
          </span>
          <input
            type="search"
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-900 shadow-xs transition-colors placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/12 sm:h-11 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-slate-200 dark:focus:ring-slate-200/15"
            placeholder="Search sports by name..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute right-1.5 grid size-8 cursor-pointer place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            >
              <Icon name="x" size={15} />
            </button>
          )}
        </label>

        <Dropdown
          ariaLabel="Filter sports by status"
          containerClassName="w-full shrink-0 xs:w-44"
          fullWidth
          onChange={setStatusFilter}
          options={[
            { value: "all", label: "All Statuses" },
            { value: "active", label: "Active" },
            { value: "inactive", label: "Inactive" },
          ]}
          size="sm"
          value={statusFilter}
        />
      </div>

      {/* Loading / Grid / Empty */}
      {loading ? (
        <AdminSportsGridSkeleton count={6} />
      ) : filteredSports.length ? (
        <>
          {/* Mobile compact horizontal cards */}
          <div className="flex flex-col gap-3 sm:hidden">
            {filteredSports.map((sport) => {
              const assignedAdmins = adminsBySport.get(sport.slug) ?? [];
              const sportCount = counts[sport.slug] ?? { registrationsCount: 0, teamMembersCount: 0 };
              const isActive = sport.status === "active";
              const adminSummary =
                assignedAdmins.length === 0
                  ? "Unassigned"
                  : assignedAdmins.length === 1
                  ? assignedAdmins[0]
                  : `${assignedAdmins[0]} +${assignedAdmins.length - 1}`;

              return (
                <article
                  key={sport.slug}
                  className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start gap-3">
                    {sport.coverImageUrl ? (
                      <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-slate-950">
                        <AppImage
                          src={sport.coverImageUrl}
                          alt={sport.name}
                          fill
                          sizes="56px"
                          cloudinary={{ width: 140, height: 140, crop: "fill" }}
                          className="object-cover"
                        />
                      </div>
                    ) : sport.logoUrl ? (
                      <SportLogo
                        slug={sport.slug}
                        name={sport.name}
                        logoUrl={sport.logoUrl}
                        variant="tile"
                        size="md"
                        className="size-14 rounded-xl"
                      />
                    ) : (
                      <div className="grid size-14 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary-800 via-primary-950 to-slate-950 text-white/90">
                        <SportIcon sport={sport.slug} size={26} strokeWidth={1.5} />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                          {sport.name}
                        </h3>
                        <StatusPill tone={isActive ? "success" : "neutral"} size="sm" className="shrink-0">
                          {isActive ? "Active" : "Inactive"}
                        </StatusPill>
                      </div>

                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {sport.participationType} · {sport.venueType}
                      </p>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                        <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                          {sportCount.registrationsCount}{" "}
                          <span className="font-normal text-slate-500 dark:text-slate-400">regs</span>
                        </span>
                        <span className="font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                          {sportCount.teamMembersCount}{" "}
                          <span className="font-normal text-slate-500 dark:text-slate-400">squad</span>
                        </span>
                        <span
                          className={`truncate ${
                            assignedAdmins.length === 0
                              ? "font-semibold text-amber-700 dark:text-amber-400"
                              : "text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {adminSummary}
                        </span>
                      </div>
                    </div>
                  </div>

                  <footer className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1 justify-center gap-1.5"
                      onClick={() => router.push(`/admin/${sport.slug}`)}
                    >
                      <span>Manage Sport</span>
                      <Icon name="arrow" size={15} />
                    </Button>
                    <IconButton
                      label={isActive ? `Deactivate ${sport.name}` : `Activate ${sport.name}`}
                      disabled={togglingSlug === sport.slug}
                      onClick={() => setStatusTarget(sport)}
                      variant="subtle"
                    >
                      <Icon name={isActive ? "eye-off" : "eye"} size={15} />
                    </IconButton>
                    <IconButton
                      label={`Delete ${sport.name}`}
                      onClick={() => {
                        setDeleteTarget(sport);
                        setDeleteConfirmName("");
                        setDeleteError("");
                      }}
                      variant="danger"
                    >
                      <Icon name="trash" size={16} />
                    </IconButton>
                  </footer>
                </article>
              );
            })}
          </div>

          {/* Tablet & Desktop editorial grid */}
          <div className="hidden gap-6 sm:grid sm:grid-cols-2 lg:grid-cols-3">
          {filteredSports.map((sport) => {
            const assignedAdmins = adminsBySport.get(sport.slug) ?? [];
            const sportCount = counts[sport.slug] ?? { registrationsCount: 0, teamMembersCount: 0 };
            const isActive = sport.status === "active";

            return (
              <article
                key={sport.slug}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all hover:border-primary-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="relative h-36 w-full overflow-hidden bg-slate-950">
                  {sport.coverImageUrl ? (
                    <>
                      <AppImage
                        src={sport.coverImageUrl}
                        alt={sport.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        cloudinary={{ width: 720, height: 320, crop: "fill" }}
                        className="object-cover"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/50 via-transparent to-slate-950/20" />
                    </>
                  ) : (
                    <div className="relative h-full w-full bg-gradient-to-br from-primary-800 via-primary-950 to-slate-950">
                      <SportIcon
                        sport={sport.slug}
                        size={116}
                        strokeWidth={1.15}
                        className="pointer-events-none absolute -bottom-4 -right-4 text-white/[0.09]"
                      />
                    </div>
                  )}
                  <span className="absolute right-3 top-3 z-10">
                    <StatusPill tone={isActive ? "success" : "neutral"} size="sm">
                      {isActive ? "Active" : "Inactive"}
                    </StatusPill>
                  </span>
                </div>

                <div className="flex flex-1 flex-col px-5 pb-5 pt-0">
                  <div className="-mt-7 mb-3 flex items-end justify-between gap-2">
                    <SportLogo
                      slug={sport.slug}
                      name={sport.name}
                      logoUrl={sport.logoUrl}
                      variant="crest"
                      className="relative z-10"
                    />
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {sport.participationType} · {sport.venueType}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {sport.name}
                  </h3>
                  <p className="mt-2 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {sport.description}
                  </p>

                  <div className="my-4 grid grid-cols-2 gap-2 rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-center dark:border-slate-800 dark:bg-slate-800/40">
                    <div>
                      <strong className="block text-sm font-bold text-slate-900 dark:text-slate-100">
                        {sportCount.registrationsCount}
                      </strong>
                      <span className="text-xs text-slate-500 dark:text-slate-400">Active regs</span>
                    </div>
                    <div>
                      <strong className="block text-sm font-bold text-slate-900 dark:text-slate-100">
                        {sportCount.teamMembersCount}
                      </strong>
                      <span className="text-xs text-slate-500 dark:text-slate-400">Squad members</span>
                    </div>
                  </div>

                  <div className="mb-4 flex items-center justify-between gap-2 text-xs">
                    <span className="shrink-0 text-slate-500 dark:text-slate-400">Assigned admin:</span>
                    <strong
                      className={`truncate font-semibold ${
                        assignedAdmins.length === 0
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-slate-800 dark:text-slate-200"
                      }`}
                    >
                      {assignedAdmins.length > 0 ? assignedAdmins.join(", ") : "Unassigned"}
                    </strong>
                  </div>

                  <footer className="flex items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1 justify-center gap-1.5"
                      onClick={() => router.push(`/admin/${sport.slug}`)}
                    >
                      <span>Manage Sport</span>
                      <Icon name="arrow" size={15} />
                    </Button>
                    <IconButton
                      label={isActive ? `Deactivate ${sport.name}` : `Activate ${sport.name}`}
                      disabled={togglingSlug === sport.slug}
                      onClick={() => setStatusTarget(sport)}
                      variant="subtle"
                    >
                      <Icon name={isActive ? "eye-off" : "eye"} size={15} />
                    </IconButton>
                    <IconButton
                      label={`Delete ${sport.name}`}
                      onClick={() => {
                        setDeleteTarget(sport);
                        setDeleteConfirmName("");
                        setDeleteError("");
                      }}
                      variant="danger"
                    >
                      <Icon name="trash" size={16} />
                    </IconButton>
                  </footer>
                </div>
              </article>
            );
          })}
          </div>
        </>
      ) : sports.length ? (
        <EmptyState
          icon="search"
          title="No matching sports"
          description="Try another search term or status filter."
          action={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuery("");
                setStatusFilter("all");
              }}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <EmptyState
          icon="trophy"
          title="No sports yet"
          description="Add the first sport to the university portal."
          action={
            <Button variant="primary" onClick={() => setCreateModalOpen(true)} size="sm">
              Add New Sport
            </Button>
          }
        />
      )}

      {/* Add New Sport Modal */}
      <Modal
        isOpen={createModalOpen}
        onClose={closeCreateModal}
        size="md"
        ariaLabelledBy="create-sport-title"
      >
        <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              Sports catalog
            </span>
            <h2 id="create-sport-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Add New Sport
            </h2>
          </div>
          <button
            aria-label="Close sport form"
            className="grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={closeCreateModal}
            type="button"
          >
            <Icon name="x" size={19} />
          </button>
        </header>

        <form onSubmit={handleCreateSport} className="py-4">
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FloatingField
                autoFocus
                id="newSportName"
                label="Sport Name"
                onChange={(event) => {
                  const nextName = event.target.value;
                  setDraft((current) => ({
                    ...current,
                    name: nextName,
                    slug: slugTouched ? current.slug : slugifyName(nextName),
                  }));
                }}
                placeholder="e.g. Hockey"
                required
                type="text"
                value={draft.name}
              />
              <FloatingField
                helper="Used in the page link (e.g. /sports/hockey)"
                id="newSportSlug"
                label="Sport Web Address"
                onChange={(event) => {
                  setSlugTouched(true);
                  setDraft((current) => ({
                    ...current,
                    slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                  }));
                }}
                placeholder="e.g. hockey"
                required
                type="text"
                value={draft.slug}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Dropdown
                fullWidth
                id="newSportParticipation"
                label="Participation Type"
                onChange={(val) =>
                  setDraft((current) => ({
                    ...current,
                    participationType: val as ParticipationType,
                  }))
                }
                options={[
                  { value: "Team Sports", label: "Team Sports" },
                  { value: "Individual", label: "Individual" },
                ]}
                size="lg"
                value={draft.participationType}
              />
              <Dropdown
                fullWidth
                id="newSportVenue"
                label="Venue Type"
                onChange={(val) =>
                  setDraft((current) => ({ ...current, venueType: val as VenueType }))
                }
                options={[
                  { value: "Outdoor", label: "Outdoor" },
                  { value: "Indoor", label: "Indoor" },
                ]}
                size="lg"
                value={draft.venueType}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="newSportDesc"
                className="text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Description (min 10 characters)
              </label>
              <textarea
                id="newSportDesc"
                rows={3}
                required
                className="w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/12 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-slate-200 dark:focus:ring-slate-200/15"
                placeholder="Briefly describe the sport programme"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, description: event.target.value }))
                }
                value={draft.description}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FloatingField
                id="newSportCoach"
                label="Coach Name"
                onChange={(e) => setDraft((c) => ({ ...c, coachName: e.target.value }))}
                placeholder="Optional"
                type="text"
                value={draft.coachName}
              />
              <FloatingField
                id="newSportEmail"
                label="Contact Email"
                onChange={(e) => setDraft((c) => ({ ...c, contactEmail: e.target.value }))}
                placeholder="Optional"
                type="email"
                value={draft.contactEmail}
              />
              <FloatingField
                id="newSportPhone"
                label="Contact Phone"
                onChange={(e) => setDraft((c) => ({ ...c, contactPhone: e.target.value }))}
                placeholder="Optional"
                type="tel"
                value={draft.contactPhone}
              />
            </div>

            <div className="flex items-center gap-4 rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <SportLogo
                slug={draft.slug || draft.name || "default"}
                name={draft.name || "Sport"}
                logoUrl={logoPreview}
                variant="tile"
                size="md"
              />
              <div className="flex flex-col gap-1">
                <strong className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Sport logo
                </strong>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Optional. JPG, PNG, or WebP (max 5 MB).
                </p>
                <input
                  type="file"
                  ref={logoInput}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      if (logoPreview) URL.revokeObjectURL(logoPreview);
                      setLogoFile(file);
                      setLogoPreview(URL.createObjectURL(file));
                    }
                  }}
                />
                <div className="mt-1 flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    onClick={() => logoInput.current?.click()}
                  >
                    {logoFile ? "Change Logo" : "Choose Logo"}
                  </Button>
                  {logoFile && (
                    <Button
                      variant="ghost"
                      size="sm"
                      type="button"
                      className="text-rose-600 hover:bg-rose-50 dark:text-rose-400"
                      onClick={() => {
                        if (logoPreview) URL.revokeObjectURL(logoPreview);
                        setLogoFile(null);
                        setLogoPreview("");
                      }}
                    >
                      Remove
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4 rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="relative flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-400">
                {coverPreview ? (
                  <AppImage
                    alt="Cover preview"
                    src={coverPreview}
                    fill
                    sizes="96px"
                    className="object-cover"
                    unoptimized
                  />
                ) : (
                  <Icon name="upload" size={24} />
                )}
              </div>
              <div className="flex flex-col gap-1">
                <strong className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Cover image
                </strong>
                <p className="text-xs text-slate-500 dark:text-slate-400">JPG, PNG, or WebP (max 5 MB).</p>
                <input
                  type="file"
                  ref={coverInput}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      if (coverPreview) URL.revokeObjectURL(coverPreview);
                      setCoverFile(file);
                      setCoverPreview(URL.createObjectURL(file));
                    }
                  }}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  className="mt-1 self-start"
                  onClick={() => coverInput.current?.click()}
                >
                  {coverFile ? "Change Image" : "Choose Image"}
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div>
                <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                  Public status
                </strong>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Make this sport visible on the public portal.
                </p>
              </div>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={draft.status === "active"}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      status: event.target.checked ? "active" : "inactive",
                    }))
                  }
                  className="rounded border-slate-300 text-primary-700 focus:ring-primary-700"
                />
                <strong className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {draft.status === "active" ? "Active" : "Inactive"}
                </strong>
              </label>
            </div>

            {formError && (
              <span className="text-xs font-semibold text-red-600 dark:text-red-400">
                {formError}
              </span>
            )}
          </div>

          <footer className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              variant="ghost"
              size="sm"
              onClick={closeCreateModal}
              type="button"
              disabled={creating}
            >
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" disabled={creating}>
              {creating ? "Creating..." : "Create Sport"}
            </Button>
          </footer>
        </form>
      </Modal>

      {/* Active / Inactive Confirmation Modal */}
      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        loading={Boolean(statusTarget && togglingSlug === statusTarget.slug)}
        onCancel={() => {
          if (!togglingSlug) setStatusTarget(null);
        }}
        onConfirm={() => void handleConfirmToggleStatus()}
        tone={statusTarget?.status === "active" ? "danger" : "primary"}
        icon={statusTarget?.status === "active" ? "eye-off" : "eye"}
        title={
          statusTarget
            ? statusTarget.status === "active"
              ? `Deactivate ${statusTarget.name}?`
              : `Activate ${statusTarget.name}?`
            : ""
        }
        description={
          statusTarget
            ? statusTarget.status === "active"
              ? `${statusTarget.name} will be hidden from the public sports directory and students will not be able to view or register for it until it is reactivated. Existing registrations and roster data will be kept.`
              : `${statusTarget.name} will become visible in the public sports directory and open for students to view and register.`
            : ""
        }
        confirmLabel={
          statusTarget?.status === "active" ? "Deactivate Sport" : "Activate Sport"
        }
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        size="sm"
        ariaLabelledBy="delete-sport-title"
      >
        {deleteTarget && (
          <div className="flex flex-col items-center py-2 text-center">
            <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400">
              <Icon name="trash" size={24} />
            </span>
            <h2 id="delete-sport-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Delete {deleteTarget.name}?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              This will revoke admin assignments, remove registrations, history, roster, timetable,
              events, and the cover image. This cannot be undone.
            </p>

            <div className="mt-4 w-full text-left">
              <FloatingField
                id="confirmDeleteSportName"
                label={`Type "${deleteTarget.name}" to confirm`}
                onChange={(e) => {
                  setDeleteConfirmName(e.target.value);
                  setDeleteError("");
                }}
                placeholder={deleteTarget.name}
                type="text"
                value={deleteConfirmName}
              />
            </div>

            {deleteError && (
              <p className="mt-2 text-xs font-semibold text-red-600 dark:text-red-400">
                {deleteError}
              </p>
            )}

            <div className="mt-6 flex w-full justify-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={deleting || deleteConfirmName.trim() !== deleteTarget.name}
                onClick={() => void handleDeleteSport()}
              >
                {deleting ? "Deleting..." : "Delete Permanently"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export { ManageAllSports };
