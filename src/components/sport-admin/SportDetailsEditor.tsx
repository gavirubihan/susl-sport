"use client";

import {
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
  type FormEvent,
  type ChangeEvent,
} from "react";
import FloatingField from "../ui/FloatingField";
import Dropdown from "../ui/Dropdown";
import Button from "../ui/Button";
import AppImage from "../ui/AppImage";
import EmptyState from "../ui/EmptyState";
import { SportDetailsEditorSkeleton } from "../ui/Skeleton";
import Icon from "../icons/Icon";
import SportLogo from "../icons/SportLogo";
import { useAuth } from "@/hooks/useAuth";
import { useAdminReady } from "../layout/AdminAuthContext";
import { getManagedSport, updateSportDetails } from "@/lib/services/sportsAdmin";
import { uploadImage } from "@/lib/services/cloudinary";
import type {
  ManagedSport,
  ParticipationType,
  SportStatus,
  VenueType,
} from "@/lib/contracts/sports";

export type SportDetailsEditorProps = {
  sport: string;
};

export default function SportDetailsEditor({ sport }: SportDetailsEditorProps) {
  const adminReady = useAdminReady();
  const sportId = sport.trim().toLowerCase().replace(/\s+/g, "-");
  const { isSuperAdmin } = useAuth();

  const [loadedSport, setLoadedSport] = useState<ManagedSport | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Form fields
  const [name, setName] = useState("");
  const [participationType, setParticipationType] = useState<ParticipationType>("Team Sports");
  const [venueType, setVenueType] = useState<VenueType>("Outdoor");
  const [status, setStatus] = useState<SportStatus>("active");
  const [description, setDescription] = useState("");
  const [coachName, setCoachName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [coverImagePublicId, setCoverImagePublicId] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoPublicId, setLogoPublicId] = useState("");

  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverError, setCoverError] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState("");
  const [saveError, setSaveError] = useState("");

  const formRef = useRef<HTMLFormElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const hydrate = (record: ManagedSport) => {
    setName(record.name);
    setParticipationType(record.participationType);
    setVenueType(record.venueType);
    setStatus(record.status);
    setDescription(record.description);
    setCoachName(record.coachName);
    setContactEmail(record.contactEmail);
    setContactPhone(record.contactPhone);
    setCoverImageUrl(record.coverImageUrl);
    setCoverImagePublicId(record.coverImagePublicId);
    setLogoUrl(record.logoUrl);
    setLogoPublicId(record.logoPublicId);
  };

  const loadSport = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const doc = await getManagedSport(sportId);
      if (!doc) {
        setLoadError("Sport not found.");
        setLoadedSport(null);
      } else {
        setLoadedSport(doc);
        hydrate(doc);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load sport details.");
    } finally {
      setLoading(false);
    }
  }, [sportId]);

  useEffect(() => {
    if (!adminReady) return;
    void loadSport();
  }, [adminReady, loadSport]);

  const {
    basicInfoDirty,
    descriptionDirty,
    contactDirty,
    logoDirty,
    coverDirty,
    mediaDirty,
    changedSections,
    hasUnsavedChanges,
  } = useMemo(() => {
    if (!loadedSport) {
      return {
        basicInfoDirty: false,
        descriptionDirty: false,
        contactDirty: false,
        logoDirty: false,
        coverDirty: false,
        mediaDirty: false,
        changedSections: [] as string[],
        hasUnsavedChanges: false,
      };
    }

    const basic =
      isSuperAdmin &&
      (name.trim() !== loadedSport.name ||
        participationType !== loadedSport.participationType ||
        venueType !== loadedSport.venueType ||
        status !== loadedSport.status);
    const desc = description.trim() !== loadedSport.description;
    const contact =
      coachName.trim() !== loadedSport.coachName ||
      contactEmail.trim().toLowerCase() !== loadedSport.contactEmail ||
      contactPhone.trim() !== loadedSport.contactPhone;
    const logo = logoUrl !== loadedSport.logoUrl || logoPublicId !== loadedSport.logoPublicId;
    const cover =
      coverImageUrl !== loadedSport.coverImageUrl ||
      coverImagePublicId !== loadedSport.coverImagePublicId;

    const sections: string[] = [];
    if (basic) sections.push("Basic Info");
    if (desc) sections.push("Description");
    if (contact) sections.push("Contact Info");
    if (logo) sections.push("Sport Logo");
    if (cover) sections.push("Cover Image");

    return {
      basicInfoDirty: basic,
      descriptionDirty: desc,
      contactDirty: contact,
      logoDirty: logo,
      coverDirty: cover,
      mediaDirty: logo || cover,
      changedSections: sections,
      hasUnsavedChanges: sections.length > 0,
    };
  }, [
    loadedSport,
    isSuperAdmin,
    name,
    participationType,
    venueType,
    status,
    description,
    coachName,
    contactEmail,
    contactPhone,
    logoUrl,
    logoPublicId,
    coverImageUrl,
    coverImagePublicId,
  ]);

  useEffect(() => {
    if (hasUnsavedChanges && saveSuccess) {
      setSaveSuccess("");
    }
  }, [hasUnsavedChanges, saveSuccess]);

  useEffect(() => {
    if (!hasUnsavedChanges || saving) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges, saving]);

  useEffect(() => {
    if (!hasUnsavedChanges || saving || uploadingCover || uploadingLogo) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        formRef.current?.requestSubmit();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [hasUnsavedChanges, saving, uploadingCover, uploadingLogo]);

  const handleCoverUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadingCover(true);
    setCoverError("");
    try {
      const uploaded = await uploadImage(file, "sport-cover", sportId);
      setCoverImageUrl(uploaded.url);
      setCoverImagePublicId(uploaded.publicId);
    } catch (err) {
      setCoverError(err instanceof Error ? err.message : "Failed to upload cover image.");
    } finally {
      setUploadingCover(false);
    }
  };

  const handleLogoUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadingLogo(true);
    setLogoError("");
    try {
      const uploaded = await uploadImage(file, "sport-logo", sportId);
      setLogoUrl(uploaded.url);
      setLogoPublicId(uploaded.publicId);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : "Failed to upload sport logo.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleDiscard = () => {
    if (loadedSport) {
      hydrate(loadedSport);
    }
    setSaveError("");
    setSaveSuccess("");
    setCoverError("");
    setLogoError("");
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setSaveError("");
    setSaveSuccess("");

    if (description.trim().length < 10) {
      setSaveError("Description must be at least 10 characters.");
      return;
    }

    setSaving(true);
    try {
      const patch = isSuperAdmin
        ? {
            name: name.trim(),
            participationType,
            venueType,
            status,
            description: description.trim(),
            coachName: coachName.trim(),
            contactEmail: contactEmail.trim().toLowerCase(),
            contactPhone: contactPhone.trim(),
            coverImageUrl,
            coverImagePublicId,
            logoUrl,
            logoPublicId,
          }
        : {
            description: description.trim(),
            coachName: coachName.trim(),
            contactEmail: contactEmail.trim().toLowerCase(),
            contactPhone: contactPhone.trim(),
            coverImageUrl,
            coverImagePublicId,
            logoUrl,
            logoPublicId,
          };

      const updated = await updateSportDetails(sportId, patch, { asSuperAdmin: isSuperAdmin });
      setLoadedSport(updated);
      hydrate(updated);
      setSaveSuccess("Changes saved successfully.");
      window.setTimeout(() => setSaveSuccess(""), 3000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save sport details.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <SportDetailsEditorSkeleton />;
  }

  if (loadError || !loadedSport) {
    return (
      <EmptyState
        icon="trophy"
        title="Sport details unavailable"
        description={loadError || "Could not load this sport."}
        action={
          <Button variant="primary" size="sm" onClick={() => void loadSport()}>
            Retry
          </Button>
        }
      />
    );
  }

  return (
    <form ref={formRef} className="flex flex-col gap-8 pb-8" onSubmit={handleSave}>
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Sport Details
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Update the information students see on the public {loadedSport.name} page.
          </p>
        </div>

        {hasUnsavedChanges ? (
          <span
            role="status"
            className="inline-flex items-center gap-2 self-start rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-300"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-amber-500" />
            <span>Unsaved changes</span>
          </span>
        ) : (
          saveSuccess && (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 self-start rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <Icon name="check" size={14} />
              <span>All changes saved</span>
            </span>
          )
        )}
      </div>

      {saveError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          {saveError}
        </div>
      )}

      {/* Card 1: Basic Info */}
      <section
        className={`rounded-2xl border bg-white p-6 shadow-xs transition-colors dark:bg-slate-900 ${
          basicInfoDirty
            ? "border-amber-300/80 dark:border-amber-800/60"
            : "border-slate-200 dark:border-slate-800"
        }`}
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Basic Info</h3>
              {basicInfoDirty && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                  Modified
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sport name, classification, and public visibility.
            </p>
          </div>
          {!isSuperAdmin && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <Icon name="shield" size={12} />
              Managed by Super Admin
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <FloatingField
            disabled={!isSuperAdmin}
            id="editorSportName"
            label="Sport Name"
            onChange={(e) => setName(e.target.value)}
            required
            type="text"
            value={name}
          />
          <Dropdown
            disabled={!isSuperAdmin}
            fullWidth
            id="editorParticipationType"
            label="Participation Type"
            onChange={(val) => setParticipationType(val as ParticipationType)}
            options={[
              { value: "Team Sports", label: "Team Sports" },
              { value: "Individual", label: "Individual" },
            ]}
            size="lg"
            value={participationType}
          />
          <Dropdown
            disabled={!isSuperAdmin}
            fullWidth
            id="editorVenueType"
            label="Venue Type"
            onChange={(val) => setVenueType(val as VenueType)}
            options={[
              { value: "Outdoor", label: "Outdoor" },
              { value: "Indoor", label: "Indoor" },
            ]}
            size="lg"
            value={venueType}
          />
        </div>

        <div className="mt-6 flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div>
            <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
              Public status
            </strong>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {status === "active"
                ? "The sport is visible and accepting registrations."
                : "The public sport page is hidden."}
            </p>
          </div>

          <label
            className={`flex items-center gap-3 ${
              isSuperAdmin ? "cursor-pointer" : "cursor-not-allowed opacity-60"
            }`}
          >
            <input
              type="checkbox"
              disabled={!isSuperAdmin}
              checked={status === "active"}
              onChange={(event) => setStatus(event.target.checked ? "active" : "inactive")}
              className="sr-only"
            />
            <div
              className={`relative h-6 w-11 rounded-full transition-colors ${
                status === "active"
                  ? "bg-primary-700 dark:bg-primary-600"
                  : "bg-slate-300 dark:bg-slate-700"
              }`}
            >
              <div
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                  status === "active" ? "translate-x-5" : "translate-x-0.5"
                }`}
              />
            </div>
            <strong className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {status === "active" ? "Active" : "Inactive"}
            </strong>
          </label>
        </div>
      </section>

      {/* Card 2: Description */}
      <section
        className={`rounded-2xl border bg-white p-6 shadow-xs transition-colors dark:bg-slate-900 ${
          descriptionDirty
            ? "border-amber-300/80 dark:border-amber-800/60"
            : "border-slate-200 dark:border-slate-800"
        }`}
      >
        <div className="mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Description</h3>
            {descriptionDirty && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                Modified
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Explain what students can expect from this sport.
          </p>
        </div>

        <textarea
          rows={5}
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-lg border border-slate-200 p-3 text-sm leading-relaxed text-slate-800 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/12 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-slate-200 dark:focus:ring-slate-200/15"
          placeholder="Describe training, competitions, and how students can join..."
        />
        <span className="mt-1.5 block text-xs text-slate-500 dark:text-slate-400">
          {description.length} / 1500 characters (minimum 10)
        </span>
      </section>

      {/* Card 3: Contact Info */}
      <section
        className={`rounded-2xl border bg-white p-6 shadow-xs transition-colors dark:bg-slate-900 ${
          contactDirty
            ? "border-amber-300/80 dark:border-amber-800/60"
            : "border-slate-200 dark:border-slate-800"
        }`}
      >
        <div className="mb-6">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Contact Info</h3>
            {contactDirty && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                Modified
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Public contact details for student and fixture enquiries.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <FloatingField
            id="editorCoach"
            label="Coach / Coordinator Name"
            onChange={(e) => setCoachName(e.target.value)}
            placeholder="e.g. Coach S. Wijesinghe"
            type="text"
            value={coachName}
          />
          <FloatingField
            id="editorContactEmail"
            label="Contact Email"
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="sport@sab.ac.lk"
            type="email"
            value={contactEmail}
          />
          <FloatingField
            id="editorContactPhone"
            label="Contact Phone"
            onChange={(e) => setContactPhone(e.target.value)}
            placeholder="e.g. 045 228 0176"
            type="tel"
            value={contactPhone}
          />
        </div>
      </section>

      {/* Card 4: Sport Branding & Media */}
      <section
        className={`rounded-2xl border bg-white p-6 shadow-xs transition-colors dark:bg-slate-900 ${
          mediaDirty
            ? "border-amber-300/80 dark:border-amber-800/60"
            : "border-slate-200 dark:border-slate-800"
        }`}
      >
        <div className="mb-6 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Sport Branding &amp; Media
            </h3>
            {mediaDirty && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                Modified
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage the emblem and banner shown on the public sport page and directory.
          </p>
        </div>

        {/* Sport Logo Subsection */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <SportLogo
            logoUrl={logoUrl}
            name={name || loadedSport.name}
            slug={sportId}
            variant="preview"
          />

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Sport Logo
              </strong>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  logoUrl
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {logoUrl ? "Custom logo" : "Default icon"}
              </span>
              {logoDirty && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                  Unsaved
                </span>
              )}
            </div>
            <p className="max-w-lg text-xs text-slate-500 dark:text-slate-400">
              Shown as the sport emblem on the public sport page and directory. Square PNG, JPG,
              or WebP (max 5 MB).
            </p>
            <input
              type="file"
              ref={logoInputRef}
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void handleLogoUpload(e)}
            />
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                type="button"
                disabled={uploadingLogo}
                onClick={() => logoInputRef.current?.click()}
              >
                {uploadingLogo
                  ? "Uploading..."
                  : logoUrl
                    ? "Change Logo"
                    : "Upload Logo"}
              </Button>
              {logoUrl && (
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  disabled={uploadingLogo}
                  className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  onClick={() => {
                    setLogoUrl("");
                    setLogoPublicId("");
                    setLogoError("");
                  }}
                >
                  Remove
                </Button>
              )}
            </div>
            {logoError && (
              <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                {logoError}
              </p>
            )}
          </div>
        </div>

        <div className="my-6 border-t border-slate-100 dark:border-slate-800" />

        {/* Cover Image Subsection */}
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="relative flex h-32 w-52 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
            {coverImageUrl ? (
              <>
                <AppImage
                  alt={`${loadedSport.name} cover preview`}
                  src={coverImageUrl}
                  fill
                  sizes="208px"
                  cloudinary={{ width: 420, height: 256, crop: "fill" }}
                  className="object-cover"
                />
                <span
                  className={`absolute bottom-2 left-2 rounded px-1.5 py-0.5 text-xs font-medium backdrop-blur-xs ${
                    coverDirty ? "bg-amber-600/90 text-white" : "bg-black/65 text-white"
                  }`}
                >
                  {coverDirty ? "Unsaved cover" : "Current cover"}
                </span>
              </>
            ) : (
              <Icon name="upload" size={24} className="text-slate-400" />
            )}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Cover Image
              </strong>
              {coverDirty && !coverImageUrl && (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                  Cover removed · unsaved
                </span>
              )}
            </div>
            <p className="max-w-lg text-xs text-slate-500 dark:text-slate-400">
              Shown at the top of the public sport page and in the directory. Recommended 1600 ×
              900px, JPG, PNG, or WebP (max 5 MB).
            </p>
            <input
              type="file"
              ref={fileInputRef}
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void handleCoverUpload(e)}
            />
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                type="button"
                disabled={uploadingCover}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploadingCover
                  ? "Uploading..."
                  : coverImageUrl
                    ? "Change Image"
                    : "Choose Image"}
              </Button>
              {coverImageUrl && (
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  disabled={uploadingCover}
                  className="text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  onClick={() => {
                    setCoverImageUrl("");
                    setCoverImagePublicId("");
                    setCoverError("");
                  }}
                >
                  Remove
                </Button>
              )}
            </div>
            {coverError && (
              <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                {coverError}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Sticky Save Bar */}
      <div
        className={`sticky bottom-4 z-30 flex flex-col items-stretch justify-between gap-3 rounded-2xl border p-4 backdrop-blur-md transition-all sm:flex-row sm:items-center ${
          hasUnsavedChanges
            ? "border-amber-300/90 bg-white/95 shadow-lg shadow-slate-900/10 ring-1 ring-amber-200/70 dark:border-amber-800/70 dark:bg-slate-900/95 dark:ring-amber-900/40"
            : saveSuccess
              ? "border-emerald-200 bg-emerald-50/95 shadow-sm dark:border-emerald-900/60 dark:bg-emerald-950/80"
              : "border-slate-200 bg-white/90 shadow-xs dark:border-slate-800 dark:bg-slate-900/90"
        }`}
      >
        <div aria-live="polite" className="min-w-0">
          {hasUnsavedChanges ? (
            <div className="flex items-start gap-2.5">
              <span className="mt-1.5 h-2 w-2 shrink-0 animate-pulse rounded-full bg-amber-500" />
              <div className="min-w-0">
                <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                  You have unsaved changes
                </strong>
                <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                  Modified: {changedSections.join(", ")}
                </span>
              </div>
            </div>
          ) : saveSuccess ? (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <Icon name="check" size={16} />
              <span>Changes saved and published.</span>
            </span>
          ) : (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              All changes are up to date.
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center justify-end gap-3">
          <Button
            variant="ghost"
            type="button"
            size="sm"
            onClick={handleDiscard}
            disabled={saving || !hasUnsavedChanges}
          >
            Discard
          </Button>
          <Button
            variant="primary"
            type="submit"
            size="sm"
            disabled={saving || uploadingCover || uploadingLogo || !hasUnsavedChanges}
          >
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>
    </form>
  );
}

export { SportDetailsEditor };
