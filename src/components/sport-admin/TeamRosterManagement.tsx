"use client";

import { useState, useEffect, type FormEvent } from "react";
import FloatingField from "../ui/FloatingField";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import EmptyState from "../ui/EmptyState";
import Icon from "../icons/Icon";
import type { RosterMember, HistoricalTeamRecord } from "../../types/roster";

export type TeamRosterManagementProps = {
  sport: string;
};

const FACULTIES = [
  "Faculty of Agricultural Sciences",
  "Faculty of Applied Sciences",
  "Faculty of Computing",
  "Faculty of Geomatics",
  "Faculty of Management Studies",
  "Faculty of Medicine",
  "Faculty of Social Sciences and Languages",
  "Faculty of Technology",
];

const BATCHES = ["1st Year", "2nd Year", "3rd Year", "4th Year"];

type ColumnKey = "name" | "studentId" | "position" | "faculty" | "batch" | "contactNumber";

interface ColumnOption {
  key: ColumnKey;
  label: string;
}

const AVAILABLE_COLUMNS: ColumnOption[] = [
  { key: "name", label: "Full Name" },
  { key: "studentId", label: "Student ID" },
  { key: "position", label: "Role / Position" },
  { key: "faculty", label: "Faculty" },
  { key: "batch", label: "Batch" },
  { key: "contactNumber", label: "Contact Number" },
];

