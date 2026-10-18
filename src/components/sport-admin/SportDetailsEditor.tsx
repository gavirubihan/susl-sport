"use client";

import { useState, useRef, useEffect, type FormEvent } from "react";
import Link from "next/link";
import FloatingField from "../ui/FloatingField";
import Button from "../ui/Button";
import Icon from "../icons/Icon";

export type SportDetailsEditorProps = {
  sport: string;
};

export default function SportDetailsEditor({ sport }: SportDetailsEditorProps) {
  const [status, setStatus] = useState(true);
  const [saved, setSaved] = useState(false);
  const [logo, setLogo] = useState<string | null>(null);
  const [isDraggingLogo, setIsDraggingLogo] = useState(false);
  const [coverImage, setCoverImage] = useState(
    "https://images.unsplash.com/photo-1571080096581-53aefc318ac3?auto=format&fit=crop&w=1200&q=82",
  );
  const fileInput = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let isMounted = true;
    if (typeof window !== "undefined") {
      const savedLogo = localStorage.getItem(`sport_logo_${sport.toLowerCase()}`);
      if (savedLogo) {
        setLogo(savedLogo);
      }
    }

    fetch(`/api/sports/${encodeURIComponent(sport.toLowerCase())}`)
      .then((res) => res.json())
      .then((json) => {
        if (!isMounted) return;
        if (json.success && json.data?.logo) {
          setLogo(json.data.logo);
        }
      })
      .catch((err) => console.warn("Failed to load sport logo from server:", err));

    return () => {
      isMounted = false;
    };
  }, [sport]);

  const persistLogoToServer = (logoData: string | null) => {
    fetch(`/api/sports/${encodeURIComponent(sport.toLowerCase())}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ logo: logoData }),
    }).catch((err) => console.error("Failed to save sport logo to server:", err));
  };

  const handleLogoUpload = (file: File) => {
    if (!file.type.startsWith("image/")) {
      alert("Please upload an image file (PNG, SVG, JPG, or WebP).");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      alert("File size exceeds 3MB. Please choose a smaller image.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setLogo(dataUrl);
      localStorage.setItem(`sport_logo_${sport.toLowerCase()}`, dataUrl);
      persistLogoToServer(dataUrl);
      window.dispatchEvent(new Event("storage"));
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setLogo(null);
    localStorage.removeItem(`sport_logo_${sport.toLowerCase()}`);
    persistLogoToServer(null);
    if (logoInputRef.current) {
      logoInputRef.current.value = "";
    }
    window.dispatchEvent(new Event("storage"));
  };

  const saveDetails = (event: FormEvent) => {
    event.preventDefault();
    if (logo) {
      localStorage.setItem(`sport_logo_${sport.toLowerCase()}`, logo);
    } else {
      localStorage.removeItem(`sport_logo_${sport.toLowerCase()}`);
    }
    persistLogoToServer(logo);
    window.dispatchEvent(new Event("storage"));
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <form className="flex flex-col gap-8 pb-16" onSubmit={saveDetails}>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
            Public sport page
          </span>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Edit Sport Details
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Update the information students see on the public {sport} page.
          </p>
        </div>
        <Link href={`/sports/${sport.toLowerCase()}`}>
          <Button variant="ghost" size="sm" className="gap-2">
            <span>Preview Public Page</span>
            <Icon name="arrow" size={16} />
          </Button>
        </Link>
      </div>

      {/* Card 1: Basic Info */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-850">
        <div className="mb-6 flex items-end justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Basic Info</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage the sport name, emblem/logo, and public availability.
            </p>
          </div>
          <span className="text-[11px] text-slate-400">Required</span>
        </div>

        <div className="max-w-xl">
          <FloatingField defaultValue={sport} id="editorSportName" label="Sport Name" type="text" />
        </div>

        {/* Logo Upload Feature */}
        <div className="mt-6 border-t border-slate-100 pt-6 dark:border-slate-800">
          <div className="mb-3 flex flex-col justify-between gap-1 sm:flex-row sm:items-center">
            <div>
              <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                Sport Logo / Emblem
              </strong>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                This logo is displayed in front of the sport title on the public page.
              </p>
            </div>
            {logo && (
              <span className="self-start rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 sm:self-auto">
                Custom Logo Active
              </span>
            )}
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {/* Square/Squircle Logo Preview */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingLogo(true);
              }}
              onDragLeave={() => setIsDraggingLogo(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingLogo(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleLogoUpload(file);
              }}
              onClick={() => logoInputRef.current?.click()}
              className={`group relative flex h-20 w-20 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 transition-all ${
                isDraggingLogo
                  ? "border-primary-600 bg-primary-50 ring-4 ring-primary-500/20 dark:border-primary-400 dark:bg-primary-950/40"
                  : logo
                  ? "border-slate-200 bg-white shadow-xs hover:border-primary-400 dark:border-slate-700 dark:bg-slate-800"
                  : "border-dashed border-slate-300 bg-slate-50 hover:border-primary-500 hover:bg-primary-50/40 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-primary-400"
              }`}
              title="Click or drag image to upload logo"
            >
              {logo ? (
                <>
                  <img
                    src={logo}
                    alt={`${sport} logo`}
                    className="h-full w-full object-contain p-2 transition-transform group-hover:scale-105"
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 text-white opacity-0 backdrop-blur-[1px] transition-opacity group-hover:opacity-100">
                    <Icon name="upload" size={18} />
                    <span className="mt-1 text-[9px] font-bold">Change</span>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center text-slate-400 transition-colors group-hover:text-primary-700 dark:text-slate-500 dark:group-hover:text-primary-300">
                  <Icon name="upload" size={22} />
                  <span className="mt-1 text-[9px] font-semibold">Upload Logo</span>
                </div>
              )}
            </div>

            {/* Action Buttons & Specs */}
            <div className="flex flex-1 flex-col gap-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleLogoUpload(file);
                }}
              />

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  className="gap-1.5 text-xs font-semibold"
                  onClick={() => logoInputRef.current?.click()}
                >
                  <Icon name="upload" size={15} />
                  <span>{logo ? "Choose New Logo" : "Upload Logo"}</span>
                </Button>

                {logo && (
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    className="text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    onClick={handleRemoveLogo}
                  >
                    <Icon name="x" size={14} className="mr-1" />
                    <span>Remove Logo</span>
                  </Button>
                )}
              </div>

              <p className="text-[11px] text-slate-400">
                Supports PNG, SVG, JPG or WebP. Square aspect ratio recommended (e.g. 256×256px), max 3MB.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40">
          <div>
            <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
              Public status
            </strong>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {status
                ? "The sport is visible and accepting registrations."
                : "The public sport page is hidden."}
            </p>
          </div>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={status}
              onChange={(event) => setStatus(event.target.checked)}
              className="sr-only"
            />
            <div
              className={`relative h-6 w-11 rounded-full transition-colors ${status ? "bg-primary-700 dark:bg-primary-600" : "bg-slate-300 dark:bg-slate-700"
                }`}
            >
              <div
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${status ? "translate-x-5" : "translate-x-0.5"
                  }`}
              />
            </div>
            <strong className="text-xs font-bold text-slate-700 dark:text-slate-300">
              {status ? "Active" : "Inactive"}
            </strong>
          </label>
        </div>
      </section>

      {/* Card 2: Description */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-850">
        <div className="mb-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Description</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Explain what students can expect from this sport.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <button type="button" className="px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
              <strong>B</strong>
            </button>
            <button type="button" className="px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
              <em>I</em>
            </button>
            <button type="button" className="px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
              • List
            </button>
            <button type="button" className="px-2 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
              Link
            </button>
          </div>
          <textarea
            rows={6}
            className="w-full rounded-lg border border-slate-200 p-3 text-xs leading-relaxed text-slate-800 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            defaultValue={`The university ${sport.toLowerCase()} programme welcomes students who want to compete, develop their skills, or become part of an active sporting community. Training is available throughout the academic year, with opportunities to represent the university at inter-university and regional competitions.`}
          />
          <span className="text-[11px] text-slate-400">
            Public description · 600 character recommendation
          </span>
        </div>
      </section>

      {/* Card 3: Contact Info */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-850">
        <div className="mb-6">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Contact Info</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Public contact details for student and fixture enquiries.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <FloatingField defaultValue="Coach S. Wijesinghe" id="editorCoach" label="Name" type="text" />
          <FloatingField defaultValue="football@sab.ac.lk" id="editorContactEmail" label="Contact Email" type="email" />
          <FloatingField defaultValue="452280176" id="editorContactPhone" label="Contact Phone" prefix="+94" type="tel" />
        </div>
      </section>

      {/* Card 4: Cover Image */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-850">
        <div className="mb-6 flex items-end justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Cover Image</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Shown at the top of the public sport page.
            </p>
          </div>
          <span className="rounded bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
            Cloudinary
          </span>
        </div>

        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="relative h-32 w-52 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800">
            <img alt={`${sport} cover preview`} src={coverImage} className="h-full w-full object-cover" />
            <span className="absolute bottom-2 left-2 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
              Current cover
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span className="text-primary-700 dark:text-primary-400">
                <Icon name="upload" size={20} />
              </span>
              <strong className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Upload a new cover image
              </strong>
            </div>
            <p className="text-[11px] text-slate-400">
              JPG, PNG or WebP. Recommended 1600 × 900px, up to 5MB.
            </p>
            <input
              type="file"
              ref={fileInput}
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) setCoverImage(URL.createObjectURL(file));
              }}
            />
            <Button
              variant="ghost"
              size="sm"
              type="button"
              className="self-start mt-1"
              onClick={() => fileInput.current?.click()}
            >
              Choose Image
            </Button>
            <small className="text-[10px] text-slate-400">
              Media will be optimized and delivered through Cloudinary after saving.
            </small>
          </div>
        </div>
      </section>

      {/* Save bar */}
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-850">
        <div>
          {saved ? (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Icon name="check" size={16} /> Changes saved successfully
            </span>
          ) : (
            <span className="text-xs text-slate-400">
              Unsaved changes are only visible after publishing.
            </span>
          )}
        </div>
        <div className="flex gap-3">
          <Button variant="ghost" type="reset" size="sm">
            Discard
          </Button>
          <Button variant="primary" type="submit" size="sm">
            Save Changes
          </Button>
        </div>
      </div>
    </form>
  );
}

export { SportDetailsEditor };
