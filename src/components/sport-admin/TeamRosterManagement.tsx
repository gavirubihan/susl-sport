"use client";

import { useState, useEffect, useCallback, useRef, type FormEvent } from "react";
import FloatingField from "../ui/FloatingField";
import Dropdown from "../ui/Dropdown";
import Button from "../ui/Button";
import IconButton from "../ui/IconButton";
import Modal from "../ui/Modal";
import StatusPill from "../ui/StatusPill";
import EmptyState from "../ui/EmptyState";
import {
  CompactListSkeleton,
  ResponsiveTableSkeleton,
  Skeleton,
} from "../ui/Skeleton";
import Icon from "../icons/Icon";
import { useAdminReady } from "../layout/AdminAuthContext";
import { getManagedSport } from "@/lib/services/sportsAdmin";
import {
  addMember,
  listRoster,
  removeMember,
  updateMember,
} from "@/lib/services/roster";
import {
  listActiveRegisteredStudentsForSport,
  syncRegistrationGender,
} from "@/lib/services/registrations";
import { listHistory, saveSeasonSnapshot } from "@/lib/services/history";
import { formatIsoDate, getInitials } from "@/lib/utils/sportIcon";
import type { RegistrationRecord } from "@/lib/contracts/registrations";
import { GENDERS, SUSL_FACULTIES, type Gender } from "@/lib/contracts/auth";
import {
  SEASON_YEAR_REGEX,
  TEAM_MEMBER_STATUSES,
  TEAM_ROLES,
  type RosterMemberRecord,
  type SeasonHistoryRecord,
  type TeamMemberStatus,
  type TeamRole,
} from "@/lib/contracts/roster";

export type TeamRosterManagementProps = {
  sport: string;
};

const BATCHES = ["1st Year", "2nd Year", "3rd Year", "4th Year"];

type ColumnKey =
  | "fullName"
  | "linkedIndexNo"
  | "position"
  | "role"
  | "jerseyNumber"
  | "faculty"
  | "batch"
  | "contactNumber";

const AVAILABLE_COLUMNS: Array<{ key: ColumnKey; label: string }> = [
  { key: "fullName", label: "Full Name" },
  { key: "linkedIndexNo", label: "Student ID" },
  { key: "position", label: "Position" },
  { key: "role", label: "Team Role" },
  { key: "jerseyNumber", label: "Jersey #" },
  { key: "faculty", label: "Faculty" },
  { key: "batch", label: "Batch" },
  { key: "contactNumber", label: "Contact Number" },
];

type MemberDraft = {
  fullName: string;
  position: string;
  role: TeamRole;
  status: TeamMemberStatus;
  gender: Gender | "";
  jerseyNumber: string;
  linkedIndexNo: string;
  faculty: string;
  batch: string;
  contactNumber: string;
  publicContactEmail: string;
  appearances: string;
  preferredFoot: string;
  bio: string;
};

const EMPTY_DRAFT: MemberDraft = {
  fullName: "",
  position: "",
  role: "Member",
  status: "active",
  gender: "",
  jerseyNumber: "",
  linkedIndexNo: "",
  faculty: "",
  batch: "",
  contactNumber: "",
  publicContactEmail: "",
  appearances: "",
  preferredFoot: "",
  bio: "",
};