export default function TeamRosterManagement({ sport }: TeamRosterManagementProps) {
  const [maxTeamSize, setMaxTeamSize] = useState<number>(22);
  const [limitInput, setLimitInput] = useState<string>("22");
  const [limitFeedback, setLimitFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // PDF Export Modal State & Column Selection
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [selectedColumns, setSelectedColumns] = useState<Record<ColumnKey, boolean>>({
    name: true,
    studentId: true,
    position: true,
    faculty: true,
    batch: true,
    contactNumber: true,
  });

  // Historical Teams state
  const [teamHistory, setTeamHistory] = useState<HistoricalTeamRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(true);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [selectedHistoricalTeam, setSelectedHistoricalTeam] = useState<HistoricalTeamRecord | null>(null);

  // Save to History Modal state
  const [saveHistoryModalOpen, setSaveHistoryModalOpen] = useState(false);
  const [historyYearInput, setHistoryYearInput] = useState<string>("2024/2025");
  const [isCustomYear, setIsCustomYear] = useState<boolean>(false);
  const [confirmedImmutable, setConfirmedImmutable] = useState<boolean>(false);
  const [saveHistoryError, setSaveHistoryError] = useState<string>("");
  const [isSavingHistory, setIsSavingHistory] = useState<boolean>(false);
  const [historyFeedback, setHistoryFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const fetchHistory = async () => {
    try {
      setLoadingHistory(true);
      const res = await fetch(`/api/team-history?sport=${encodeURIComponent(sport)}`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setTeamHistory(json.data);
      }
    } catch (err) {
      console.warn("Failed to fetch team history:", err);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [sport]);

  useEffect(() => {
    const key = `team_capacity_${sport.toLowerCase()}`;
    const saved = localStorage.getItem(key);
    if (saved) {
      const parsed = parseInt(saved, 10);
      if (!isNaN(parsed) && parsed > 0) {
        setMaxTeamSize(parsed);
        setLimitInput(String(parsed));
      }
    }
  }, [sport]);

  const [members, setMembers] = useState<RosterMember[]>([
    {
      id: 1,
      name: "Kasun Perera",
      studentId: "22CIS0275",
      position: "Captain · Midfielder",
      faculty: "Faculty of Computing",
      batch: "3rd Year",
      contactNumber: "0771234567",
    },
    {
      id: 2,
      name: "Nimal Jayasinghe",
      studentId: "23APS0112",
      position: "Goalkeeper",
      faculty: "Faculty of Applied Sciences",
      batch: "2nd Year",
      contactNumber: "0712345678",
    },
    {
      id: 3,
      name: "Ravindu Silva",
      studentId: "21MGT0450",
      position: "Centre Back",
      faculty: "Faculty of Management Studies",
      batch: "4th Year",
      contactNumber: "0763456789",
    },
    {
      id: 4,
      name: "Dinesh Fernando",
      studentId: "24TEC0308",
      position: "Right Back",
      faculty: "Faculty of Technology",
      batch: "1st Year",
      contactNumber: "0784567890",
    },
    {
      id: 5,
      name: "Akila Bandara",
      studentId: "23GEO0184",
      position: "Midfielder",
      faculty: "Faculty of Geomatics",
      batch: "2nd Year",
      contactNumber: "0755678901",
    },
  ]);

  // Load current active roster from localStorage if available
  useEffect(() => {
    const key = `active_roster_${sport.toLowerCase()}`;
    const saved = localStorage.getItem(key);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMembers(parsed);
        }
      } catch {}
    }
  }, [sport]);

  const updateMembersAndPersist = (updater: (prev: RosterMember[]) => RosterMember[]) => {
    setMembers((current) => {
      const next = updater(current);
      try {
        localStorage.setItem(`active_roster_${sport.toLowerCase()}`, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const isTeamFull = members.length >= maxTeamSize;

  const emptyMember: RosterMember = {
    id: 0,
    name: "",
    studentId: "",
    position: "",
    faculty: FACULTIES[2], // Faculty of Computing
    batch: BATCHES[0], // 1st Year
    contactNumber: "",
  };

  const [editingMember, setEditingMember] = useState<RosterMember | null>(null);
  const [draft, setDraft] = useState<RosterMember>(emptyMember);
  const [formError, setFormError] = useState("");
  const [memberModal, setMemberModal] = useState<"add" | "edit" | null>(null);

  const handleUpdateLimit = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(limitInput.trim(), 10);
    if (isNaN(parsed) || parsed < 1) {
      setLimitFeedback({ type: "error", message: "Enter a valid team count of at least 1." });
      return;
    }
    if (parsed < members.length) {
      setLimitFeedback({
        type: "error",
        message: `Capacity cannot be lower than existing squad count (${members.length}).`,
      });
      return;
    }
    setMaxTeamSize(parsed);
    const key = `team_capacity_${sport.toLowerCase()}`;
    localStorage.setItem(key, String(parsed));
    window.dispatchEvent(new Event("sports_capacity_updated"));
    window.dispatchEvent(new Event("storage"));
    setLimitFeedback({ type: "success", message: `Team capacity updated to ${parsed} members.` });
    window.setTimeout(() => setLimitFeedback(null), 3000);
  };

  const openAdd = () => {
    if (isTeamFull) {
      setLimitFeedback({
        type: "error",
        message: `Team capacity of ${maxTeamSize} reached. Increase the team limit to add more members.`,
      });
      return;
    }
    setDraft(emptyMember);
    setEditingMember(null);
    setFormError("");
    setMemberModal("add");
  };

  const openEdit = (member: RosterMember) => {
    setEditingMember(member);
    setDraft({ ...member });
    setFormError("");
    setMemberModal("edit");
  };

  const closeMemberModal = () => {
    setEditingMember(null);
    setDraft(emptyMember);
    setFormError("");
    setMemberModal(null);
  };

  const saveMember = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim() || !draft.studentId.trim() || !draft.position.trim() || !draft.contactNumber.trim()) {
      setFormError("Complete all required fields");
      return;
    }
    if (!editingMember && members.length >= maxTeamSize) {
      setFormError(`Cannot add member. The team capacity of ${maxTeamSize} has already been reached.`);
      return;
    }
    if (editingMember) {
      updateMembersAndPersist((current) =>
        current.map((member) => (member.id === editingMember.id ? { ...draft } : member))
      );
    } else {
      updateMembersAndPersist((current) => [...current, { ...draft, id: Date.now() }]);
    }
    closeMemberModal();
  };

  const removeMember = (id: number) => {
    updateMembersAndPersist((current) => current.filter((member) => member.id !== id));
    if (editingMember?.id === id) closeMemberModal();
  };

  // History Handlers
  const openSaveHistoryModal = () => {
    setSaveHistoryError("");
    setConfirmedImmutable(false);
    // Find next suggested season
    const currentYears = ["2024/2025", "2025/2026", "2026/2027", "2027/2028"];
    const existingYears = new Set(teamHistory.map((h) => h.year));
    const nextSuggested = currentYears.find((y) => !existingYears.has(y)) || "2025/2026";
    setHistoryYearInput(nextSuggested);
    setIsCustomYear(!currentYears.includes(nextSuggested));
    setSaveHistoryModalOpen(true);
  };

  const handleSaveToHistory = async (e: FormEvent) => {
    e.preventDefault();
    setSaveHistoryError("");

    const trimmedYear = historyYearInput.trim();
    const yearRegex = /^\d{4}[\/\-]\d{4}$/;
    if (!yearRegex.test(trimmedYear)) {
      setSaveHistoryError("Please enter a valid academic year in YYYY/YYYY format (e.g. 2024/2025).");
      return;
    }

    const exists = teamHistory.some(
      (h) => h.year.toLowerCase() === trimmedYear.toLowerCase()
    );
    if (exists) {
      setSaveHistoryError(
        `A historical snapshot for season ${trimmedYear} already exists. Historical entries are immutable and cannot be overwritten.`
      );
      return;
    }

    if (!confirmedImmutable) {
      setSaveHistoryError("Please check the confirmation box to verify this snapshot before saving.");
      return;
    }

    if (members.length === 0) {
      setSaveHistoryError("The team roster is empty. Add members before saving a snapshot.");
      return;
    }

    setIsSavingHistory(true);
    try {
      const res = await fetch("/api/team-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sport,
          year: trimmedYear,
          members,
          savedBy: "Sports Administrator",
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        setSaveHistoryError(data.message || "Failed to save historical snapshot.");
        return;
      }

      setHistoryFeedback({
        type: "success",
        message: `Successfully saved team snapshot for season ${trimmedYear}! The record is now permanently archived.`,
      });
      await fetchHistory();
      setSaveHistoryModalOpen(false);
      setConfirmedImmutable(false);
      window.setTimeout(() => setHistoryFeedback(null), 5000);
    } catch {
      setSaveHistoryError("Network error while saving historical snapshot. Please try again.");
    } finally {
      setIsSavingHistory(false);
    }
  };

  // PDF Export Handlers
  const selectAllColumns = () => {
    setSelectedColumns({
      name: true,
      studentId: true,
      position: true,
      faculty: true,
      batch: true,
      contactNumber: true,
    });
  };

  const deselectAllColumns = () => {
    setSelectedColumns({
      name: false,
      studentId: false,
      position: false,
      faculty: false,
      batch: false,
      contactNumber: false,
    });
  };

  const handleGeneratePDF = () => {
    const chosenColumns = AVAILABLE_COLUMNS.filter((col) => selectedColumns[col.key]);
    if (chosenColumns.length === 0) {
      alert("Please select at least one column to export.");
      return;
    }

    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${sport} Team Roster - Sabaragamuwa University of Sri Lanka</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 28px; color: #1e293b; }
            .header-bar { border-bottom: 2px solid #7a1e2b; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; }
            .brand-name { font-size: 20px; font-weight: 800; color: #7a1e2b; text-transform: uppercase; }
            .brand-sub { font-size: 11px; color: #64748b; font-weight: 600; }
            .meta-strip { display: flex; gap: 24px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 18px; margin-bottom: 22px; font-size: 12px; }
            .meta-item strong { color: #7a1e2b; }
            table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
            thead th { background-color: #f1f5f9; color: #334155; text-align: left; padding: 9px 12px; font-weight: 800; text-transform: uppercase; font-size: 10px; border-top: 1px solid #cbd5e1; border-bottom: 2px solid #94a3b8; }
            tbody td { padding: 10px 12px; border-bottom: 1px solid #e2e8f0; vertical-align: middle; }
            tbody tr:nth-child(even) td { background-color: #fafbfc; }
            .student-id { font-family: monospace; font-weight: 700; color: #7a1e2b; }
            .footer-bar { margin-top: 36px; border-top: 1px solid #e2e8f0; padding-top: 12px; display: flex; justify-content: space-between; font-size: 10px; color: #94a3b8; }
          </style>
        </head>
        <body>
          <div class="header-bar">
            <div>
              <div class="brand-name">University Sports</div>
              <div class="brand-sub">Sabaragamuwa University of Sri Lanka</div>
            </div>
            <div>
              <div style="font-weight: 700; font-size: 14px;">${sport} Official Team Roster</div>
              <div style="font-size: 11px; color: #64748b;">Generated on: ${new Date().toLocaleDateString("en-GB")}</div>
            </div>
          </div>

          <div class="meta-strip">
            <div class="meta-item">Sport: <strong>${sport}</strong></div>
            <div class="meta-item">Squad Count: <strong>${members.length} Members</strong></div>
            <div class="meta-item">Roster Capacity: <strong>${maxTeamSize} Maximum</strong></div>
          </div>

          <table>
            <thead>
              <tr>
                <th style="width: 38px; text-align: center;">#</th>
                ${chosenColumns.map((col) => `<th>${col.label}</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${members
                .map(
                  (m, idx) => `
                <tr>
                  <td style="text-align: center; color: #64748b; font-weight: 600;">${idx + 1}</td>
                  ${chosenColumns
                    .map((col) => {
                      const val = m[col.key] || "-";
                      if (col.key === "studentId") {
                        return `<td class="student-id">${val}</td>`;
                      }
                      if (col.key === "name") {
                        return `<td><strong>${val}</strong></td>`;
                      }
                      return `<td>${val}</td>`;
                    })
                    .join("")}
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>

          <div class="footer-bar">
            <span>Official University Sport Record · Sports Administration Department</span>
            <span>Document verification: CONFIDENTIAL & AUTHORIZED</span>
          </div>
        </body>
      </html>
    `;

    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 300);
    }
    setExportModalOpen(false);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
            {sport} administration
          </span>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Team Roster</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Manage the current squad, save yearly snapshots, and browse historical teams.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-end">
          <Button
            variant="ghost"
            onClick={() => setExportModalOpen(true)}
            size="sm"
            className="gap-2"
          >
            <Icon name="download" size={16} />
            <span>Download Members List</span>
          </Button>

          <Button
            variant="ghost"
            onClick={() => {
              setSelectedHistoricalTeam(null);
              setHistoryModalOpen(true);
            }}
            size="sm"
            className="gap-2 border border-slate-200 dark:border-slate-700/80 hover:border-primary-400 dark:hover:border-primary-600"
          >
            <Icon name="calendar" size={16} />
            <span>View Team History</span>
            {teamHistory.length > 0 && (
              <span className="ml-1 inline-flex items-center rounded-full bg-primary-100 px-2 py-0.5 text-[10px] font-bold text-primary-800 dark:bg-primary-950/70 dark:text-primary-300">
                {teamHistory.length}
              </span>
            )}
          </Button>

          <Button
            variant="ghost"
            onClick={openSaveHistoryModal}
            size="sm"
            className="gap-2 border border-primary-200 bg-primary-50/70 font-semibold text-primary-900 hover:bg-primary-100/80 dark:border-primary-900/60 dark:bg-primary-950/40 dark:text-primary-300 dark:hover:bg-primary-900/60"
          >
            <Icon name="trophy" size={16} />
            <span>Save Team to History</span>
          </Button>

          <Button
            variant="primary"
            onClick={openAdd}
            size="sm"
            disabled={isTeamFull}
            className="gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            title={isTeamFull ? `Team capacity reached (${maxTeamSize}/${maxTeamSize})` : undefined}
          >
            <Icon name="plus" size={17} />
            <span>{isTeamFull ? "Team Full" : "Add Member"}</span>
          </Button>
        </div>
      </div>

      {/* Global feedback banner */}
      {historyFeedback && (
        <div
          className={`flex items-center justify-between rounded-xl p-4 text-xs font-semibold shadow-xs transition-all ${
            historyFeedback.type === "success"
              ? "border border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
              : "border border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Icon name={historyFeedback.type === "success" ? "check" : "x"} size={18} />
            <span>{historyFeedback.message}</span>
          </div>
          <button
            onClick={() => setHistoryFeedback(null)}
            className="rounded p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            type="button"
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      )}

      {/* Team Size Limit Configuration Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-850">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
              <Icon name="shield" size={20} />
            </span>
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Assign Team Capacity
                </h3>
                {isTeamFull ? (
                  <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                    Max Capacity Reached
                  </span>
                ) : (
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {maxTeamSize - members.length} spots open
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Set current squad size limit. You can only add members up to this assigned count.
              </p>
            </div>
          </div>

          <form onSubmit={handleUpdateLimit} className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="teamCapacityInput" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Max Members:
              </label>
              <input
                id="teamCapacityInput"
                type="number"
                min={members.length}
                max={100}
                value={limitInput}
                onChange={(e) => setLimitInput(e.target.value)}
                className="h-9 w-20 rounded-lg border border-slate-200 bg-white px-2.5 text-center text-xs font-bold text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <Button variant="ghost" size="sm" type="submit" className="h-9 text-xs">
              Save Limit
            </Button>
            <div className="border-l border-slate-200 pl-3.5 dark:border-slate-700">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Roster Status
              </span>
              <strong className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                {members.length} / {maxTeamSize}
              </strong>
            </div>
          </form>
        </div>

        {limitFeedback && (
          <div
            className={`mt-3 rounded-lg px-3 py-2 text-xs font-semibold ${
              limitFeedback.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900"
                : "bg-red-50 text-red-800 border border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-900"
            }`}
          >
            {limitFeedback.message}
          </div>
        )}
      </section>

      {/* Team Details Table */}
      {members.length ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-850">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-6 py-3 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
            <span>
              <strong className="text-slate-900 dark:text-slate-100">{members.length}</strong> of{" "}
              <strong className="text-slate-900 dark:text-slate-100">{maxTeamSize}</strong> active members
            </span>
            <span
              className={
                isTeamFull
                  ? "font-bold text-amber-700 dark:text-amber-400"
                  : "text-emerald-700 dark:text-emerald-400"
              }
            >
              {isTeamFull
                ? "Team limit reached (Squad Full)"
                : `${maxTeamSize - members.length} spots remaining`}
            </span>
          </div>

          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/30 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/20">
                <tr>
                  <th className="px-6 py-3.5">Name</th>
                  <th className="px-6 py-3.5">Student ID</th>
                  <th className="px-6 py-3.5">Role / Position</th>
                  <th className="px-6 py-3.5">Faculty</th>
                  <th className="px-6 py-3.5">Batch</th>
                  <th className="px-6 py-3.5">Contact</th>
                  <th className="px-6 py-3.5 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {members.map((member) => (
                  <tr
                    key={member.id}
                    onClick={() => openEdit(member)}
                    className="hover:bg-slate-50/70 cursor-pointer transition-colors dark:hover:bg-slate-800/40"
                  >
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="grid h-8 w-8 place-items-center rounded-full bg-primary-50 text-[11px] font-bold text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                          {member.name
                            .split(" ")
                            .map((part) => part[0])
                            .slice(0, 2)
                            .join("")}
                        </span>
                        <strong className="font-bold text-slate-900 dark:text-slate-100">
                          {member.name}
                        </strong>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs font-semibold text-primary-800 dark:text-primary-400">
                      {member.studentId}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600 dark:text-slate-300">{member.position}</td>
                    <td className="px-6 py-3.5 text-slate-600 dark:text-slate-300">{member.faculty}</td>
                    <td className="px-6 py-3.5">
                      <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {member.batch}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                      {member.contactNumber}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          aria-label={`Edit ${member.name}`}
                          className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
                          onClick={() => openEdit(member)}
                          type="button"
                        >
                          <Icon name="pencil" size={15} />
                        </button>
                        <button
                          aria-label={`Remove ${member.name}`}
                          className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40 dark:hover:text-red-400"
                          onClick={() => removeMember(member.id)}
                          type="button"
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <EmptyState
          icon="people"
          title="No team members yet"
          description="Add players and staff to create the active roster for this sport."
          action={
            <Button variant="primary" onClick={openAdd} size="sm" disabled={isTeamFull}>
              <Icon name="plus" size={16} /> Add Member
            </Button>
          }
        />
      )}

      {/* Save Team to History Modal */}
      <Modal
        isOpen={saveHistoryModalOpen}
        onClose={() => {
          if (!isSavingHistory) setSaveHistoryModalOpen(false);
        }}
        size="md"
        ariaLabelledBy="save-history-title"
      >
        <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              Snapshot & Archive
            </span>
            <h2 id="save-history-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Save Team to History
            </h2>
          </div>
          <button
            aria-label="Close dialog"
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={() => {
              if (!isSavingHistory) setSaveHistoryModalOpen(false);
            }}
            type="button"
          >
            <Icon name="x" size={18} />
          </button>
        </header>

        <form onSubmit={handleSaveToHistory} className="flex flex-col gap-5 py-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Sport:</span>
              <strong className="font-bold text-slate-900 dark:text-slate-100">{sport}</strong>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Active Squad:</span>
              <strong className="font-bold text-primary-700 dark:text-primary-400">
                {members.length} Members
              </strong>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
              Select or Enter Academic Year / Season
            </label>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Choose the season this team represents. Each season can only have one immutable snapshot.
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {["2023/2024", "2024/2025", "2025/2026", "2026/2027"].map((yr) => {
                const isSelected = !isCustomYear && historyYearInput === yr;
                const isAlreadySaved = teamHistory.some((h) => h.year === yr);
                return (
                  <button
                    key={yr}
                    type="button"
                    disabled={isAlreadySaved}
                    onClick={() => {
                      setIsCustomYear(false);
                      setHistoryYearInput(yr);
                      setSaveHistoryError("");
                    }}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      isAlreadySaved
                        ? "border border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed dark:border-slate-800 dark:bg-slate-850 dark:text-slate-600"
                        : isSelected
                        ? "border-2 border-primary-700 bg-primary-50 text-primary-900 dark:border-primary-500 dark:bg-primary-950 dark:text-primary-200"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    }`}
                  >
                    <span>{yr}</span>
                    {isAlreadySaved && (
                      <span className="text-[10px] text-slate-400">(Saved)</span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setIsCustomYear(true);
                  setSaveHistoryError("");
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  isCustomYear
                    ? "border-2 border-primary-700 bg-primary-50 text-primary-900 dark:border-primary-500 dark:bg-primary-950 dark:text-primary-200"
                    : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                }`}
              >
                Custom Year
              </button>
            </div>

            {isCustomYear && (
              <div className="mt-3">
                <FloatingField
                  id="customHistoryYear"
                  label="Academic Year (YYYY/YYYY)"
                  placeholder="e.g. 2027/2028"
                  type="text"
                  value={historyYearInput}
                  onChange={(e) => {
                    setHistoryYearInput(e.target.value);
                    setSaveHistoryError("");
                  }}
                />
              </div>
            )}
          </div>

          {/* Members snapshot preview */}
          <div>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Snapshot Preview ({members.length} players)
            </span>
            <div className="mt-2 max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/30">
              <ul className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
                {members.map((m, idx) => (
                  <li key={m.id} className="flex items-center justify-between py-1.5 px-2">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {idx + 1}. {m.name}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {m.position}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Confirmation Notice */}
          <div className="rounded-xl border border-amber-200/90 bg-amber-50/70 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <div className="flex items-start gap-2.5">
              <Icon name="shield" size={17} className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-400" />
              <div>
                <strong className="block font-bold">Immutable Record Notice</strong>
                <p className="mt-0.5 leading-relaxed text-[11.5px] opacity-90">
                  Once saved to history, this team snapshot is permanently archived and cannot be edited,
                  overwritten, or deleted. Your current roster management will continue unaffected.
                </p>
              </div>
            </div>

            <label className="mt-3 flex items-center gap-2.5 cursor-pointer pt-1 border-t border-amber-200/60 dark:border-amber-900/60 font-semibold text-[11.5px]">
              <input
                type="checkbox"
                checked={confirmedImmutable}
                onChange={(e) => setConfirmedImmutable(e.target.checked)}
                className="h-4 w-4 rounded border-amber-400 text-primary-700 focus:ring-primary-700"
              />
              <span>I confirm that I want to save this snapshot for season {historyYearInput}</span>
            </label>
          </div>

          {saveHistoryError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {saveHistoryError}
            </div>
          )}

          <footer className="mt-2 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end dark:border-slate-800">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSaveHistoryModalOpen(false)}
              type="button"
              disabled={isSavingHistory}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              type="submit"
              disabled={!confirmedImmutable || isSavingHistory || members.length === 0}
              className="w-full gap-2 disabled:opacity-50 sm:w-auto"
            >
              <Icon name="trophy" size={16} />
              <span>{isSavingHistory ? "Saving Snapshot..." : "Save Historical Snapshot"}</span>
            </Button>
          </footer>
        </form>
      </Modal>

      {/* Historical Teams List & Detail Modal */}
      <Modal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        size="lg"
        ariaLabelledBy="history-modal-title"
      >
        <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                {sport} Archives
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                Read-Only
              </span>
            </div>
            <h2 id="history-modal-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {selectedHistoricalTeam
                ? `Season ${selectedHistoricalTeam.year} Roster`
                : `${sport} Team History`}
            </h2>
          </div>
          <button
            aria-label="Close dialog"
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={() => setHistoryModalOpen(false)}
            type="button"
          >
            <Icon name="x" size={18} />
          </button>
        </header>

        <div className="py-4">
          {selectedHistoricalTeam ? (
            /* Historical Team Detail View */
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary-200/70 bg-primary-50/50 p-4 dark:border-primary-900/50 dark:bg-primary-950/30">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-primary-900 dark:text-primary-200">
                      Season {selectedHistoricalTeam.year} Snapshot
                    </span>
                    <span className="rounded-md border border-primary-300 bg-white px-2 py-0.5 text-[10px] font-bold text-primary-800 dark:border-primary-800 dark:bg-slate-900 dark:text-primary-300">
                      Immutable
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Archived on{" "}
                    {new Date(selectedHistoricalTeam.createdAt).toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    })}{" "}
                    · {selectedHistoricalTeam.memberCount} Team Members
                  </p>
                </div>

                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedHistoricalTeam(null)}
                  className="gap-1.5 text-xs"
                >
                  <Icon name="arrow" size={14} className="rotate-180" />
                  <span>Back to Seasons</span>
                </Button>
              </div>

              {/* Members Table */}
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-850">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-slate-50/50 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                      <tr>
                        <th className="px-4 py-3">#</th>
                        <th className="px-4 py-3">Player Name</th>
                        <th className="px-4 py-3">Student ID</th>
                        <th className="px-4 py-3">Role / Position</th>
                        <th className="px-4 py-3">Faculty / Batch</th>
                        <th className="px-4 py-3">Contact</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                      {selectedHistoricalTeam.members.map((member, index) => (
                        <tr key={member.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                          <td className="px-4 py-3 text-slate-400 font-mono text-[11px]">
                            {index + 1}
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-900 dark:text-slate-100">
                            {member.name}
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold text-primary-800 dark:text-primary-400">
                            {member.studentId || "-"}
                          </td>
                          <td className="px-4 py-3">{member.position}</td>
                          <td className="px-4 py-3 text-slate-500 text-[11px] dark:text-slate-400">
                            {member.faculty || "-"} {member.batch ? `(${member.batch})` : ""}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                            {member.contactNumber || "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-3 text-[11px] text-slate-500 dark:bg-slate-800/40 dark:text-slate-400">
                🔒 Protected record: This snapshot cannot be modified. Any changes to the current team will
                never affect previously archived seasons.
              </div>
            </div>
          ) : (
            /* Historical Teams List View */
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Showing <strong>{teamHistory.length}</strong> archived season
                  {teamHistory.length === 1 ? "" : "s"} for {sport}
                </span>
                <span className="text-[11px] text-slate-400">Sorted newest first</span>
              </div>

              {loadingHistory ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Loading historical teams...
                </div>
              ) : teamHistory.length > 0 ? (
                <div className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-850">
                  {teamHistory.map((record) => (
                    <div
                      key={record.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70 transition-colors dark:hover:bg-slate-800/40"
                    >
                      <div className="flex items-start gap-3.5">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-800 font-bold dark:bg-primary-950 dark:text-primary-300">
                          <Icon name="trophy" size={18} />
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <strong className="text-sm font-bold text-slate-900 dark:text-slate-100">
                              Season {record.year}
                            </strong>
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900">
                              {record.memberCount} Members
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Archived on{" "}
                            {new Date(record.createdAt).toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}{" "}
                            by {record.savedBy || "Sports Administrator"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedHistoricalTeam(record)}
                          className="gap-1.5 text-xs font-semibold"
                        >
                          <Icon name="eye" size={14} />
                          <span>View Roster</span>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon="calendar"
                  title="No historical teams yet"
                  description={`No team snapshots have been saved for ${sport}. Save the current team to archive the roster for this season.`}
                  action={
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setHistoryModalOpen(false);
                        openSaveHistoryModal();
                      }}
                      className="gap-2"
                    >
                      <Icon name="trophy" size={16} />
                      <span>Save Current Team to History</span>
                    </Button>
                  }
                />
              )}
            </div>
          )}

          <footer className="mt-6 flex border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (selectedHistoricalTeam) {
                  setSelectedHistoricalTeam(null);
                } else {
                  setHistoryModalOpen(false);
                }
              }}
              type="button"
              className="w-full sm:ml-auto sm:w-auto"
            >
              {selectedHistoricalTeam ? "Back to Seasons" : "Close"}
            </Button>
          </footer>
        </div>
      </Modal>

      {/* Column Selection & PDF Export Modal */}
      <Modal
        isOpen={exportModalOpen}
        onClose={() => setExportModalOpen(false)}
        size="md"
        ariaLabelledBy="export-pdf-title"
      >
        <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              Export Roster Report
            </span>
            <h2 id="export-pdf-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Download Team Roster PDF
            </h2>
          </div>
          <button
            aria-label="Close export dialog"
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={() => setExportModalOpen(false)}
            type="button"
          >
            <Icon name="x" size={18} />
          </button>
        </header>

        <div className="py-4">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Select columns to include in PDF:
            </span>
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={selectAllColumns}
                className="text-primary-700 hover:underline font-medium dark:text-primary-400 cursor-pointer"
              >
                Select All
              </button>
              <span className="text-slate-300 dark:text-slate-600">·</span>
              <button
                type="button"
                onClick={deselectAllColumns}
                className="text-slate-500 hover:underline font-medium dark:text-slate-400 cursor-pointer"
              >
                Deselect All
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {AVAILABLE_COLUMNS.map((col) => {
              const isChecked = selectedColumns[col.key];
              return (
                <label
                  key={col.key}
                  className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer transition-all ${
                    isChecked
                      ? "border-primary-600 bg-primary-50/40 dark:border-primary-500 dark:bg-primary-950/30"
                      : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-850"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(e) =>
                      setSelectedColumns((prev) => ({
                        ...prev,
                        [col.key]: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-primary-700 focus:ring-primary-700"
                  />
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {col.label}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Sample: {members[0] ? members[0][col.key] || "-" : "..."}
                    </span>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/40 dark:text-slate-300">
            <span>
              <strong>{members.length}</strong> team members will be exported with{" "}
              <strong>{Object.values(selectedColumns).filter(Boolean).length}</strong> columns.
            </span>
          </div>

          <footer className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end dark:border-slate-800">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setExportModalOpen(false)}
              type="button"
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleGeneratePDF}
              type="button"
              className="w-full gap-2 sm:w-auto"
              disabled={Object.values(selectedColumns).filter(Boolean).length === 0}
            >
              <Icon name="download" size={16} />
              <span>Generate & Download PDF</span>
            </Button>
          </footer>
        </div>
      </Modal>

      {/* Roster Member Modal */}
      <Modal
        isOpen={Boolean(memberModal)}
        onClose={closeMemberModal}
        size="md"
        ariaLabelledBy="member-editor-title"
      >
        <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              {editingMember ? "Roster member" : "New team member"}
            </span>
            <h2 id="member-editor-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {editingMember ? "Edit Member" : "Add Member"}
            </h2>
          </div>
          <button
            aria-label="Close member editor"
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={closeMemberModal}
            type="button"
          >
            <Icon name="x" size={18} />
          </button>
        </header>

        <form onSubmit={saveMember} className="py-4">
          <div className="flex flex-col gap-5">
            {!editingMember && (
              <div className="flex items-start gap-2.5 rounded-xl border border-primary-200/80 bg-primary-50/50 p-3 text-xs text-primary-900 dark:border-primary-900 dark:bg-primary-950/40 dark:text-primary-300">
                <Icon name="shield" size={17} className="mt-0.5 shrink-0" />
                <p className="min-w-0 flex-1 break-words">
                  Adding a student here places them on the team roster ({members.length} of {maxTeamSize} filled).
                </p>
              </div>
            )}

            <FloatingField
              id="rosterMemberName"
              label="Full Name"
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
              type="text"
              value={draft.name}
            />

            <FloatingField
              id="rosterStudentId"
              label="Student ID"
              onChange={(event) =>
                setDraft((current) => ({ ...current, studentId: event.target.value.toUpperCase() }))
              }
              placeholder="e.g. 22CIS0270"
              type="text"
              value={draft.studentId}
            />

            <FloatingField
              id="rosterPosition"
              label="Role / Position"
              onChange={(event) => setDraft((current) => ({ ...current, position: event.target.value }))}
              placeholder="e.g. Midfielder"
              type="text"
              value={draft.position}
            />


            <div className="relative">
              <label
                htmlFor="rosterFaculty"
                className="absolute -top-2 left-2.5 z-10 bg-white px-1 text-[10px] font-semibold text-slate-500 dark:bg-slate-900 dark:text-slate-400"
              >
                Faculty
              </label>
              <select
                id="rosterFaculty"
                className="h-12 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    faculty: event.target.value,
                  }))
                }
                value={draft.faculty}
              >
                {FACULTIES.map((faculty) => (
                  <option key={faculty} value={faculty}>
                    {faculty}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative">
              <label
                htmlFor="rosterBatch"
                className="absolute -top-2 left-2.5 z-10 bg-white px-1 text-[10px] font-semibold text-slate-500 dark:bg-slate-900 dark:text-slate-400"
              >
                Batch
              </label>
              <select
                id="rosterBatch"
                className="h-12 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    batch: event.target.value,
                  }))
                }
                value={draft.batch}
              >
                {BATCHES.map((batch) => (
                  <option key={batch} value={batch}>
                    {batch}
                  </option>
                ))}
              </select>
            </div>

            <FloatingField
              id="rosterContactNumber"
              label="Contact Number"
              onChange={(event) => setDraft((current) => ({ ...current, contactNumber: event.target.value }))}
              placeholder="e.g. 0771234567"
              type="tel"
              value={draft.contactNumber}
            />

            {formError && (
              <span className="text-xs font-semibold text-red-600 dark:text-red-400">{formError}</span>
            )}
          </div>

          <footer className="mt-8 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
            {editingMember ? (
              <Button
                variant="danger"
                size="sm"
                onClick={() => removeMember(editingMember.id)}
                type="button"
                className="w-full sm:w-auto"
              >
                <Icon name="trash" size={15} /> Remove
              </Button>
            ) : (
              <div className="hidden sm:block" />
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button
                variant="ghost"
                size="sm"
                onClick={closeMemberModal}
                type="button"
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" className="w-full sm:w-auto">
                {editingMember ? "Save Changes" : "Add Member"}
              </Button>
            </div>
          </footer>
        </form>
      </Modal>
    </div>
  );
}

export { TeamRosterManagement };
