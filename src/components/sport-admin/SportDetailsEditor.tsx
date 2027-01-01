"use client";

import { useState, useRef, useEffect, useCallback, type FormEvent, type ChangeEvent } from "react";
import FloatingField from "../ui/FloatingField";
import Dropdown from "../ui/Dropdown";
import Button from "../ui/Button";
import EmptyState from "../ui/EmptyState";
import Icon from "../icons/Icon";
import { useAuth } from "@/hooks/useAuth";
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

  const [uploadingCover, setUploadingCover] = useState(false);
  const [coverError, setCoverError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState("");
  const [saveError, setSaveError] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
  };

  const loadSport = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const doc = await getManagedSport(sportId);
      if (!doc) {
        setLoadError("Sport document not found.");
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
    void loadSport();
  }, [loadSport]);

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

  const handleDiscard = () => {
    if (loadedSport) {
      hydrate(loadedSport);
    }
    setSaveError("");
    setSaveSuccess("");
    setCoverError("");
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
          }
        : {
            description: description.trim(),
            coachName: coachName.trim(),
            contactEmail: contactEmail.trim().toLowerCase(),
            contactPhone: contactPhone.trim(),
            coverImageUrl,
            coverImagePublicId,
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
    return (
      <div className="space-y-6 pb-16">
        <div className="h-12 w-64 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-52 animate-pulse rounded-2xl bg-white dark:bg-slate-900" />
        <div className="h-52 animate-pulse rounded-2xl bg-white dark:bg-slate-900" />
      </div>
    );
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
    <form className="flex flex-col gap-8 pb-16" onSubmit={handleSave}>
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Sport Details
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Update the information students see on the public {loadedSport.name} page.
        </p>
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
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Basic Info</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sport name, classification, and public visibility.
            </p>
          </div>
          {!isSuperAdmin && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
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
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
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
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Description</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Explain what students can expect from this sport.
          </p>
        </div>

        <textarea
          rows={5}
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-lg border border-slate-200 p-3 text-xs leading-relaxed text-slate-800 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          placeholder="Describe training, competitions, and how students can join..."
        />
        <span className="mt-1.5 block text-[11px] text-slate-400">
          {description.length} / 1500 characters (minimum 10)
        </span>
      </section>

      {/* Card 3: Contact Info */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Contact Info</h3>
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

      {/* Card 4: Cover Image */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex items-end justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Cover Image</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Shown at the top of the public sport page and in the directory.
            </p>
          </div>
          <span className="rounded bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
            Cloudinary
          </span>
        </div>

        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="relative flex h-32 w-52 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
            {coverImageUrl ? (
              <>
                <img
                  alt={`${loadedSport.name} cover preview`}
                  src={coverImageUrl}
                  className="h-full w-full object-cover"
                />
                <span className="absolute bottom-2 left-2 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
                  Current cover
                </span>
              </>
            ) : (
              <Icon name="upload" size={24} className="text-slate-400" />
            )}
          </div>

          <div className="flex flex-col gap-2">
            <strong className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Upload a cover image
            </strong>
            <p className="text-[11px] text-slate-400">
              JPG, PNG, or WebP. Recommended 1600 × 900px, max 5MB.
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
                {uploadingCover ? "Uploading..." : coverImageUrl ? "Change Image" : "Choose Image"}
              </Button>
              {coverImageUrl && (
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  className="text-rose-600 hover:bg-rose-50 dark:text-rose-400"
                  onClick={() => {
                    setCoverImageUrl("");
                    setCoverImagePublicId("");
                  }}
                >
                  Remove
                </Button>
              )}
            </div>
            {coverError && (
              <p className="text-xs font-semibold text-red-600 dark:text-red-400">{coverError}</p>
            )}
          </div>
        </div>
      </section>

      {/* Save bar */}
      <div className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
        <div>
          {saveSuccess ? (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Icon name="check" size={16} /> {saveSuccess}
            </span>
          ) : (
            <span className="text-xs text-slate-400">
              Click Save Changes to publish updates to the public portal.
            </span>
          )}
        </div>
        <div className="flex items-center justify-end gap-3">
          <Button variant="ghost" type="button" size="sm" onClick={handleDiscard} disabled={saving}>
            Discard
          </Button>
          <Button variant="primary" type="submit" size="sm" disabled={saving || uploadingCover}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>
    </form>
  );
}

export { SportDetailsEditor };