type GenderFilter = "all" | "boys" | "girls";

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export default function TeamRosterManagement({ sport }: TeamRosterManagementProps) {
  const adminReady = useAdminReady();
  const sportId = sport.trim().toLowerCase().replace(/\s+/g, "-");
  const [sportName, setSportName] = useState(sportId);
  const [members, setMembers] = useState<RosterMemberRecord[]>([]);
  const [genderFilter, setGenderFilter] = useState<GenderFilter>("all");
  const [teamHistory, setTeamHistory] = useState<SeasonHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [notice, setNotice] = useState("");

  // Add / Edit Member Modal
  const [memberModal, setMemberModal] = useState<"add" | "edit" | null>(null);
  const [editingMember, setEditingMember] = useState<RosterMemberRecord | null>(null);
  const [draft, setDraft] = useState<MemberDraft>(EMPTY_DRAFT);
  const [formError, setFormError] = useState("");
  const [savingMember, setSavingMember] = useState(false);

  // Registered student lookup (Add Member flow)
  const [registeredStudents, setRegisteredStudents] = useState<RegistrationRecord[]>([]);
  const [loadingRegistered, setLoadingRegistered] = useState(false);
  const [registeredError, setRegisteredError] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<RegistrationRecord | null>(null);
  const [resolvingStudentDetails, setResolvingStudentDetails] = useState(false);
  const [genderNeedsManualSelect, setGenderNeedsManualSelect] = useState(false);
  const [facultyNeedsManualSelect, setFacultyNeedsManualSelect] = useState(false);
  const [studentOtherEmail, setStudentOtherEmail] = useState<string | null>(null);
  const genderRequestSeqRef = useRef(0);

  // Remove confirmation modal
  const [removeTarget, setRemoveTarget] = useState<RosterMemberRecord | null>(null);
  const [removing, setRemoving] = useState(false);

  // Export PDF modal
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportError, setExportError] = useState("");
  const [selectedColumns, setSelectedColumns] = useState<Record<ColumnKey, boolean>>({
    fullName: true,
    linkedIndexNo: true,
    position: true,
    role: true,
    jerseyNumber: false,
    faculty: true,
    batch: true,
    contactNumber: true,
  });

  // History modals
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [selectedHistoricalTeam, setSelectedHistoricalTeam] =
    useState<SeasonHistoryRecord | null>(null);
  const [saveHistoryModalOpen, setSaveHistoryModalOpen] = useState(false);
  const [historyYearInput, setHistoryYearInput] = useState("2024/2025");
  const [isCustomYear, setIsCustomYear] = useState(false);
  const [confirmedImmutable, setConfirmedImmutable] = useState(false);
  const [saveHistoryError, setSaveHistoryError] = useState("");
  const [savingHistory, setSavingHistory] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadingHistory(true);
    setErrorMsg("");
    try {
      const [sportDoc, rosterList, historyList] = await Promise.all([
        getManagedSport(sportId).catch(() => null),
        listRoster(sportId),
        listHistory(sportId).catch(() => [] as SeasonHistoryRecord[]),
      ]);
      if (sportDoc) setSportName(sportDoc.name);
      setMembers(rosterList);
      setTeamHistory(historyList);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load team roster.");
    } finally {
      setLoading(false);
      setLoadingHistory(false);
    }
  }, [sportId]);

  useEffect(() => {
    if (!adminReady) return;
    void loadAll();
  }, [adminReady, loadAll]);

  const activeMembers = members.filter((m) => m.status === "active");
  const inactiveCount = members.length - activeMembers.length;
  const leadersCount = activeMembers.filter(
    (m) => m.role === "Captain" || m.role === "Vice Captain"
  ).length;

  const boysCount = members.filter((m) => m.gender === "Male").length;
  const girlsCount = members.filter((m) => m.gender === "Female").length;

  const filteredMembers = members.filter((m) => {
    if (genderFilter === "boys") return m.gender === "Male";
    if (genderFilter === "girls") return m.gender === "Female";
    return true;
  });

  const rosterIndexSet = new Set(
    members
      .map((m) => m.linkedIndexNo?.trim().toUpperCase())
      .filter((v): v is string => Boolean(v))
  );

  const filteredRegisteredStudents = registeredStudents.filter((student) => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      student.fullName.toLowerCase().includes(q) ||
      student.indexNo.toLowerCase().includes(q) ||
      (student.faculty ?? "").toLowerCase().includes(q) ||
      student.universityEmail.toLowerCase().includes(q)
    );
  });

  const openAdd = () => {
    setDraft(EMPTY_DRAFT);
    setEditingMember(null);
    setSelectedStudent(null);
    setStudentSearch("");
    setResolvingStudentDetails(false);
    setGenderNeedsManualSelect(false);
    setFacultyNeedsManualSelect(false);
    setStudentOtherEmail(null);
    genderRequestSeqRef.current += 1;
    setRegisteredError("");
    setFormError("");
    setMemberModal("add");

    setLoadingRegistered(true);
    listActiveRegisteredStudentsForSport(sportId)
      .then((list) => {
        setRegisteredStudents(list);
      })
      .catch((err) => {
        setRegisteredError(
          err instanceof Error ? err.message : "Failed to load registered students."
        );
      })
      .finally(() => {
        setLoadingRegistered(false);
      });
  };

  const handleSelectRegisteredStudent = (reg: RegistrationRecord) => {
    const formattedPhone = reg.phone
      ? reg.phone.length === 9 && !reg.phone.startsWith("0")
        ? `0${reg.phone}`
        : reg.phone
      : "";
    const initialFaculty =
      reg.faculty && (SUSL_FACULTIES as readonly string[]).includes(reg.faculty)
        ? reg.faculty
        : "";
    const requestId = ++genderRequestSeqRef.current;
    setSelectedStudent(reg);
    setFormError("");
    setResolvingStudentDetails(true);
    setGenderNeedsManualSelect(false);
    setFacultyNeedsManualSelect(false);
    setStudentOtherEmail(null);
    setDraft((current) => ({
      ...current,
      fullName: reg.fullName,
      linkedIndexNo: reg.indexNo.toUpperCase(),
      faculty: initialFaculty,
      contactNumber: formattedPhone,
      publicContactEmail: "",
      gender: reg.gender ?? "",
    }));

    void syncRegistrationGender(sportId, reg.indexNo)
      .then(({ gender, faculty, otherEmail }) => {
        if (genderRequestSeqRef.current !== requestId) return;
        setStudentOtherEmail(otherEmail);
        setDraft((current) => ({
          ...current,
          gender: gender ?? "",
          faculty: faculty ?? "",
          publicContactEmail: otherEmail ?? "",
        }));
        setGenderNeedsManualSelect(gender === null);
        setFacultyNeedsManualSelect(faculty === null);
        setSelectedStudent((prev) =>
          prev && prev.regId === reg.regId ? { ...prev, gender, faculty } : prev
        );
        setRegisteredStudents((prev) =>
          prev.map((item) =>
            item.regId === reg.regId ? { ...item, gender, faculty } : item
          )
        );
      })
      .catch((err) => {
        if (genderRequestSeqRef.current !== requestId) return;
        setFormError(
          err instanceof Error
            ? err.message
            : "Could not verify student details from profile."
        );
      })
      .finally(() => {
        if (genderRequestSeqRef.current === requestId) {
          setResolvingStudentDetails(false);
        }
      });
  };

  const openEdit = (member: RosterMemberRecord) => {
    const requestId = ++genderRequestSeqRef.current;
    const hasValidFaculty = Boolean(
      member.faculty && (SUSL_FACULTIES as readonly string[]).includes(member.faculty)
    );
    const initialFaculty = hasValidFaculty ? (member.faculty ?? "") : "";
    const initialEmail =
      member.role === "Captain" && member.publicContactEmail ? member.publicContactEmail : "";

    setEditingMember(member);
    setSelectedStudent(null);
    setStudentSearch("");
    setStudentOtherEmail(member.publicContactEmail ?? null);
    setDraft({
      fullName: member.fullName,
      position: member.position,
      role: member.role,
      status: member.status,
      gender: member.gender ?? "",
      jerseyNumber: member.jerseyNumber ?? "",
      linkedIndexNo: member.linkedIndexNo ?? "",
      faculty: initialFaculty,
      batch: member.batch ?? "",
      contactNumber: member.contactNumber ?? "",
      publicContactEmail: initialEmail,
      appearances: member.appearances !== null ? String(member.appearances) : "",
      preferredFoot: member.preferredFoot ?? "",
      bio: member.bio ?? "",
    });
    setFormError("");
    setMemberModal("edit");

    if (!member.linkedIndexNo) {
      setResolvingStudentDetails(false);
      setGenderNeedsManualSelect(member.gender === null);
      setFacultyNeedsManualSelect(!hasValidFaculty);
      return;
    }

    setResolvingStudentDetails(true);
    setGenderNeedsManualSelect(false);
    setFacultyNeedsManualSelect(false);
    void syncRegistrationGender(sportId, member.linkedIndexNo)
      .then(({ gender, faculty, otherEmail }) => {
        if (genderRequestSeqRef.current !== requestId) return;
        setStudentOtherEmail(otherEmail);
        setDraft((current) => ({
          ...current,
          gender: member.gender ?? gender ?? "",
          faculty: hasValidFaculty ? initialFaculty : (faculty ?? ""),
          publicContactEmail: current.role === "Captain" ? (otherEmail ?? "") : "",
        }));
        if (member.gender === null) {
          setGenderNeedsManualSelect(gender === null);
        }
        if (!hasValidFaculty) {
          setFacultyNeedsManualSelect(faculty === null);
        }
      })
      .catch(() => {
        if (genderRequestSeqRef.current !== requestId) return;
        if (member.gender === null) {
          setGenderNeedsManualSelect(true);
        }
        if (!hasValidFaculty) {
          setFacultyNeedsManualSelect(true);
        }
      })
      .finally(() => {
        if (genderRequestSeqRef.current === requestId) {
          setResolvingStudentDetails(false);
        }
      });
  };

  const closeMemberModal = () => {
    if (savingMember) return;
    genderRequestSeqRef.current += 1;
    setMemberModal(null);
    setEditingMember(null);
    setSelectedStudent(null);
    setStudentSearch("");
    setResolvingStudentDetails(false);
    setGenderNeedsManualSelect(false);
    setFacultyNeedsManualSelect(false);
    setStudentOtherEmail(null);
    setDraft(EMPTY_DRAFT);
    setFormError("");
  };

  const handleSaveMember = async (event: FormEvent) => {
    event.preventDefault();
    setFormError("");

    if (resolvingStudentDetails) {
      return;
    }

    if (!editingMember && !selectedStudent) {
      setFormError("Please search and select a student registered for this sport.");
      return;
    }

    if (draft.fullName.trim().length < 2) {
      setFormError("Full name is required.");
      return;
    }

    if (!draft.gender) {
      setFormError("Gender is required before saving this member.");
      return;
    }

    const parsedAppearances = draft.appearances.trim()
      ? Number.parseInt(draft.appearances.trim(), 10)
      : null;
    if (
      parsedAppearances !== null &&
      (Number.isNaN(parsedAppearances) || parsedAppearances < 0 || parsedAppearances > 500)
    ) {
      setFormError("Appearances must be a number between 0 and 500.");
      return;
    }

    setSavingMember(true);
    try {
      const resolvedPublicEmail =
        draft.role === "Captain"
          ? (studentOtherEmail ?? (draft.publicContactEmail.trim().toLowerCase() || null))
          : null;
      const commonFields = {
        fullName: draft.fullName.trim(),
        position: draft.position.trim() || draft.role,
        role: draft.role,
        status: draft.status,
        jerseyNumber: draft.jerseyNumber.trim() || null,
        faculty: draft.faculty.trim() || null,
        batch: draft.batch.trim() || null,
        contactNumber: draft.contactNumber.trim() || null,
        publicContactEmail: resolvedPublicEmail,
        appearances: parsedAppearances,
        preferredFoot: draft.preferredFoot.trim() || null,
        bio: draft.bio.trim() || null,
      };

      if (editingMember) {
        await updateMember(sportId, editingMember.id, {
          ...commonFields,
          ...(editingMember.gender === null && draft.gender ? { gender: draft.gender } : {}),
        });
      } else {
        await addMember(sportId, {
          ...commonFields,
          gender: draft.gender as Gender,
          linkedIndexNo: selectedStudent!.indexNo.trim().toUpperCase(),
        });
      }
      await loadAll();
      setMemberModal(null);
      setEditingMember(null);
      setSelectedStudent(null);
      setStudentSearch("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save team member.");
    } finally {
      setSavingMember(false);
    }
  };

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    setErrorMsg("");
    try {
      await removeMember(sportId, removeTarget.id);
      setMembers((current) => current.filter((m) => m.id !== removeTarget.id));
      if (editingMember?.id === removeTarget.id) {
        setMemberModal(null);
        setEditingMember(null);
      }
      setRemoveTarget(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to remove team member.");
    } finally {
      setRemoving(false);
    }
  };

  const openSaveHistoryModal = () => {
    setSaveHistoryError("");
    setConfirmedImmutable(false);
    const presetYears = ["2024/2025", "2025/2026", "2026/2027", "2027/2028"];
    const existingYears = new Set(teamHistory.map((h) => h.year));
    const nextSuggested = presetYears.find((y) => !existingYears.has(y)) ?? "2025/2026";
    setHistoryYearInput(nextSuggested);
    setIsCustomYear(!presetYears.includes(nextSuggested));
    setSaveHistoryModalOpen(true);
  };

  const handleSaveToHistory = async (event: FormEvent) => {
    event.preventDefault();
    setSaveHistoryError("");

    const trimmedYear = historyYearInput.trim();
    if (!SEASON_YEAR_REGEX.test(trimmedYear)) {
      setSaveHistoryError("Enter a valid academic year in YYYY/YYYY format (e.g. 2024/2025).");
      return;
    }
    if (!confirmedImmutable) {
      setSaveHistoryError("Please confirm archiving this season roster before saving.");
      return;
    }
    if (activeMembers.length === 0) {
      setSaveHistoryError("Add at least one active team member before archiving this season.");
      return;
    }

    setSavingHistory(true);
    try {
      await saveSeasonSnapshot(sportId, trimmedYear);
      const refreshedHistory = await listHistory(sportId);
      setTeamHistory(refreshedHistory);
      setSaveHistoryModalOpen(false);
      setConfirmedImmutable(false);
      setNotice(`Archived ${trimmedYear} team roster.`);
      window.setTimeout(() => setNotice(""), 5000);
    } catch (err) {
      setSaveHistoryError(err instanceof Error ? err.message : "Failed to archive season roster.");
    } finally {
      setSavingHistory(false);
    }
  };

  const handleGeneratePDF = async () => {
    const chosenColumns = AVAILABLE_COLUMNS.filter((col) => selectedColumns[col.key]);
    if (chosenColumns.length === 0 || exportingPdf) return;

    setExportingPdf(true);
    setExportError("");

    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);

      const orientation = chosenColumns.length >= 6 ? "landscape" : "portrait";
      const doc = new jsPDF({ orientation, unit: "mm", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 14;
      const contentWidth = pageWidth - margin * 2;
      const generatedDate = new Date();

      // Header bar
      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.setTextColor(122, 30, 43); // #7a1e2b SUSL maroon
      doc.text("UNIVERSITY SPORTS", margin, 18);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139); // #64748b
      doc.text("Sabaragamuwa University of Sri Lanka", margin, 23);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(30, 41, 59); // #1e293b
      doc.text(`${sportName} Official Team Roster`, pageWidth - margin, 18, { align: "right" });

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text(
        `Generated on: ${generatedDate.toLocaleDateString("en-GB")}`,
        pageWidth - margin,
        23,
        { align: "right" }
      );

      doc.setDrawColor(122, 30, 43);
      doc.setLineWidth(0.7);
      doc.line(margin, 27, pageWidth - margin, 27);

      // Meta strip
      doc.setFillColor(248, 250, 252); // #f8fafc
      doc.setDrawColor(226, 232, 240); // #e2e8f0
      doc.setLineWidth(0.3);
      doc.roundedRect(margin, 32, contentWidth, 10, 2, 2, "FD");

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105);
      doc.text(`Sport: `, margin + 4, 38.2);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(30, 41, 59);
      doc.text(sportName, margin + 15, 38.2);

      const squadOffset = margin + Math.max(58, contentWidth * 0.32);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(71, 85, 105);
      doc.text(`Active Squad: `, squadOffset, 38.2);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(30, 41, 59);
      doc.text(`${activeMembers.length} Members`, squadOffset + 22, 38.2);

      // Roster table
      const head = [["#", ...chosenColumns.map((col) => col.label.toUpperCase())]];
      const body = activeMembers.map((m, idx) => [
        String(idx + 1),
        ...chosenColumns.map((col) => {
          const raw = m[col.key];
          return raw !== null && raw !== undefined && raw !== "" ? String(raw) : "-";
        }),
      ]);

      autoTable(doc, {
        head,
        body,
        startY: 47,
        margin: { left: margin, right: margin, bottom: 18 },
        theme: "grid",
        styles: {
          font: "helvetica",
          fontSize: 8.5,
          textColor: [30, 41, 59],
          lineColor: [226, 232, 240],
          lineWidth: 0.25,
          cellPadding: { top: 3, right: 3, bottom: 3, left: 3 },
          valign: "middle",
        },
        headStyles: {
          fillColor: [241, 245, 249], // #f1f5f9
          textColor: [51, 65, 85], // #334155
          fontStyle: "bold",
          fontSize: 7.5,
          lineColor: [203, 213, 225],
          lineWidth: 0.3,
        },
        alternateRowStyles: {
          fillColor: [250, 251, 252], // #fafbfc
        },
        columnStyles: {
          0: { halign: "center", cellWidth: 10, textColor: [100, 116, 139] },
        },
      });

      // Footer on every page
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i += 1) {
        doc.setPage(i);
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.3);
        doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184);
        doc.text(
          "Official University Sport Record · Department of Physical Education",
          margin,
          pageHeight - 8.5
        );
        doc.text(
          `Page ${i} of ${totalPages} · CONFIDENTIAL & AUTHORIZED`,
          pageWidth - margin,
          pageHeight - 8.5,
          { align: "right" }
        );
      }

      const isoDate = generatedDate.toISOString().slice(0, 10);
      const safeSlug = sportId.replace(/[^a-z0-9-]+/g, "-") || "sport";
      doc.save(`${safeSlug}-team-roster-${isoDate}.pdf`);
      setExportModalOpen(false);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Failed to generate PDF.");
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Team Roster
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage the current squad, contact numbers, and past season rosters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-end">
          <Button
            variant="ghost"
            onClick={() => setExportModalOpen(true)}
            disabled={activeMembers.length === 0}
            size="sm"
            className="gap-2"
          >
            <Icon name="download" size={16} />
            <span>Export PDF</span>
          </Button>

          <Button
            variant="ghost"
            onClick={() => {
              setSelectedHistoricalTeam(null);
              setHistoryModalOpen(true);
            }}
            size="sm"
            className="gap-2 border border-slate-200 dark:border-slate-700/80"
          >
            <Icon name="calendar" size={16} />
            <span>Team History</span>
            {teamHistory.length > 0 && (
              <span className="ml-1 inline-flex items-center rounded-full bg-primary-100 px-2 py-0.5 text-xs font-bold text-primary-800 dark:bg-primary-950/70 dark:text-primary-300">
                {teamHistory.length}
              </span>
            )}
          </Button>

          <Button
            variant="ghost"
            onClick={openSaveHistoryModal}
            disabled={activeMembers.length === 0}
            size="sm"
            className="gap-2 border border-primary-200 bg-primary-50/70 font-semibold text-primary-900 hover:bg-primary-100/80 dark:border-primary-900/60 dark:bg-primary-950/40 dark:text-primary-300"
          >
            <Icon name="trophy" size={16} />
            <span>Archive Season</span>
          </Button>

          <Button variant="primary" onClick={openAdd} size="sm" className="gap-2">
            <Icon name="plus" size={17} />
            <span>Add Member</span>
          </Button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          <span>{errorMsg}</span>
          <Button variant="ghost" size="sm" onClick={() => void loadAll()}>
            Retry
          </Button>
        </div>
      )}

      {/* Roster Summary Strip */}
      <div className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400">Active Squad</span>
          {loading ? (
            <Skeleton className="mt-1.5 h-7 w-12" />
          ) : (
            <strong className="mt-0.5 block text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {activeMembers.length}
            </strong>
          )}
        </div>
        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400">Inactive Members</span>
          {loading ? (
            <Skeleton className="mt-1.5 h-7 w-12" />
          ) : (
            <strong className="mt-0.5 block text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {inactiveCount}
            </strong>
          )}
        </div>
        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400">Captains / Leaders</span>
          {loading ? (
            <Skeleton className="mt-1.5 h-7 w-12" />
          ) : (
            <strong className="mt-0.5 block text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {leadersCount}
            </strong>
          )}
        </div>
        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400">Archived Seasons</span>
          {loadingHistory ? (
            <Skeleton className="mt-1.5 h-7 w-12" />
          ) : (
            <strong className="mt-0.5 block text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {teamHistory.length}
            </strong>
          )}
        </div>
      </div>

      {/* Gender Filter Bar */}
      {!loading && members.length > 0 && (
        <div
          role="tablist"
          aria-label="Filter roster by team gender"
          className="flex flex-wrap items-center gap-2"
        >
          {(
            [
              { key: "all", label: "All", count: members.length },
              { key: "boys", label: "Boys", count: boysCount },
              { key: "girls", label: "Girls", count: girlsCount },
            ] as const
          ).map((tab) => {
            const active = genderFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setGenderFilter(tab.key)}
                className={`inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-primary-700 bg-primary-700 text-white dark:border-primary-500 dark:bg-primary-600"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Roster Table */}
      {loading ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <ResponsiveTableSkeleton
            rows={5}
            headers={[
              "Player",
              "Role / Position",
              "Student ID",
              "Faculty / Batch",
              "Private Contact",
              "Status",
              { label: "Actions", align: "right" },
            ]}
          />
        </section>
      ) : members.length ? (
        filteredMembers.length ? (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            {/* Mobile card list */}
            <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {filteredMembers.map((member) => (
                <li key={member.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-50 text-xs font-bold text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                        {getInitials(member.fullName)}
                      </span>
                      <div className="min-w-0">
                        <strong className="block truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                          {member.fullName}
                        </strong>
                        <span className="text-xs font-medium text-primary-700 dark:text-primary-400">
                          {member.role} · {member.position}
                        </span>
                      </div>
                    </div>
                    <StatusPill tone={member.status === "active" ? "success" : "neutral"} size="sm">
                      {member.status === "active" ? "Active" : "Inactive"}
                    </StatusPill>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono">
                      {member.linkedIndexNo || (member.jerseyNumber ? `#${member.jerseyNumber}` : "—")}
                    </span>
                    <div className="flex items-center gap-1">
                      <IconButton label={`Edit ${member.fullName}`} onClick={() => openEdit(member)}>
                        <Icon name="pencil" size={16} />
                      </IconButton>
                      <IconButton
                        label={`Remove ${member.fullName}`}
                        onClick={() => setRemoveTarget(member)}
                        variant="danger"
                      >
                        <Icon name="trash" size={16} />
                      </IconButton>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[740px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/40 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/20 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Player</th>
                    <th className="px-5 py-3.5">Role / Position</th>
                    <th className="px-5 py-3.5">Student ID</th>
                    <th className="px-5 py-3.5">Faculty / Batch</th>
                    <th className="px-5 py-3.5">Private Contact</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-300">
                  {filteredMembers.map((member) => (
                    <tr
                      key={member.id}
                      onClick={() => openEdit(member)}
                      className="cursor-pointer transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary-50 text-xs font-bold text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                            {getInitials(member.fullName)}
                          </span>
                          <div>
                            <strong className="block font-bold text-slate-900 dark:text-slate-100">
                              {member.fullName}
                            </strong>
                            {member.jerseyNumber && (
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                Jersey #{member.jerseyNumber}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <strong className="block text-xs font-semibold text-primary-700 dark:text-primary-400">
                          {member.role}
                        </strong>
                        <span className="text-slate-500 dark:text-slate-400">{member.position}</span>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-700 dark:text-slate-300">
                        {member.linkedIndexNo || "—"}
                      </td>
                      <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400">
                        <div>{member.faculty || "—"}</div>
                        {member.batch && <div className="text-xs">{member.batch}</div>}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                        {member.contactNumber || "—"}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusPill tone={member.status === "active" ? "success" : "neutral"} size="sm">
                          {member.status === "active" ? "Active" : "Inactive"}
                        </StatusPill>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div
                          className="flex items-center justify-end gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <IconButton label={`Edit ${member.fullName}`} onClick={() => openEdit(member)}>
                            <Icon name="pencil" size={15} />
                          </IconButton>
                          <IconButton
                            label={`Remove ${member.fullName}`}
                            onClick={() => setRemoveTarget(member)}
                            variant="danger"
                          >
                            <Icon name="trash" size={15} />
                          </IconButton>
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
            title="No members in this team filter"
            description="Switch filters or add a member matching this team."
            action={
              <Button variant="ghost" onClick={() => setGenderFilter("all")} size="sm">
                Show All Members
              </Button>
            }
          />
        )
      ) : (
        <EmptyState
          icon="people"
          title="No team members yet"
          description="Add players and captains to build the active squad roster."
          action={
            <Button variant="primary" onClick={openAdd} size="sm" className="gap-2">
              <Icon name="plus" size={16} /> Add Member
            </Button>
          }
        />
      )}

      {/* Add / Edit Member Modal */}
      <Modal
        isOpen={Boolean(memberModal)}
        onClose={closeMemberModal}
        size="md"
        ariaLabelledBy="member-editor-title"
      >
        <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              {editingMember ? "Roster member" : "New team member"}
            </span>
            <h2 id="member-editor-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {editingMember ? "Edit Member" : "Add Member"}
            </h2>
          </div>
          <button
            aria-label="Close member editor"
            className="grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={closeMemberModal}
            type="button"
          >
            <Icon name="x" size={18} />
          </button>
        </header>

        <form onSubmit={handleSaveMember} className="py-4">
          <div className="flex flex-col gap-4">
            {/* Step 1: Select Registered Student (Add mode only) */}
            {!editingMember && (
              <div className="flex flex-col gap-2.5">
                {!selectedStudent ? (
                  <>
                    <div>
                      <label
                        htmlFor="rosterStudentSearch"
                        className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                      >
                        Find Registered Student{" "}
                        <span className="text-red-600 dark:text-red-400">*</span>
                      </label>
                      <div className="relative mt-1.5 flex items-center">
                        <span className="pointer-events-none absolute left-3.5 text-slate-400">
                          <Icon name="search" size={16} />
                        </span>
                        <input
                          id="rosterStudentSearch"
                          type="search"
                          autoFocus
                          value={studentSearch}
                          onChange={(e) => {
                            setStudentSearch(e.target.value);
                            setFormError("");
                          }}
                          placeholder="Search by name or index (e.g. Kasun or 22CIS0275)"
                          className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-10 text-base text-slate-900 placeholder:text-slate-400 focus:border-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-700/20 md:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        />
                        {studentSearch && (
                          <button
                            type="button"
                            aria-label="Clear search"
                            onClick={() => setStudentSearch("")}
                            className="absolute right-1.5 grid size-8 cursor-pointer place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                          >
                            <Icon name="x" size={14} />
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Only students with an active registration for {sportName} can be added to the
                        roster.
                      </p>
                    </div>

                    {registeredError && (
                      <div
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                      >
                        {registeredError}
                      </div>
                    )}

                    <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/40 p-1.5 dark:border-slate-700 dark:bg-slate-800/40">
                      {loadingRegistered ? (
                        <p className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                          Loading registered students...
                        </p>
                      ) : registeredStudents.length === 0 ? (
                        <p className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                          No students have an active registration for {sportName} yet. Students must
                          register first before being added to the roster.
                        </p>
                      ) : filteredRegisteredStudents.length === 0 ? (
                        <p className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                          No registered students match &ldquo;{studentSearch.trim()}&rdquo;. Only
                          students actively registered for {sportName} can be added.
                        </p>
                      ) : (
                        <ul className="space-y-1">
                          {filteredRegisteredStudents.map((student) => {
                            const alreadyOnRoster = rosterIndexSet.has(
                              student.indexNo.trim().toUpperCase()
                            );
                            return (
                              <li key={student.regId}>
                                <button
                                  type="button"
                                  disabled={alreadyOnRoster}
                                  onClick={() => handleSelectRegisteredStudent(student)}
                                  className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white hover:shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 disabled:cursor-not-allowed disabled:opacity-60 dark:hover:bg-slate-800"
                                >
                                  <div className="flex min-w-0 items-center gap-2.5">
                                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-100 text-xs font-bold text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                                      {getInitials(student.fullName || student.indexNo)}
                                    </span>
                                    <div className="min-w-0">
                                      <strong className="block truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                                        {student.fullName}{" "}
                                        <span className="font-mono font-normal text-slate-500 dark:text-slate-400">
                                          ({student.indexNo})
                                        </span>
                                      </strong>
                                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                                        {student.faculty ? `${student.faculty} · ` : ""}
                                        {student.universityEmail}
                                      </span>
                                    </div>
                                  </div>
                                  {alreadyOnRoster ? (
                                    <span className="shrink-0 rounded-full bg-slate-200/80 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                                      On roster
                                    </span>
                                  ) : (
                                    <span className="shrink-0 text-xs font-semibold text-primary-700 dark:text-primary-400">
                                      Select
                                    </span>
                                  )}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/30">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-600 text-xs font-bold text-white dark:bg-emerald-500">
                          {getInitials(selectedStudent.fullName || selectedStudent.indexNo)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <strong className="truncate text-xs font-bold text-slate-900 dark:text-white">
                              {selectedStudent.fullName}
                            </strong>
                            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300">
                              Active registration
                            </span>
                          </div>
                          <span className="block truncate text-xs text-slate-600 dark:text-slate-300">
                            <span className="font-mono">{selectedStudent.indexNo}</span>
                            {selectedStudent.faculty ? ` · ${selectedStudent.faculty}` : ""}
                          </span>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          genderRequestSeqRef.current += 1;
                          setSelectedStudent(null);
                          setResolvingStudentDetails(false);
                          setGenderNeedsManualSelect(false);
                          setFacultyNeedsManualSelect(false);
                          setStudentOtherEmail(null);
                          setDraft(EMPTY_DRAFT);
                          setFormError("");
                        }}
                      >
                        Change
                      </Button>
                    </div>
                    <p className="mt-2 text-xs text-emerald-900/80 dark:text-emerald-200/80">
                      Student details (name, gender, index number, faculty, contact number, and
                      email) are auto-filled from registration and locked.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Student Details & Squad Details */}
            {(editingMember || selectedStudent) && (
              <div className="flex flex-col gap-5">
                {/* Student Details (auto-filled from registration) */}
                <div className="flex flex-col gap-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/30">
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <FloatingField
                      disabled={!editingMember}
                      id="rosterMemberName"
                      label="Full Name"
                      onChange={(e) => setDraft((c) => ({ ...c, fullName: e.target.value }))}
                      required
                      type="text"
                      value={draft.fullName}
                    />
                    <FloatingField
                      disabled
                      id="rosterIndexNo"
                      label="Linked Index No."
                      onChange={() => {}}
                      type="text"
                      value={draft.linkedIndexNo}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    {resolvingStudentDetails && (!editingMember || editingMember.gender === null) ? (
                      <FloatingField
                        disabled
                        id="rosterGender"
                        label="Gender"
                        onChange={() => {}}
                        type="text"
                        value="Loading..."
                      />
                    ) : genderNeedsManualSelect && (!editingMember || editingMember.gender === null) ? (
                      <Dropdown
                        fullWidth
                        id="rosterGender"
                        label="Gender"
                        onChange={(val) => setDraft((c) => ({ ...c, gender: val as Gender }))}
                        options={GENDERS.map((g) => ({ value: g, label: g }))}
                        placeholder="Select gender"
                        required
                        size="lg"
                        value={draft.gender}
                      />
                    ) : (
                      <FloatingField
                        disabled
                        id="rosterGender"
                        label="Gender"
                        onChange={() => {}}
                        type="text"
                        value={draft.gender}
                      />
                    )}

                    {resolvingStudentDetails &&
                    (!editingMember ||
                      !editingMember.faculty ||
                      !(SUSL_FACULTIES as readonly string[]).includes(editingMember.faculty)) ? (
                      <FloatingField
                        disabled
                        id="rosterFaculty"
                        label="Faculty"
                        onChange={() => {}}
                        type="text"
                        value="Loading..."
                      />
                    ) : facultyNeedsManualSelect &&
                      (!editingMember ||
                        !editingMember.faculty ||
                        !(SUSL_FACULTIES as readonly string[]).includes(editingMember.faculty)) ? (
                      <Dropdown
                        fullWidth
                        id="rosterFaculty"
                        label="Faculty"
                        onChange={(val) => setDraft((c) => ({ ...c, faculty: val }))}
                        options={SUSL_FACULTIES.map((f) => ({ value: f, label: f }))}
                        placeholder="Select faculty"
                        size="lg"
                        value={draft.faculty}
                      />
                    ) : (
                      <FloatingField
                        disabled
                        id="rosterFaculty"
                        label="Faculty"
                        onChange={() => {}}
                        type="text"
                        value={draft.faculty}
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <FloatingField
                      disabled={!editingMember}
                      helper="Admins only"
                      id="rosterContact"
                      label="Private Contact Number"
                      onChange={(e) => setDraft((c) => ({ ...c, contactNumber: e.target.value }))}
                      placeholder="e.g. 0771234567"
                      type="tel"
                      value={draft.contactNumber}
                    />
                    <FloatingField
                      disabled
                      helper={
                        resolvingStudentDetails
                          ? undefined
                          : !(studentOtherEmail ?? (draft.role === "Captain" ? draft.publicContactEmail : null))
                            ? "No personal email added"
                            : draft.role === "Captain"
                              ? "Public for Captain"
                              : "Public only for Captain"
                      }
                      id="rosterPublicEmail"
                      label="Public Contact Email"
                      onChange={() => {}}
                      type="email"
                      value={
                        resolvingStudentDetails
                          ? "Loading..."
                          : draft.role === "Captain"
                            ? draft.publicContactEmail
                            : (studentOtherEmail ?? "")
                      }
                    />
                  </div>
                </div>

                {/* Squad Details (editable by admin) */}
                <div className="flex flex-col gap-3.5">
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                    <Dropdown
                      fullWidth
                      id="rosterRole"
                      label="Team Role"
                      onChange={(val) => {
                        const nextRole = val as TeamRole;
                        setDraft((c) => ({
                          ...c,
                          role: nextRole,
                          publicContactEmail:
                            nextRole === "Captain" ? (studentOtherEmail ?? "") : "",
                        }));
                      }}
                      options={TEAM_ROLES.map((r) => ({ value: r, label: r }))}
                      size="lg"
                      value={draft.role}
                    />
                    <FloatingField
                      id="rosterJersey"
                      label="Jersey No."
                      onChange={(e) => setDraft((c) => ({ ...c, jerseyNumber: e.target.value }))}
                      placeholder="e.g. 10"
                      type="text"
                      value={draft.jerseyNumber}
                    />
                    <Dropdown
                      fullWidth
                      id="rosterStatus"
                      label="Status"
                      onChange={(val) => setDraft((c) => ({ ...c, status: val as TeamMemberStatus }))}
                      options={TEAM_MEMBER_STATUSES.map((s) => ({
                        value: s,
                        label: s === "active" ? "Active" : "Inactive",
                      }))}
                      size="lg"
                      value={draft.status}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                    <Dropdown
                      fullWidth
                      id="rosterBatch"
                      label="Batch"
                      onChange={(val) => setDraft((c) => ({ ...c, batch: val }))}
                      options={[
                        { value: "", label: "Not specified" },
                        ...BATCHES.map((b) => ({ value: b, label: b })),
                      ]}
                      size="lg"
                      value={draft.batch}
                    />
                    <FloatingField
                      id="rosterAppearances"
                      label="Appearances"
                      onChange={(e) => setDraft((c) => ({ ...c, appearances: e.target.value }))}
                      placeholder="Optional"
                      type="number"
                      value={draft.appearances}
                    />
                    <FloatingField
                      id="rosterPreferred"
                      label="Preferred Foot / Hand"
                      onChange={(e) => setDraft((c) => ({ ...c, preferredFoot: e.target.value }))}
                      placeholder="e.g. Right"
                      type="text"
                      value={draft.preferredFoot}
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="rosterBio"
                      className="text-xs font-semibold text-slate-600 dark:text-slate-400"
                    >
                      Public Player Bio (optional)
                    </label>
                    <textarea
                      id="rosterBio"
                      rows={2}
                      className="w-full rounded-lg border border-slate-200 p-3 text-base text-slate-900 focus:border-primary-700 focus:outline-none md:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      onChange={(e) => setDraft((c) => ({ ...c, bio: e.target.value }))}
                      value={draft.bio}
                    />
                  </div>
                </div>
              </div>
            )}

            {formError && (
              <span
                role="alert"
                className="text-xs font-semibold text-red-600 dark:text-red-400"
              >
                {formError}
              </span>
            )}
          </div>

          <footer className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            {editingMember ? (
              <Button
                variant="danger"
                size="sm"
                type="button"
                disabled={savingMember}
                onClick={() => setRemoveTarget(editingMember)}
              >
                <Icon name="trash" size={15} /> Remove
              </Button>
            ) : (
              <div />
            )}

            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                type="button"
                disabled={savingMember}
                onClick={closeMemberModal}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                type="submit"
                disabled={savingMember || resolvingStudentDetails || (!editingMember && !selectedStudent)}
              >
                {savingMember ? "Saving..." : editingMember ? "Save Changes" : "Add Member"}
              </Button>
            </div>
          </footer>
        </form>
      </Modal>

      {/* Remove Member Confirmation Modal */}
      <Modal
        isOpen={Boolean(removeTarget)}
        onClose={() => {
          if (!removing) setRemoveTarget(null);
        }}
        size="sm"
        ariaLabelledBy="remove-member-title"
      >
        {removeTarget && (
          <div className="flex flex-col items-center py-2 text-center">
            <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400">
              <Icon name="trash" size={22} />
            </span>
            <h2 id="remove-member-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Remove {removeTarget.fullName}?
            </h2>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              This removes the player from both the public roster and private contact records.
            </p>
            <div className="mt-6 flex w-full justify-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                disabled={removing}
                onClick={() => setRemoveTarget(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={removing}
                onClick={() => void handleConfirmRemove()}
              >
                {removing ? "Removing..." : "Remove"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Save Team to History Modal */}
      <Modal
        isOpen={saveHistoryModalOpen}
        onClose={() => {
          if (!savingHistory) setSaveHistoryModalOpen(false);
        }}
        size="md"
        ariaLabelledBy="save-history-title"
      >
        <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              Season Archive
            </span>
            <h2 id="save-history-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Save Team to History
            </h2>
          </div>
          <button
            aria-label="Close dialog"
            className="grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={() => {
              if (!savingHistory) setSaveHistoryModalOpen(false);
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
              <strong className="font-bold text-slate-900 dark:text-slate-100">{sportName}</strong>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Active Squad:</span>
              <strong className="font-bold text-primary-700 dark:text-primary-400">
                {activeMembers.length} Members
              </strong>
            </div>
          </div>

          <div>
            <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">
              Select Academic Year / Season
            </span>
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
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                      isAlreadySaved
                        ? "cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-600"
                        : isSelected
                        ? "border-2 border-primary-700 bg-primary-50 text-primary-900 dark:border-primary-500 dark:bg-primary-950 dark:text-primary-200"
                        : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    }`}
                  >
                    {yr}
                    {isAlreadySaved ? " (Saved)" : ""}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setIsCustomYear(true);
                  setSaveHistoryError("");
                }}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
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

          <div className="rounded-xl border border-amber-200/90 bg-amber-50/70 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <strong className="block font-bold">Permanent Archive Notice</strong>
            <p className="mt-0.5 text-xs leading-relaxed opacity-90">
              Once archived, this season&apos;s roster is locked and cannot be edited or
              overwritten.
            </p>
            <label className="mt-3 flex cursor-pointer items-center gap-2 border-t border-amber-200/60 pt-2 font-semibold dark:border-amber-900/60">
              <input
                type="checkbox"
                checked={confirmedImmutable}
                onChange={(e) => setConfirmedImmutable(e.target.checked)}
                className="h-4 w-4 rounded border-amber-400 text-primary-700 focus:ring-primary-700"
              />
              <span>I confirm archiving season {historyYearInput}</span>
            </label>
          </div>

          {saveHistoryError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {saveHistoryError}
            </div>
          )}

          <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              variant="ghost"
              size="sm"
              type="button"
              disabled={savingHistory}
              onClick={() => setSaveHistoryModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              type="submit"
              disabled={!confirmedImmutable || savingHistory}
            >
              {savingHistory ? "Archiving..." : "Archive Season"}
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
            <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              {sportName} Archives · Read-Only
            </span>
            <h2 id="history-modal-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {selectedHistoricalTeam
                ? `Season ${selectedHistoricalTeam.year} Roster`
                : `${sportName} Team History`}
            </h2>
          </div>
          <button
            aria-label="Close dialog"
            className="grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={() => setHistoryModalOpen(false)}
            type="button"
          >
            <Icon name="x" size={18} />
          </button>
        </header>

        <div className="py-4">
          {selectedHistoricalTeam ? (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between rounded-xl border border-primary-200/70 bg-primary-50/50 p-4 dark:border-primary-900/50 dark:bg-primary-950/30">
                <div>
                  <strong className="block text-xs font-bold text-primary-900 dark:text-primary-200">
                    Season {selectedHistoricalTeam.year} · {selectedHistoricalTeam.memberCount} Members
                  </strong>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Archived {formatIsoDate(selectedHistoricalTeam.createdAt)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedHistoricalTeam(null)}
                >
                  Back to Seasons
                </Button>
              </div>

              {/* Mobile cards for historical roster */}
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 sm:hidden dark:divide-slate-800 dark:border-slate-800">
                {selectedHistoricalTeam.members.map((member, index) => (
                  <li key={`${member.id}-${index}`} className="p-3.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <strong className="font-bold text-slate-900 dark:text-slate-100">
                        {index + 1}. {member.name}
                      </strong>
                      <span className="font-mono text-primary-700 dark:text-primary-400">
                        {member.studentId || "-"}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-600 dark:text-slate-300">
                      {member.position}
                      {member.faculty ? ` · ${member.faculty}` : ""}
                      {member.batch ? ` (${member.batch})` : ""}
                    </p>
                  </li>
                ))}
              </ul>

              <div className="hidden overflow-x-auto rounded-xl border border-slate-200 sm:block dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50/50 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/40">
                    <tr>
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">Player</th>
                      <th className="px-4 py-3">Student ID</th>
                      <th className="px-4 py-3">Position</th>
                      <th className="px-4 py-3">Faculty / Batch</th>
                      <th className="px-4 py-3">Contact</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {selectedHistoricalTeam.members.map((member, index) => (
                      <tr key={`${member.id}-${index}`}>
                        <td className="px-4 py-3 font-mono text-slate-400">{index + 1}</td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-slate-100">
                          {member.name}
                        </td>
                        <td className="px-4 py-3 font-mono text-primary-800 dark:text-primary-400">
                          {member.studentId || "-"}
                        </td>
                        <td className="px-4 py-3">{member.position}</td>
                        <td className="px-4 py-3 text-slate-500">
                          {member.faculty || "-"} {member.batch ? `(${member.batch})` : ""}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-500">
                          {member.contactNumber || "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : loadingHistory ? (
            <CompactListSkeleton rows={3} />
          ) : teamHistory.length > 0 ? (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {teamHistory.map((record) => (
                <div
                  key={record.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <strong className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Season {record.year}
                    </strong>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {record.memberCount} members · Archived {formatIsoDate(record.createdAt)}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedHistoricalTeam(record)}
                  >
                    View Roster
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon="calendar"
              title="No historical teams yet"
              description={`Archive the active ${sportName} roster to preserve this season's team list.`}
            />
          )}

          <footer className="mt-6 flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={() =>
                selectedHistoricalTeam
                  ? setSelectedHistoricalTeam(null)
                  : setHistoryModalOpen(false)
              }
            >
              {selectedHistoricalTeam ? "Back to Seasons" : "Close"}
            </Button>
          </footer>
        </div>
      </Modal>

      {/* PDF Export Modal */}
      <Modal
        isOpen={exportModalOpen}
        onClose={() => {
          setExportError("");
          setExportModalOpen(false);
        }}
        size="md"
        ariaLabelledBy="export-pdf-title"
      >
        <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              Export Roster Report
            </span>
            <h2 id="export-pdf-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Download Team Roster PDF
            </h2>
          </div>
          <button
            aria-label="Close export dialog"
            className="grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={() => setExportModalOpen(false)}
            type="button"
          >
            <Icon name="x" size={18} />
          </button>
        </header>

        <div className="py-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {AVAILABLE_COLUMNS.map((col) => (
              <label
                key={col.key}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${
                  selectedColumns[col.key]
                    ? "border-primary-600 bg-primary-50/40 dark:border-primary-500 dark:bg-primary-950/30"
                    : "border-slate-200 dark:border-slate-800"
                }`}
              >
                <input
                  type="checkbox"
                  checked={selectedColumns[col.key]}
                  onChange={(e) =>
                    setSelectedColumns((prev) => ({
                      ...prev,
                      [col.key]: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-primary-700 focus:ring-primary-700"
                />
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {col.label}
                </span>
              </label>
            ))}
          </div>

          {exportError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
            >
              {exportError}
            </div>
          )}

          <footer className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              variant="ghost"
              size="sm"
              disabled={exportingPdf}
              onClick={() => {
                setExportError("");
                setExportModalOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={Object.values(selectedColumns).filter(Boolean).length === 0 || exportingPdf}
              onClick={() => void handleGeneratePDF()}
            >
              {exportingPdf ? "Generating..." : "Generate PDF"}
            </Button>
          </footer>
        </div>
      </Modal>
    </div>
  );
}

export { TeamRosterManagement };
