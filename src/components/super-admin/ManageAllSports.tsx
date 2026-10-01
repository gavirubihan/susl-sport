"use client";

import { useState, useRef, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import FloatingField from "../ui/FloatingField";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import StatusPill from "../ui/StatusPill";
import EmptyState from "../ui/EmptyState";
import Icon from "../icons/Icon";
import type { ManagedSportRecord } from "../../types/sport";

export default function ManageAllSports() {
  const router = useRouter();
  const categories = ["All", "Team Sports", "Individual", "Indoor", "Outdoor"];
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sports, setSports] = useState<ManagedSportRecord[]>([
    {
      id: 1,
      name: "Football",
      slug: "football",
      category: "Team Sports",
      description: "Competitive university football programme.",
      icon: "football",
      status: "Active",
      registrations: 248,
      members: 22,
      admin: "Kasun Perera",
      adminEmail: "kasun.p@staff.sab.ac.lk",
      lastUpdated: "2025-05-12",
    },
    {
      id: 2,
      name: "Basketball",
      slug: "basketball",
      category: "Team Sports",
      description: "Indoor basketball for university teams.",
      icon: "basketball",
      status: "Active",
      registrations: 186,
      members: 18,
      admin: "Shanika Silva",
      adminEmail: "shanika.s@staff.sab.ac.lk",
      lastUpdated: "2025-05-10",
    },
    {
      id: 3,
      name: "Badminton",
      slug: "badminton",
      category: "Indoor",
      description: "Social and competitive badminton.",
      icon: "badminton",
      status: "Active",
      registrations: 142,
      members: 18,
      admin: "Kasun Perera",
      adminEmail: "kasun.p@staff.sab.ac.lk",
      lastUpdated: "2025-05-09",
    },
    {
      id: 4,
      name: "Athletics",
      slug: "athletics",
      category: "Individual",
      description: "Track and field training and competition.",
      icon: "athletics",
      status: "Active",
      registrations: 109,
      members: 26,
      admin: "Dinesh Jayawardena",
      adminEmail: "dinesh.j@staff.sab.ac.lk",
      lastUpdated: "2025-05-05",
    },
    {
      id: 5,
      name: "Swimming",
      slug: "swimming",
      category: "Individual",
      description: "University swimming and aquatic training.",
      icon: "swimming",
      status: "Inactive",
      registrations: 94,
      members: 14,
      admin: null,
      adminEmail: null,
      lastUpdated: "2025-04-20",
    },
    {
      id: 6,
      name: "Cricket",
      slug: "cricket",
      category: "Outdoor",
      description: "Campus cricket teams and tournaments.",
      icon: "cricket",
      status: "Active",
      registrations: 172,
      members: 24,
      admin: "Ruwan Fernando",
      adminEmail: "ruwan.f@staff.sab.ac.lk",
      lastUpdated: "2025-05-01",
    },
  ]);

  const emptySport: ManagedSportRecord = {
    id: 0,
    name: "",
    slug: "",
    category: "Team Sports",
    description: "",
    icon: "trophy",
    status: "Active",
    registrations: 0,
    members: 0,
    admin: null,
    adminEmail: null,
    lastUpdated: new Date().toISOString().split("T")[0],
  };

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [draft, setDraft] = useState<ManagedSportRecord>(emptySport);
  const [coverPreview, setCoverPreview] = useState("");
  const [formError, setFormError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<ManagedSportRecord | null>(null);
  const coverInput = useRef<HTMLInputElement | null>(null);

  const filteredSports = sports.filter((sport) => {
    const matchesQuery = !query.trim() || sport.name.toLowerCase().includes(query.trim().toLowerCase());
    const matchesCategory =
      category === "All" ||
      sport.category === category ||
      (category === "Outdoor" && ["Football", "Athletics", "Cricket"].includes(sport.name)) ||
      (category === "Indoor" && ["Basketball", "Badminton", "Swimming"].includes(sport.name));
    return matchesQuery && matchesCategory;
  });

  const closeCreateModal = () => {
    setCreateModalOpen(false);
    setDraft(emptySport);
    setCoverPreview("");
    setFormError("");
  };

  const createSport = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim() || !draft.description.trim()) {
      setFormError("Enter a sport name and description");
      return;
    }
    const slug = draft.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    setSports((current) => [...current, { ...draft, id: Date.now(), slug }]);
    closeCreateModal();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
            University Sports Center
          </span>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">All Sports</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Create, review, and manage every sport available through the portal.
          </p>
        </div>
        <Button variant="primary" onClick={() => setCreateModalOpen(true)} size="sm" className="gap-2 self-start sm:self-end">
          <Icon name="plus" size={17} />
          <span>Add New Sport</span>
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative flex flex-1 items-center max-w-sm">
          <span className="pointer-events-none absolute left-3.5 text-slate-400">
            <Icon name="search" size={17} />
          </span>
          <input
            type="search"
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-xs text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            placeholder="Search sports"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>

        <div className="flex flex-wrap gap-1.5" aria-label="Filter by category">
          {categories.map((item) => (
            <button
              key={item}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                category === item
                  ? "bg-primary-700 text-white dark:bg-primary-600"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
              onClick={() => setCategory(item)}
              type="button"
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      {/* Sports Grid */}
      {filteredSports.length ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSports.map((sport) => (
            <article
              key={sport.id}
              className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-all hover:border-primary-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-850"
            >
              <div className="relative flex h-36 items-center justify-center bg-slate-50 text-primary-700 dark:bg-slate-800/60 dark:text-primary-400">
                <Icon name={sport.icon} size={48} />
                <span className="absolute top-3 right-3">
                  <StatusPill tone={sport.status === "Active" ? "success" : "neutral"} size="sm">
                    {sport.status}
                  </StatusPill>
                </span>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {sport.category}
                </span>
                <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-slate-100">
                  {sport.name}
                </h3>
                <p className="mt-1 flex-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {sport.description}
                </p>

                <div className="my-4 grid grid-cols-2 gap-2 rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-center dark:border-slate-800 dark:bg-slate-800/40">
                  <div>
                    <strong className="block text-sm font-bold text-slate-900 dark:text-slate-100">
                      {sport.registrations}
                    </strong>
                    <span className="text-[10px] text-slate-400">Registrations</span>
                  </div>
                  <div>
                    <strong className="block text-sm font-bold text-slate-900 dark:text-slate-100">
                      {sport.members}
                    </strong>
                    <span className="text-[10px] text-slate-400">Team members</span>
                  </div>
                </div>

                <div className="mb-4 flex items-center justify-between text-xs">
                  <span className="text-slate-400">Assigned admin:</span>
                  <strong
                    className={`font-semibold ${
                      !sport.admin ? "text-amber-600 dark:text-amber-400" : "text-slate-800 dark:text-slate-200"
                    }`}
                  >
                    {sport.admin || "Unassigned"}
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
                  <button
                    aria-label={`Delete ${sport.name}`}
                    className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    onClick={() => setDeleteTarget(sport)}
                    type="button"
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </footer>
              </div>
            </article>
          ))}
        </div>
      ) : sports.length ? (
        <EmptyState
          icon="search"
          title="No matching sports"
          description="Try another search or category filter."
          action={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setQuery("");
                setCategory("All");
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
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              Sports catalog
            </span>
            <h2 id="create-sport-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Add New Sport
            </h2>
          </div>
          <button
            aria-label="Close sport form"
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={closeCreateModal}
            type="button"
          >
            <Icon name="x" size={19} />
          </button>
        </header>

        <form onSubmit={createSport} className="py-4">
          <div className="flex flex-col gap-4">
            <FloatingField
              autoFocus
              id="newSportName"
              label="Sport Name"
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
              placeholder="e.g. Hockey"
              type="text"
              value={draft.name}
            />

            <div className="relative">
              <label
                htmlFor="newSportCat"
                className="absolute -top-2 left-2.5 z-10 bg-white px-1 text-[10px] font-semibold text-slate-500 dark:bg-slate-900 dark:text-slate-400"
              >
                Category
              </label>
              <select
                id="newSportCat"
                className="h-12 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, category: event.target.value }))
                }
                value={draft.category}
              >
                {categories.slice(1).map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="newSportDesc"
                className="text-[11px] font-semibold text-slate-600 dark:text-slate-400"
              >
                Description
              </label>
              <textarea
                id="newSportDesc"
                rows={3}
                className="w-full rounded-lg border border-slate-200 p-3 text-xs text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                placeholder="Briefly describe the sport programme"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, description: event.target.value }))
                }
                value={draft.description}
              />
            </div>

            <div className="flex items-center gap-4 rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex h-16 w-24 items-center justify-center overflow-hidden rounded-lg bg-slate-200 text-slate-400 dark:bg-slate-700">
                {coverPreview ? (
                  <img alt="Preview" src={coverPreview} className="h-full w-full object-cover" />
                ) : (
                  <Icon name="upload" size={24} />
                )}
              </div>
              <div className="flex flex-col gap-1">
                <strong className="text-xs font-bold text-slate-900 dark:text-slate-100">Cover image</strong>
                <p className="text-[11px] text-slate-400">JPG, PNG, or WebP. Recommended 1600 × 900px.</p>
                <input
                  type="file"
                  ref={coverInput}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) setCoverPreview(URL.createObjectURL(file));
                  }}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  className="self-start mt-1"
                  onClick={() => coverInput.current?.click()}
                >
                  Choose Image
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <div>
                <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                  Public status
                </strong>
                <p className="text-[11px] text-slate-400">Make this sport visible on the public portal.</p>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.status === "Active"}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      status: event.target.checked ? "Active" : "Inactive",
                    }))
                  }
                  className="rounded border-slate-300 text-primary-700 focus:ring-primary-700"
                />
                <strong className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {draft.status}
                </strong>
              </label>
            </div>

            {formError && (
              <span className="text-xs font-semibold text-red-600 dark:text-red-400">{formError}</span>
            )}
          </div>

          <footer className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button variant="ghost" size="sm" onClick={closeCreateModal} type="button">
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Create Sport
            </Button>
          </footer>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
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
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              This will remove the sport and all associated data. This cannot be undone.
            </p>

            <div className="mt-6 flex w-full justify-center gap-3">
              <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setSports((current) => current.filter((sport) => sport.id !== deleteTarget.id));
                  setDeleteTarget(null);
                }}
              >
                Delete
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export { ManageAllSports };
