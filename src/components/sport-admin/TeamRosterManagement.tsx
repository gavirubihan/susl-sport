"use client";

import { useState, useEffect, useCallback, useMemo, useRef, type FormEvent } from "react";
import FloatingField from "../ui/FloatingField";
import Dropdown from "../ui/Dropdown";
import Button from "../ui/Button";
import IconButton from "../ui/IconButton";
import Modal from "../ui/Modal";
import ConfirmDialog from "../ui/ConfirmDialog";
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
  createRoster,
  deleteRoster,
  ensureDefaultRosters,
  listRoster,
  removeMember,
  updateMember,
  updateRoster,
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
  ROSTER_GENDERS,
  ROSTER_STATUSES,
  SEASON_YEAR_REGEX,
  slugifyRosterName,
  TEAM_MEMBER_STATUSES,
  TEAM_ROLES,
  type RosterGender,
  type RosterMemberRecord,
  type RosterRecord,
  type RosterStatus,
  type SeasonHistoryRecord,
  type TeamMemberStatus,
  type TeamRole,
} from "@/lib/contracts/roster";

export type TeamRosterManagementProps = {
  sport: string;
};

const BATCHES = ["1st Year", "2nd Year", "3rd Year", "4th Year"];

const CORE_POSITION_PRESETS = ["Captain", "Vice Captain", "Member"] as const;

const SPORT_POSITION_PRESETS: Record<string, readonly string[]> = {
  football: ["Goalkeeper", "Defender", "Midfielder", "Forward"],
  cricket: ["Batsman", "Bowler", "All-Rounder", "Wicket Keeper"],
  basketball: ["Point Guard", "Forward", "Center"],
  volleyball: ["Setter", "Spiker", "Libero"],
  badminton: ["Singles", "Doubles", "Mixed Doubles"],
  tennis: ["Singles", "Doubles", "Mixed Doubles"],
  "table-tennis": ["Singles", "Doubles", "Mixed Doubles"],
  rugby: ["Forward", "Back", "Fly-Half"],
  athletics: ["Sprinter", "Distance", "Relay"],
  swimming: ["Sprinter", "Distance", "Relay"],
};

function getPositionPresets(sportSlug: string): string[] {
  const sportExtras = SPORT_POSITION_PRESETS[sportSlug] ?? ["Reserve"];
  return [...CORE_POSITION_PRESETS, ...sportExtras];
}

type ColumnKey =
  | "fullName"
  | "linkedIndexNo"
  | "rosterName"
  | "gender"
  | "position"
  | "role"
  | "jerseyNumber"
  | "faculty"
  | "batch"
  | "contactNumber";

const AVAILABLE_COLUMNS: Array<{ key: ColumnKey; label: string }> = [
  { key: "fullName", label: "Full Name" },
  { key: "linkedIndexNo", label: "Student ID" },
  { key: "rosterName", label: "Squad" },
  { key: "gender", label: "Gender" },
  { key: "position", label: "Position" },
  { key: "role", label: "Team Role" },
  { key: "jerseyNumber", label: "Jersey #" },
  { key: "faculty", label: "Faculty" },
  { key: "batch", label: "Batch" },
  { key: "contactNumber", label: "Contact Number" },
];

type MemberDraft = {
  rosterId: string;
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
  rosterId: "",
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

type RosterDraft = {
  name: string;
  gender: RosterGender;
  displayOrder: string;
  status: RosterStatus;
  description: string;
};

const EMPTY_ROSTER_DRAFT: RosterDraft = {
  name: "",
  gender: "Male",
  displayOrder: "3",
  status: "active",
  description: "",
};

function isCompatibleRoster(rosterGender: RosterGender, memberGender: Gender | ""): boolean {
  if (!memberGender) return true;
  return rosterGender === "Mixed" || rosterGender === memberGender;
}

function getRosterGenderTone(gender: RosterGender): "neutral" | "success" | "warning" {
  if (gender === "Mixed") return "success";
  return "neutral";
}

export default function TeamRosterManagement({ sport }: TeamRosterManagementProps) {
  const adminReady = useAdminReady();
  const sportId = sport.trim().toLowerCase().replace(/\s+/g, "-");
  const [sportName, setSportName] = useState(sportId);
  const [rosters, setRosters] = useState<RosterRecord[]>([]);
  const [members, setMembers] = useState<RosterMemberRecord[]>([]);
  const [activeRosterTab, setActiveRosterTab] = useState<string>("all");
  const [teamHistory, setTeamHistory] = useState<SeasonHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [notice, setNotice] = useState("");

  // Manage Rosters Modal
  const [manageRostersOpen, setManageRostersOpen] = useState(false);
  const [rosterFormMode, setRosterFormMode] = useState<"list" | "create" | "edit">("list");
  const [editingRoster, setEditingRoster] = useState<RosterRecord | null>(null);
  const [rosterDraft, setRosterDraft] = useState<RosterDraft>(EMPTY_ROSTER_DRAFT);
  const [rosterFormError, setRosterFormError] = useState("");
  const [savingRoster, setSavingRoster] = useState(false);
  const [pendingDeleteRoster, setPendingDeleteRoster] = useState<RosterRecord | null>(null);
  const [deletingRoster, setDeletingRoster] = useState(false);
  const [togglingRosterId, setTogglingRosterId] = useState<string | null>(null);

  // Add / Edit Member Modal
  const [memberModal, setMemberModal] = useState<"add" | "edit" | null>(null);
  const [editingMember, setEditingMember] = useState<RosterMemberRecord | null>(null);
  const [draft, setDraft] = useState<MemberDraft>(EMPTY_DRAFT);
  const [formError, setFormError] = useState("");
  const [savingMember, setSavingMember] = useState(false);
  const [showExtraProfile, setShowExtraProfile] = useState(false);

  // Registered student lookup (Add Member flow)
  const [registeredStudents, setRegisteredStudents] = useState<RegistrationRecord[]>([]);
  const [loadingRegistered, setLoadingRegistered] = useState(false);
  const [registeredError, setRegisteredError] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<RegistrationRecord | null>(null);
  const [resolvingStudentDetails, setResolvingStudentDetails] = useState(false);
  const [genderNeedsManualSelect, setGenderNeedsManualSelect] = useState(false);
  const genderRequestSeqRef = useRef(0);

  // Remove confirmation modal
  const [removeTarget, setRemoveTarget] = useState<RosterMemberRecord | null>(null);
  const [removing, setRemoving] = useState(false);

  // Export PDF modal
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportScope, setExportScope] = useState<string>("all");
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportError, setExportError] = useState("");
  const [selectedColumns, setSelectedColumns] = useState<Record<ColumnKey, boolean>>({
    fullName: true,
    linkedIndexNo: true,
    rosterName: true,
    gender: false,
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
  const [archiveRosterId, setArchiveRosterId] = useState<string>("");
  const [historyYearInput, setHistoryYearInput] = useState("2025/2026");
  const [isCustomYear, setIsCustomYear] = useState(false);
  const [confirmedImmutable, setConfirmedImmutable] = useState(false);
  const [saveHistoryError, setSaveHistoryError] = useState("");
  const [savingHistory, setSavingHistory] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadingHistory(true);
    setErrorMsg("");
    try {
      const [sportDoc, rosterDefs, rosterList, historyList] = await Promise.all([
        getManagedSport(sportId).catch(() => null),
        ensureDefaultRosters(sportId),
        listRoster(sportId),
        listHistory(sportId).catch(() => [] as SeasonHistoryRecord[]),
      ]);
      if (sportDoc) setSportName(sportDoc.name);
      setRosters(rosterDefs);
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

  const rosterById = useMemo(
    () => new Map(rosters.map((r) => [r.id, r])),
    [rosters]
  );

  // If the currently selected roster was deleted, fall back to "all".
  useEffect(() => {
    if (
      activeRosterTab !== "all" &&
      activeRosterTab !== "unassigned" &&
      rosters.length > 0 &&
      !rosterById.has(activeRosterTab)
    ) {
      setActiveRosterTab("all");
    }
  }, [activeRosterTab, rosters.length, rosterById]);

  const activeMembers = useMemo(
    () => members.filter((m) => m.status === "active"),
    [members]
  );
  const inactiveCount = members.length - activeMembers.length;
  const leadersCount = activeMembers.filter(
    (m) => m.role === "Captain" || m.role === "Vice Captain"
  ).length;
  const unassignedMembers = useMemo(
    () => members.filter((m) => !m.rosterId || !rosterById.has(m.rosterId)),
    [members, rosterById]
  );

  const memberCountByRoster = useMemo(() => {
    const counts = new Map<string, { total: number; active: number }>();
    for (const r of rosters) {
      counts.set(r.id, { total: 0, active: 0 });
    }
    for (const m of members) {
      if (!m.rosterId || !counts.has(m.rosterId)) continue;
      const entry = counts.get(m.rosterId)!;
      entry.total += 1;
      if (m.status === "active") entry.active += 1;
    }
    return counts;
  }, [rosters, members]);

  const filteredMembers = useMemo(() => {
    if (activeRosterTab === "all") return members;
    if (activeRosterTab === "unassigned") return unassignedMembers;
    return members.filter((m) => m.rosterId === activeRosterTab);
  }, [members, activeRosterTab, unassignedMembers]);

  const selectedRosterObj =
    activeRosterTab !== "all" && activeRosterTab !== "unassigned"
      ? rosterById.get(activeRosterTab) ?? null
      : null;

  const rosterMembershipMap = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const m of members) {
      const idx = m.linkedIndexNo?.trim().toUpperCase();
      if (!idx || !m.rosterId) continue;
      if (!map.has(idx)) map.set(idx, new Set());
      map.get(idx)!.add(m.rosterId);
    }
    return map;
  }, [members]);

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

  const compatibleRostersForDraft = useMemo(
    () => rosters.filter((r) => isCompatibleRoster(r.gender, draft.gender)),
    [rosters, draft.gender]
  );

  // Soft warning if assigning Captain / Vice Captain when the target roster already has one.
  const leaderConflictWarning = useMemo(() => {
    if (draft.status !== "active") return "";
    if (draft.role !== "Captain" && draft.role !== "Vice Captain") return "";
    if (!draft.rosterId) return "";
    const existing = members.find(
      (m) =>
        m.id !== editingMember?.id &&
        m.rosterId === draft.rosterId &&
        m.status === "active" &&
        m.role === draft.role
    );
    if (!existing) return "";
    const targetName = rosterById.get(draft.rosterId)?.name ?? draft.rosterId;
    return `${targetName} already has an active ${draft.role} (${existing.fullName}). You can still save, or update the previous ${draft.role}.`;
  }, [draft.status, draft.role, draft.rosterId, members, editingMember?.id, rosterById]);

  const pickDefaultRosterId = useCallback(
    (memberGender: Gender | ""): string => {
      if (selectedRosterObj && isCompatibleRoster(selectedRosterObj.gender, memberGender)) {
        return selectedRosterObj.id;
      }
      const activeCompatible = rosters.find(
        (r) => r.status === "active" && isCompatibleRoster(r.gender, memberGender)
      );
      if (activeCompatible) return activeCompatible.id;
      const anyCompatible = rosters.find((r) => isCompatibleRoster(r.gender, memberGender));
      return anyCompatible?.id ?? "";
    },
    [selectedRosterObj, rosters]
  );

  const showTempNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 5000);
  };

  // --- Roster CRUD Handlers ---
  const openManageRosters = (mode: "list" | "create" = "list") => {
    setRosterFormError("");
    setEditingRoster(null);
    if (mode === "create") {
      const nextOrder =
        rosters.length > 0 ? Math.max(...rosters.map((r) => r.displayOrder)) + 1 : 1;
      setRosterDraft({ ...EMPTY_ROSTER_DRAFT, displayOrder: String(nextOrder) });
    }
    setRosterFormMode(mode);
    setManageRostersOpen(true);
  };

  const openEditRoster = (roster: RosterRecord) => {
    setEditingRoster(roster);
    setRosterDraft({
      name: roster.name,
      gender: roster.gender,
      displayOrder: String(roster.displayOrder),
      status: roster.status,
      description: roster.description ?? "",
    });
    setRosterFormError("");
    setRosterFormMode("edit");
    setManageRostersOpen(true);
  };

  const handleSaveRoster = async (event: FormEvent) => {
    event.preventDefault();
    setRosterFormError("");

    const trimmedName = rosterDraft.name.trim();
    if (trimmedName.length < 2) {
      setRosterFormError("Enter a roster name (at least 2 characters).");
      return;
    }

    const parsedOrder = Number.parseInt(rosterDraft.displayOrder, 10);
    const displayOrder = Number.isNaN(parsedOrder) || parsedOrder < 0 ? 10 : Math.min(999, parsedOrder);

    setSavingRoster(true);
    try {
      if (rosterFormMode === "edit" && editingRoster) {
        const updated = await updateRoster(sportId, editingRoster.id, {
          name: trimmedName,
          gender: rosterDraft.gender,
          displayOrder,
          status: rosterDraft.status,
          description: rosterDraft.description.trim() || null,
        });
        setRosters((prev) =>
          prev
            .map((r) => (r.id === updated.id ? updated : r))
            .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name))
        );
        showTempNotice(`Updated "${updated.name}".`);
      } else {
        const baseSlug = slugifyRosterName(trimmedName);
        let candidateSlug = baseSlug;
        let suffix = 2;
        while (rosterById.has(candidateSlug)) {
          candidateSlug = `${baseSlug.slice(0, 36)}-${suffix}`;
          suffix += 1;
        }
        const created = await createRoster(sportId, {
          id: candidateSlug,
          name: trimmedName,
          gender: rosterDraft.gender,
          displayOrder,
          status: rosterDraft.status,
          description: rosterDraft.description.trim() || null,
        });
        setRosters((prev) =>
          [...prev, created].sort(
            (a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name)
          )
        );
        setActiveRosterTab(created.id);
        showTempNotice(`Created "${created.name}".`);
      }
      setRosterFormMode("list");
      setEditingRoster(null);
    } catch (err) {
      setRosterFormError(err instanceof Error ? err.message : "Failed to save roster.");
    } finally {
      setSavingRoster(false);
    }
  };

  const handleToggleRosterStatus = async (roster: RosterRecord) => {
    setTogglingRosterId(roster.id);
    setRosterFormError("");
    try {
      const nextStatus: RosterStatus = roster.status === "active" ? "inactive" : "active";
      const updated = await updateRoster(sportId, roster.id, { status: nextStatus });
      setRosters((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      showTempNotice(
        `"${updated.name}" is now ${nextStatus === "active" ? "visible publicly" : "hidden from the public page"}.`
      );
    } catch (err) {
      setRosterFormError(err instanceof Error ? err.message : "Failed to update roster status.");
    } finally {
      setTogglingRosterId(null);
    }
  };

  const handleConfirmDeleteRoster = async () => {
    if (!pendingDeleteRoster) return;
    setDeletingRoster(true);
    setRosterFormError("");
    try {
      await deleteRoster(sportId, pendingDeleteRoster.id);
      setRosters((prev) => prev.filter((r) => r.id !== pendingDeleteRoster.id));
      if (activeRosterTab === pendingDeleteRoster.id) {
        setActiveRosterTab("all");
      }
      showTempNotice(`Deleted "${pendingDeleteRoster.name}".`);
      setPendingDeleteRoster(null);
    } catch (err) {
      setRosterFormError(err instanceof Error ? err.message : "Failed to delete roster.");
      setPendingDeleteRoster(null);
    } finally {
      setDeletingRoster(false);
    }
  };

  // --- Member CRUD Handlers ---
  const openAdd = () => {
    setDraft({
      ...EMPTY_DRAFT,
      rosterId: selectedRosterObj?.id ?? "",
    });
    setEditingMember(null);
    setSelectedStudent(null);
    setStudentSearch("");
    setResolvingStudentDetails(false);
    setGenderNeedsManualSelect(false);
    genderRequestSeqRef.current += 1;
    setRegisteredError("");
    setFormError("");
    setShowExtraProfile(false);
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
    const initialGender: Gender | "" = reg.gender ?? "";
    const requestId = ++genderRequestSeqRef.current;

    setSelectedStudent(reg);
    setFormError("");
    setResolvingStudentDetails(true);
    setGenderNeedsManualSelect(false);
    setDraft((current) => ({
      ...current,
      rosterId: pickDefaultRosterId(initialGender),
      fullName: reg.fullName,
      linkedIndexNo: reg.indexNo.toUpperCase(),
      faculty: reg.faculty ?? "",
      contactNumber: formattedPhone,
      publicContactEmail: "",
      gender: initialGender,
    }));

    void syncRegistrationGender(sportId, reg.indexNo)
      .then(({ gender, faculty }) => {
        if (genderRequestSeqRef.current !== requestId) return;
        const resolvedGender: Gender | "" = gender ?? "";
        setDraft((current) => {
          const nextRoster =
            current.rosterId &&
            rosterById.has(current.rosterId) &&
            isCompatibleRoster(rosterById.get(current.rosterId)!.gender, resolvedGender)
              ? current.rosterId
              : pickDefaultRosterId(resolvedGender);
          return {
            ...current,
            gender: resolvedGender,
            faculty: faculty ?? current.faculty,
            rosterId: nextRoster,
          };
        });
        setGenderNeedsManualSelect(gender === null);
        setSelectedStudent((prev) =>
          prev && prev.regId === reg.regId ? { ...prev, gender, faculty: faculty ?? prev.faculty } : prev
        );
        setRegisteredStudents((prev) =>
          prev.map((item) =>
            item.regId === reg.regId
              ? { ...item, gender, faculty: faculty ?? item.faculty }
              : item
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
    const initialEmail =
      member.role === "Captain" && member.publicContactEmail ? member.publicContactEmail : "";
    const initialRosterId =
      member.rosterId && rosterById.has(member.rosterId)
        ? member.rosterId
        : pickDefaultRosterId(member.gender ?? "");

    setEditingMember(member);
    setSelectedStudent(null);
    setStudentSearch("");
    setDraft({
      rosterId: initialRosterId,
      fullName: member.fullName,
      position: member.position,
      role: member.role,
      status: member.status,
      gender: member.gender ?? "",
      jerseyNumber: member.jerseyNumber ?? "",
      linkedIndexNo: member.linkedIndexNo ?? "",
      faculty: member.faculty ?? "",
      batch: member.batch ?? "",
      contactNumber: member.contactNumber ?? "",
      publicContactEmail: initialEmail,
      appearances: member.appearances !== null ? String(member.appearances) : "",
      preferredFoot: member.preferredFoot ?? "",
      bio: member.bio ?? "",
    });
    setFormError("");
    setGenderNeedsManualSelect(member.gender === null);
    setResolvingStudentDetails(false);
    setShowExtraProfile(
      Boolean(member.appearances !== null || member.preferredFoot || member.bio)
    );
    setMemberModal("edit");

    // Only query profile gender when editing a legacy member whose gender is null.
    // Never overwrite custom publicContactEmail.
    if (member.gender === null && member.linkedIndexNo) {
      setResolvingStudentDetails(true);
      setGenderNeedsManualSelect(false);
      void syncRegistrationGender(sportId, member.linkedIndexNo)
        .then(({ gender, faculty }) => {
          if (genderRequestSeqRef.current !== requestId) return;
          setDraft((current) => ({
            ...current,
            gender: gender ?? current.gender,
            faculty: current.faculty || (faculty ?? ""),
            rosterId:
              current.rosterId &&
              rosterById.has(current.rosterId) &&
              isCompatibleRoster(rosterById.get(current.rosterId)!.gender, gender ?? "")
                ? current.rosterId
                : pickDefaultRosterId(gender ?? ""),
          }));
          setGenderNeedsManualSelect(gender === null);
        })
        .catch(() => {
          if (genderRequestSeqRef.current !== requestId) return;
          setGenderNeedsManualSelect(true);
        })
        .finally(() => {
          if (genderRequestSeqRef.current === requestId) {
            setResolvingStudentDetails(false);
          }
        });
    }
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
    setShowExtraProfile(false);
    setDraft(EMPTY_DRAFT);
    setFormError("");
  };

  const handleSaveMember = async (event: FormEvent) => {
    event.preventDefault();
    setFormError("");

    if (resolvingStudentDetails) return;

    if (!editingMember && !selectedStudent) {
      setFormError("Please search and select a student registered for this sport.");
      return;
    }

    if (!draft.rosterId) {
      setFormError("Select a squad / roster for this member.");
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
          ? draft.publicContactEmail.trim().toLowerCase() || null
          : null;

      const commonFields = {
        rosterId: draft.rosterId,
        fullName: draft.fullName.trim(),
        position: draft.position.trim(),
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
      showTempNotice(
        editingMember ? `Updated ${draft.fullName.trim()}.` : `Added ${draft.fullName.trim()} to ${rosterById.get(draft.rosterId)?.name ?? "roster"}.`
      );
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
      showTempNotice(`Removed ${removeTarget.fullName}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to remove team member.");
    } finally {
      setRemoving(false);
    }
  };

  // --- Archive / History Handlers ---
  const openSaveHistoryModal = () => {
    setSaveHistoryError("");
    setConfirmedImmutable(false);
    const preferredRosterId =
      selectedRosterObj?.id ??
      rosters.find((r) => (memberCountByRoster.get(r.id)?.active ?? 0) > 0)?.id ??
      rosters[0]?.id ??
      "";
    setArchiveRosterId(preferredRosterId);

    const presetYears = ["2024/2025", "2025/2026", "2026/2027", "2027/2028"];
    const existingForRoster = new Set(
      teamHistory.filter((h) => h.rosterId === preferredRosterId).map((h) => h.year)
    );
    const nextSuggested = presetYears.find((y) => !existingForRoster.has(y)) ?? "2025/2026";
    setHistoryYearInput(nextSuggested);
    setIsCustomYear(!presetYears.includes(nextSuggested));
    setSaveHistoryModalOpen(true);
  };

  const handleSaveToHistory = async (event: FormEvent) => {
    event.preventDefault();
    setSaveHistoryError("");

    if (!archiveRosterId) {
      setSaveHistoryError("Select a squad / roster to archive.");
      return;
    }
    const trimmedYear = historyYearInput.trim();
    if (!SEASON_YEAR_REGEX.test(trimmedYear)) {
      setSaveHistoryError("Enter a valid academic year in YYYY/YYYY format (e.g. 2025/2026).");
      return;
    }
    if (!confirmedImmutable) {
      setSaveHistoryError("Please confirm archiving this season roster before saving.");
      return;
    }
    const rosterActiveCount = memberCountByRoster.get(archiveRosterId)?.active ?? 0;
    const rosterLabel = rosterById.get(archiveRosterId)?.name ?? archiveRosterId;
    if (rosterActiveCount === 0) {
      setSaveHistoryError(`Add at least one active member to ${rosterLabel} before archiving.`);
      return;
    }

    setSavingHistory(true);
    try {
      await saveSeasonSnapshot(sportId, trimmedYear, archiveRosterId);
      const refreshedHistory = await listHistory(sportId);
      setTeamHistory(refreshedHistory);
      setSaveHistoryModalOpen(false);
      setConfirmedImmutable(false);
      showTempNotice(`Archived ${rosterLabel} (${trimmedYear}).`);
    } catch (err) {
      setSaveHistoryError(err instanceof Error ? err.message : "Failed to archive season roster.");
    } finally {
      setSavingHistory(false);
    }
  };

  // --- PDF Export ---
  const openExportModal = () => {
    setExportError("");
    setExportScope(selectedRosterObj ? selectedRosterObj.id : "all");
    setExportModalOpen(true);
  };

  const exportMembers = useMemo(() => {
    if (exportScope === "all") return activeMembers;
    return activeMembers.filter((m) => m.rosterId === exportScope);
  }, [activeMembers, exportScope]);

  const handleGeneratePDF = async () => {
    const chosenColumns = AVAILABLE_COLUMNS.filter((col) => selectedColumns[col.key]);
    if (chosenColumns.length === 0 || exportingPdf) return;
    if (exportMembers.length === 0) {
      setExportError("No active members found in the selected squad.");
      return;
    }

    setExportingPdf(true);
    setExportError("");

    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);

      const scopeLabel =
        exportScope === "all"
          ? "All Active Squads"
          : (rosterById.get(exportScope)?.name ?? exportScope);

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
      doc.setTextColor(122, 30, 43);
      doc.text("UNIVERSITY SPORTS", margin, 18);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text("Sabaragamuwa University of Sri Lanka", margin, 23);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(30, 41, 59);
      doc.text(`${sportName} — ${scopeLabel}`, pageWidth - margin, 18, { align: "right" });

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
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      doc.roundedRect(margin, 32, contentWidth, 10, 2, 2, "FD");

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105);
      doc.text("Sport: ", margin + 4, 38.2);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(30, 41, 59);
      doc.text(sportName, margin + 15, 38.2);

      const squadOffset = margin + Math.max(58, contentWidth * 0.34);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(71, 85, 105);
      doc.text("Squad: ", squadOffset, 38.2);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(30, 41, 59);
      doc.text(`${scopeLabel} (${exportMembers.length} Members)`, squadOffset + 13, 38.2);

      // Roster table
      const head = [["#", ...chosenColumns.map((col) => col.label.toUpperCase())]];
      const body = exportMembers.map((m, idx) => [
        String(idx + 1),
        ...chosenColumns.map((col) => {
          if (col.key === "rosterName") {
            return m.rosterId ? (rosterById.get(m.rosterId)?.name ?? m.rosterId) : "Unassigned";
          }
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
          fillColor: [241, 245, 249],
          textColor: [51, 65, 85],
          fontStyle: "bold",
          fontSize: 7.5,
          lineColor: [203, 213, 225],
          lineWidth: 0.3,
        },
        alternateRowStyles: {
          fillColor: [250, 251, 252],
        },
        columnStyles: {
          0: { halign: "center", cellWidth: 10, textColor: [100, 116, 139] },
        },
      });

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
      const safeScope = exportScope === "all" ? "all-squads" : exportScope.replace(/[^a-z0-9-]+/g, "-");
      doc.save(`${safeSlug}-${safeScope}-roster-${isoDate}.pdf`);
      setExportModalOpen(false);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Failed to generate PDF.");
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Team Roster
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage squads, player roles, private contacts, and past season archives.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-end">
          <Button
            variant="ghost"
            onClick={() => openManageRosters("list")}
            size="sm"
            className="gap-2 border border-slate-200 dark:border-slate-700/80"
          >
            <Icon name="grid" size={16} />
            <span>Manage Rosters</span>
          </Button>

          <Button
            variant="ghost"
            onClick={openExportModal}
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
              <span className="ml-0.5 inline-flex items-center rounded-full bg-primary-100 px-2 py-0.5 text-xs font-bold text-primary-800 dark:bg-primary-950/70 dark:text-primary-300">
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
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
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
          <span className="text-xs text-slate-500 dark:text-slate-400">Active Players</span>
          {loading ? (
            <Skeleton className="mt-1.5 h-7 w-12" />
          ) : (
            <strong className="mt-0.5 block text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {activeMembers.length}
            </strong>
          )}
        </div>
        <div>
          <span className="text-xs text-slate-500 dark:text-slate-400">Active Squads</span>
          {loading ? (
            <Skeleton className="mt-1.5 h-7 w-12" />
          ) : (
            <strong className="mt-0.5 block text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {rosters.filter((r) => r.status === "active").length}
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
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {inactiveCount > 0 ? "Inactive / Archived" : "Archived Seasons"}
          </span>
          {loadingHistory ? (
            <Skeleton className="mt-1.5 h-7 w-12" />
          ) : (
            <strong className="mt-0.5 block text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {inactiveCount > 0 ? `${inactiveCount} / ${teamHistory.length}` : teamHistory.length}
            </strong>
          )}
        </div>
      </div>

      {/* Dynamic Roster Switcher Bar */}
      {!loading && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div
              role="tablist"
              aria-label="Filter roster by squad"
              className="flex shrink-0 items-center gap-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeRosterTab === "all"}
                onClick={() => setActiveRosterTab("all")}
                className={`inline-flex min-h-10 pointer-coarse:min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  activeRosterTab === "all"
                    ? "border-primary-700 bg-primary-700 text-white dark:border-primary-500 dark:bg-primary-600"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800"
                }`}
              >
                <span>All Squads</span>
                <span
                  className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums ${
                    activeRosterTab === "all"
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                  }`}
                >
                  {members.length}
                </span>
              </button>

              {rosters.map((roster) => {
                const active = activeRosterTab === roster.id;
                const count = memberCountByRoster.get(roster.id)?.total ?? 0;
                return (
                  <button
                    key={roster.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveRosterTab(roster.id)}
                    className={`inline-flex min-h-10 pointer-coarse:min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? "border-primary-700 bg-primary-700 text-white dark:border-primary-500 dark:bg-primary-600"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800"
                    }`}
                  >
                    {roster.status === "inactive" && (
                      <span
                        title="Hidden from public page"
                        className={`inline-block size-2 rounded-full ${active ? "bg-amber-300" : "bg-slate-400"}`}
                      />
                    )}
                    <span>{roster.name}</span>
                    <span
                      className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}

              {unassignedMembers.length > 0 && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeRosterTab === "unassigned"}
                  onClick={() => setActiveRosterTab("unassigned")}
                  className={`inline-flex min-h-10 pointer-coarse:min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    activeRosterTab === "unassigned"
                      ? "border-amber-600 bg-amber-600 text-white"
                      : "border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-300 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300"
                  }`}
                >
                  <span>Unassigned</span>
                  <span
                    className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums ${
                      activeRosterTab === "unassigned"
                        ? "bg-white/20 text-white"
                        : "bg-amber-200/70 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200"
                    }`}
                  >
                    {unassignedMembers.length}
                  </span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => openManageRosters("create")}
              className="inline-flex min-h-10 pointer-coarse:min-h-11 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border border-dashed border-slate-300 bg-transparent px-3.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:border-primary-400 hover:text-primary-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-primary-500 dark:hover:text-primary-300"
            >
              <Icon name="plus" size={14} />
              <span>New Roster</span>
            </button>
          </div>

          {selectedRosterObj && (
            <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900/60">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <strong className="font-bold text-slate-900 dark:text-slate-100">
                  {selectedRosterObj.name}
                </strong>
                <StatusPill tone={getRosterGenderTone(selectedRosterObj.gender)} size="sm">
                  {selectedRosterObj.gender === "Mixed" ? "Mixed Eligibility" : `${selectedRosterObj.gender} Only`}
                </StatusPill>
                {selectedRosterObj.status === "inactive" && (
                  <StatusPill tone="warning" size="sm">
                    Inactive · Hidden from public
                  </StatusPill>
                )}
                {selectedRosterObj.description && (
                  <span className="text-slate-500 dark:text-slate-400">
                    {selectedRosterObj.description}
                  </span>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openEditRoster(selectedRosterObj)}
                className="self-start sm:self-auto"
              >
                <Icon name="pencil" size={14} />
                <span>Edit Roster</span>
              </Button>
            </div>
          )}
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
              "Squad",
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
              {filteredMembers.map((member) => {
                const rosterObj = member.rosterId ? rosterById.get(member.rosterId) : null;
                const needsRoster = !rosterObj;
                return (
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
                          <span className="block truncate text-xs font-medium text-primary-700 dark:text-primary-400">
                            {member.role}
                            {member.position ? ` · ${member.position}` : ""}
                          </span>
                        </div>
                      </div>
                      <StatusPill tone={member.status === "active" ? "success" : "neutral"} size="sm">
                        {member.status === "active" ? "Active" : "Inactive"}
                      </StatusPill>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono">
                          {member.linkedIndexNo || (member.jerseyNumber ? `#${member.jerseyNumber}` : "—")}
                        </span>
                        {needsRoster ? (
                          <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            Needs roster
                          </span>
                        ) : (
                          activeRosterTab === "all" && (
                            <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {rosterObj.name}
                            </span>
                          )
                        )}
                      </div>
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
                );
              })}
            </ul>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/40 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/20 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Player</th>
                    <th className="px-4 py-3.5">Role / Position</th>
                    {activeRosterTab === "all" && <th className="px-4 py-3.5">Squad</th>}
                    <th className="px-4 py-3.5">Student ID</th>
                    <th className="px-4 py-3.5">Faculty / Batch</th>
                    <th className="px-4 py-3.5">Private Contact</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-300">
                  {filteredMembers.map((member) => {
                    const rosterObj = member.rosterId ? rosterById.get(member.rosterId) : null;
                    return (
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
                        <td className="px-4 py-3.5">
                          <strong className="block text-xs font-semibold text-primary-700 dark:text-primary-400">
                            {member.role}
                          </strong>
                          {member.position && (
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              {member.position}
                            </span>
                          )}
                        </td>
                        {activeRosterTab === "all" && (
                          <td className="px-4 py-3.5">
                            {rosterObj ? (
                              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                {rosterObj.name}
                              </span>
                            ) : (
                              <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                Needs roster
                              </span>
                            )}
                          </td>
                        )}
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-700 dark:text-slate-300">
                          {member.linkedIndexNo || "—"}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                          <div>{member.faculty || "—"}</div>
                          {member.batch && <div>{member.batch}</div>}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                          {member.contactNumber || "—"}
                        </td>
                        <td className="px-4 py-3.5">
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
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ) : (
          <EmptyState
            icon="people"
            title={
              selectedRosterObj
                ? `No members in ${selectedRosterObj.name} yet`
                : "No members in this view"
            }
            description="Switch to another squad or add a registered student to this roster."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="ghost" onClick={() => setActiveRosterTab("all")} size="sm">
                  View All Squads
                </Button>
                <Button variant="primary" onClick={openAdd} size="sm" className="gap-1.5">
                  <Icon name="plus" size={15} /> Add Member
                </Button>
              </div>
            }
          />
        )
      ) : (
        <EmptyState
          icon="people"
          title="No team members yet"
          description="Add registered students to build your sport's active squads."
          action={
            <Button variant="primary" onClick={openAdd} size="sm" className="gap-2">
              <Icon name="plus" size={16} /> Add Member
            </Button>
          }
        />
      )}

      {/* Manage Rosters Modal */}
      <Modal
        isOpen={manageRostersOpen}
        onClose={() => {
          if (!savingRoster) {
            setManageRostersOpen(false);
            setRosterFormMode("list");
            setEditingRoster(null);
            setRosterFormError("");
          }
        }}
        size="md"
        ariaLabelledBy="manage-rosters-title"
      >
        <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              {sportName} squads
            </span>
            <h2
              id="manage-rosters-title"
              className="text-xl font-bold text-slate-900 dark:text-slate-100"
            >
              {rosterFormMode === "create"
                ? "Create New Roster"
                : rosterFormMode === "edit"
                  ? "Edit Roster"
                  : "Manage Rosters"}
            </h2>
          </div>
          <button
            aria-label="Close manage rosters dialog"
            className="grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={() => {
              if (!savingRoster) {
                setManageRostersOpen(false);
                setRosterFormMode("list");
                setEditingRoster(null);
                setRosterFormError("");
              }
            }}
            type="button"
          >
            <Icon name="x" size={18} />
          </button>
        </header>

        {rosterFormError && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
          >
            {rosterFormError}
          </div>
        )}

        {rosterFormMode === "list" ? (
          <div className="py-4">
            <div className="flex flex-col gap-2.5">
              {rosters.map((roster) => {
                const stats = memberCountByRoster.get(roster.id) ?? { total: 0, active: 0 };
                const canDelete = stats.active === 0;
                return (
                  <div
                    key={roster.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {roster.name}
                        </strong>
                        <StatusPill tone={getRosterGenderTone(roster.gender)} size="sm">
                          {roster.gender}
                        </StatusPill>
                        <StatusPill tone={roster.status === "active" ? "success" : "warning"} size="sm">
                          {roster.status === "active" ? "Public" : "Hidden"}
                        </StatusPill>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {stats.active} active ({stats.total} total) · Order {roster.displayOrder}
                        {roster.description ? ` · ${roster.description}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <IconButton
                        label={`Edit ${roster.name}`}
                        onClick={() => openEditRoster(roster)}
                      >
                        <Icon name="pencil" size={15} />
                      </IconButton>
                      <IconButton
                        label={roster.status === "active" ? `Hide ${roster.name}` : `Show ${roster.name}`}
                        disabled={togglingRosterId === roster.id}
                        onClick={() => void handleToggleRosterStatus(roster)}
                      >
                        <Icon name={roster.status === "active" ? "eye-off" : "eye"} size={15} />
                      </IconButton>
                      <IconButton
                        label={
                          canDelete
                            ? `Delete ${roster.name}`
                            : `Cannot delete ${roster.name} while active members are assigned`
                        }
                        disabled={!canDelete}
                        onClick={() => setPendingDeleteRoster(roster)}
                        variant="danger"
                      >
                        <Icon name="trash" size={15} />
                      </IconButton>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Rosters with active players cannot be deleted — move members first or hide the roster
              from the public page.
            </p>
            <footer className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const nextOrder =
                    rosters.length > 0 ? Math.max(...rosters.map((r) => r.displayOrder)) + 1 : 1;
                  setEditingRoster(null);
                  setRosterDraft({ ...EMPTY_ROSTER_DRAFT, displayOrder: String(nextOrder) });
                  setRosterFormError("");
                  setRosterFormMode("create");
                }}
                className="gap-1.5"
              >
                <Icon name="plus" size={15} />
                <span>New Roster</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setManageRostersOpen(false)}
              >
                Done
              </Button>
            </footer>
          </div>
        ) : (
          <form onSubmit={handleSaveRoster} className="flex flex-col gap-4 py-4">
            <FloatingField
              id="rosterNameInput"
              label="Roster Name"
              placeholder="e.g. Men's Team A, Women's Varsity, Mixed Doubles"
              required
              type="text"
              value={rosterDraft.name}
              onChange={(e) => setRosterDraft((c) => ({ ...c, name: e.target.value }))}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Dropdown
                fullWidth
                id="rosterEligibility"
                label="Eligibility"
                onChange={(val) =>
                  setRosterDraft((c) => ({ ...c, gender: val as RosterGender }))
                }
                options={ROSTER_GENDERS.map((g) => ({
                  value: g,
                  label: g === "Mixed" ? "Mixed (Male & Female)" : `${g} Only`,
                }))}
                size="lg"
                value={rosterDraft.gender}
              />
              <FloatingField
                id="rosterDisplayOrder"
                label="Display Order"
                min={0}
                max={999}
                type="number"
                value={rosterDraft.displayOrder}
                onChange={(e) => setRosterDraft((c) => ({ ...c, displayOrder: e.target.value }))}
              />
            </div>

            <Dropdown
              fullWidth
              id="rosterVisibility"
              label="Visibility"
              onChange={(val) =>
                setRosterDraft((c) => ({ ...c, status: val as RosterStatus }))
              }
              options={ROSTER_STATUSES.map((s) => ({
                value: s,
                label:
                  s === "active"
                    ? "Active — visible on public sport page"
                    : "Inactive — hidden from public sport page",
              }))}
              size="lg"
              value={rosterDraft.status}
            />

            <div className="flex flex-col gap-1">
              <label
                htmlFor="rosterDescInput"
                className="text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Description (optional)
              </label>
              <textarea
                id="rosterDescInput"
                rows={2}
                placeholder="e.g. Primary university squad competing in SLUG tournaments"
                className="w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/12 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-slate-200 dark:focus:ring-slate-200/15"
                value={rosterDraft.description}
                onChange={(e) => setRosterDraft((c) => ({ ...c, description: e.target.value }))}
              />
            </div>

            <footer className="mt-2 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
              <Button
                variant="ghost"
                size="sm"
                type="button"
                disabled={savingRoster}
                onClick={() => {
                  setRosterFormMode("list");
                  setEditingRoster(null);
                  setRosterFormError("");
                }}
              >
                Back
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={savingRoster}>
                {savingRoster
                  ? "Saving..."
                  : rosterFormMode === "edit"
                    ? "Save Changes"
                    : "Create Roster"}
              </Button>
            </footer>
          </form>
        )}
      </Modal>

      {/* Add / Edit Member Modal */}
      <Modal
        isOpen={Boolean(memberModal)}
        onClose={closeMemberModal}
        size="lg"
        ariaLabelledBy="member-editor-title"
        header={
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                {editingMember ? "Roster member" : "New team member"}
              </span>
              <h2
                id="member-editor-title"
                className="mt-0.5 text-xl font-bold text-slate-900 dark:text-slate-100"
              >
                {editingMember ? "Edit Member" : "Add Member"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {editingMember
                  ? "Update squad placement, role, and profile details."
                  : `Search for an active ${sportName} student to add them to a squad.`}
              </p>
            </div>
            <IconButton label="Close member editor" onClick={closeMemberModal}>
              <Icon name="x" size={18} />
            </IconButton>
          </div>
        }
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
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

            <div className="flex items-center gap-2">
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
                form="member-editor-form"
                variant="primary"
                size="sm"
                type="submit"
                disabled={
                  savingMember || resolvingStudentDetails || (!editingMember && !selectedStudent)
                }
              >
                {savingMember ? "Saving..." : editingMember ? "Save Changes" : "Add Member"}
              </Button>
            </div>
          </div>
        }
      >
        <form id="member-editor-form" onSubmit={handleSaveMember} className="flex flex-col gap-6">
          {/* Step 1: Select Registered Student (Add mode before selection) */}
          {!editingMember && !selectedStudent && (
            <div className="flex flex-col gap-3">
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
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/12 sm:h-11 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-slate-200 dark:focus:ring-slate-200/15"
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
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Only students with an active registration for {sportName} can be added to a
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

              <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/40 p-1.5 dark:border-slate-700 dark:bg-slate-800/40">
                {loadingRegistered ? (
                  <p className="px-3 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Loading registered students...
                  </p>
                ) : registeredStudents.length === 0 ? (
                  <p className="px-3 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    No students have an active registration for {sportName} yet. Students must
                    register first before being added to a roster.
                  </p>
                ) : filteredRegisteredStudents.length === 0 ? (
                  <p className="px-3 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    No registered students match &ldquo;{studentSearch.trim()}&rdquo;.
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {filteredRegisteredStudents.map((student) => {
                      const existingRosters =
                        rosterMembershipMap.get(student.indexNo.trim().toUpperCase()) ??
                        new Set<string>();
                      const inSelectedTab = selectedRosterObj
                        ? existingRosters.has(selectedRosterObj.id)
                        : false;
                      return (
                        <li key={student.regId}>
                          <button
                            type="button"
                            disabled={inSelectedTab}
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
                                  {student.gender ? `${student.gender} · ` : ""}
                                  {student.universityEmail}
                                </span>
                              </div>
                            </div>
                            {inSelectedTab ? (
                              <span className="shrink-0 rounded-full bg-slate-200/80 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                                In squad
                              </span>
                            ) : existingRosters.size > 0 ? (
                              <span className="shrink-0 rounded-full bg-primary-50 px-2 py-0.5 text-xs font-semibold text-primary-700 dark:bg-primary-950/60 dark:text-primary-300">
                                {existingRosters.size} squad
                                {existingRosters.size === 1 ? "" : "s"}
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
            </div>
          )}

          {/* Step 2: Verified Identity Strip + Structured Form Sections */}
          {(editingMember || selectedStudent) && (
            <>
              {/* Verified Student Identity Strip */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold ${
                        selectedStudent
                          ? "bg-emerald-600 text-white dark:bg-emerald-500"
                          : "bg-primary-100 text-primary-800 dark:bg-primary-950 dark:text-primary-300"
                      }`}
                    >
                      {getInitials(draft.fullName || draft.linkedIndexNo || "M")}
                    </span>
                    <div className="min-w-0">
                      <strong className="block truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                        {draft.fullName || selectedStudent?.fullName || "Unnamed Member"}
                      </strong>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center rounded-md bg-white px-2 py-0.5 font-mono text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700">
                          {draft.linkedIndexNo || "Unlinked"}
                        </span>
                        {resolvingStudentDetails &&
                        (!editingMember || editingMember.gender === null) ? (
                          <span className="inline-flex items-center rounded-md bg-slate-200/70 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                            Verifying...
                          </span>
                        ) : draft.gender ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-900/60">
                            <Icon name="check" size={12} />
                            <span>{draft.gender}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-900/60">
                            Gender needed
                          </span>
                        )}
                        {selectedStudent && (
                          <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                            Active registration
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {!editingMember && selectedStudent && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        genderRequestSeqRef.current += 1;
                        setSelectedStudent(null);
                        setResolvingStudentDetails(false);
                        setGenderNeedsManualSelect(false);
                        setShowExtraProfile(false);
                        setDraft({ ...EMPTY_DRAFT, rosterId: selectedRosterObj?.id ?? "" });
                        setFormError("");
                      }}
                    >
                      Change
                    </Button>
                  )}
                </div>

                {/* Inline legacy Gender picker only when gender is missing */}
                {!resolvingStudentDetails &&
                  genderNeedsManualSelect &&
                  (!editingMember || editingMember.gender === null) && (
                    <div className="mt-3 border-t border-slate-200/80 pt-3 dark:border-slate-700/80">
                      <Dropdown
                        fullWidth
                        id="rosterGender"
                        label="Gender"
                        onChange={(val) => {
                          const nextGender = val as Gender;
                          setDraft((c) => {
                            const keepRoster =
                              c.rosterId &&
                              rosterById.has(c.rosterId) &&
                              isCompatibleRoster(rosterById.get(c.rosterId)!.gender, nextGender);
                            return {
                              ...c,
                              gender: nextGender,
                              rosterId: keepRoster ? c.rosterId : pickDefaultRosterId(nextGender),
                            };
                          });
                        }}
                        options={GENDERS.map((g) => ({ value: g, label: g }))}
                        placeholder="Select gender"
                        required
                        size="lg"
                        value={draft.gender}
                      />
                      <p className="mt-1 px-1 text-xs text-slate-500 dark:text-slate-400">
                        Not found on the student&apos;s profile — please select once to verify
                        squad eligibility.
                      </p>
                    </div>
                  )}
              </div>

              {/* Section 1: Squad & Role */}
              <section className="flex flex-col gap-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Squad &amp; Role
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <FloatingField
                    id="rosterMemberName"
                    label="Full Name"
                    onChange={(e) => setDraft((c) => ({ ...c, fullName: e.target.value }))}
                    required
                    type="text"
                    value={draft.fullName}
                  />
                  <Dropdown
                    fullWidth
                    id="rosterTargetSelect"
                    label="Squad / Roster"
                    onChange={(val) => setDraft((c) => ({ ...c, rosterId: val }))}
                    options={compatibleRostersForDraft.map((r) => ({
                      value: r.id,
                      label: `${r.name}${r.status === "inactive" ? " (Hidden)" : ""}`,
                    }))}
                    placeholder="Select squad"
                    required
                    size="lg"
                    value={draft.rosterId}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <Dropdown
                    fullWidth
                    id="rosterRole"
                    label="Team Role"
                    onChange={(val) => {
                      const nextRole = val as TeamRole;
                      setDraft((c) => ({
                        ...c,
                        role: nextRole,
                        publicContactEmail: nextRole === "Captain" ? c.publicContactEmail : "",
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
                    onChange={(val) =>
                      setDraft((c) => ({ ...c, status: val as TeamMemberStatus }))
                    }
                    options={TEAM_MEMBER_STATUSES.map((s) => ({
                      value: s,
                      label: s === "active" ? "Active" : "Inactive",
                    }))}
                    size="lg"
                    value={draft.status}
                  />
                </div>

                {leaderConflictWarning && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                    {leaderConflictWarning}
                  </div>
                )}

                <div>
                  <FloatingField
                    id="rosterPosition"
                    label="Position (Optional)"
                    onChange={(e) => setDraft((c) => ({ ...c, position: e.target.value }))}
                    placeholder="e.g. Midfielder, Sprinter — or select below"
                    type="text"
                    value={draft.position}
                    action={
                      draft.position ? (
                        <button
                          type="button"
                          aria-label="Clear position"
                          onClick={() => setDraft((c) => ({ ...c, position: "" }))}
                          className="grid size-8 cursor-pointer place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                        >
                          <Icon name="x" size={14} />
                        </button>
                      ) : undefined
                    }
                  />
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="mr-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      Quick select:
                    </span>
                    {getPositionPresets(sportId).map((preset) => {
                      const isSelected =
                        draft.position.trim().toLowerCase() === preset.toLowerCase();
                      return (
                        <button
                          key={preset}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() =>
                            setDraft((c) => ({
                              ...c,
                              position:
                                c.position.trim().toLowerCase() === preset.toLowerCase()
                                  ? ""
                                  : preset,
                            }))
                          }
                          className={`inline-flex min-h-8 pointer-coarse:min-h-10 cursor-pointer items-center rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/30 ${
                            isSelected
                              ? "border-primary-700 bg-primary-50 text-primary-800 dark:border-primary-500 dark:bg-primary-950/60 dark:text-primary-300"
                              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-slate-600"
                          }`}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Section 2: Academic & Contact */}
              <section className="flex flex-col gap-4 border-t border-slate-100 pt-5 dark:border-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Academic &amp; Contact
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1.65fr_1fr]">
                  <Dropdown
                    fullWidth
                    id="rosterFaculty"
                    label="Faculty"
                    onChange={(val) => setDraft((c) => ({ ...c, faculty: val }))}
                    options={[
                      { value: "", label: "Not specified" },
                      ...SUSL_FACULTIES.map((f) => ({ value: f, label: f })),
                      ...(draft.faculty &&
                      !(SUSL_FACULTIES as readonly string[]).includes(draft.faculty)
                        ? [{ value: draft.faculty, label: draft.faculty }]
                        : []),
                    ]}
                    size="lg"
                    value={draft.faculty}
                  />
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
                </div>

                <div
                  className={`grid grid-cols-1 gap-4 ${
                    draft.role === "Captain" ? "sm:grid-cols-2" : ""
                  }`}
                >
                  <FloatingField
                    helper="Visible to admins only"
                    id="rosterContact"
                    label="Private Contact Number"
                    onChange={(e) => setDraft((c) => ({ ...c, contactNumber: e.target.value }))}
                    placeholder="e.g. 0771234567"
                    type="tel"
                    value={draft.contactNumber}
                  />
                  {draft.role === "Captain" && (
                    <FloatingField
                      helper="Displayed publicly on the team page"
                      id="rosterPublicEmail"
                      label="Public Contact Email"
                      onChange={(e) =>
                        setDraft((c) => ({ ...c, publicContactEmail: e.target.value }))
                      }
                      placeholder="captain@example.com"
                      type="email"
                      value={draft.publicContactEmail}
                    />
                  )}
                </div>
              </section>

              {/* Section 3: Collapsible Public Profile Details */}
              <section className="border-t border-slate-100 pt-5 dark:border-slate-800">
                <button
                  type="button"
                  aria-expanded={showExtraProfile}
                  onClick={() => setShowExtraProfile((open) => !open)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-left transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/30 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-slate-700"
                >
                  <div>
                    <span className="block text-xs font-bold text-slate-800 dark:text-slate-100">
                      Public Profile Details
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      Optional · Appearances, dominant side, bio
                    </span>
                  </div>
                  <Icon
                    name="chevron"
                    size={16}
                    className={`shrink-0 text-slate-500 transition-transform duration-150 dark:text-slate-400 ${
                      showExtraProfile ? "-rotate-90" : "rotate-90"
                    }`}
                  />
                </button>

                {showExtraProfile && (
                  <div className="mt-4 flex flex-col gap-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FloatingField
                        id="rosterAppearances"
                        label="Appearances"
                        min={0}
                        max={500}
                        onChange={(e) =>
                          setDraft((c) => ({ ...c, appearances: e.target.value }))
                        }
                        placeholder="Optional"
                        type="number"
                        value={draft.appearances}
                      />
                      <FloatingField
                        id="rosterPreferred"
                        label="Preferred Foot / Hand"
                        onChange={(e) =>
                          setDraft((c) => ({ ...c, preferredFoot: e.target.value }))
                        }
                        placeholder="e.g. Right"
                        type="text"
                        value={draft.preferredFoot}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="rosterBio"
                        className="text-xs font-semibold text-slate-600 dark:text-slate-400"
                      >
                        Public Player Bio
                      </label>
                      <textarea
                        id="rosterBio"
                        rows={3}
                        placeholder="Short highlight or role summary shown on the public team page"
                        className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/12 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-slate-200 dark:focus:ring-slate-200/15"
                        onChange={(e) => setDraft((c) => ({ ...c, bio: e.target.value }))}
                        value={draft.bio}
                      />
                    </div>
                  </div>
                )}
              </section>
            </>
          )}

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-300"
            >
              {formError}
            </div>
          )}
        </form>
      </Modal>

      {/* Delete Roster Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(pendingDeleteRoster)}
        title={`Delete "${pendingDeleteRoster?.name ?? ""}"?`}
        description="This permanently removes the empty roster from this sport. Any archived season snapshots will remain safe in Team History."
        confirmLabel="Delete Roster"
        loading={deletingRoster}
        onCancel={() => setPendingDeleteRoster(null)}
        onConfirm={() => void handleConfirmDeleteRoster()}
      />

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
            <h2
              id="remove-member-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100"
            >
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
            <h2
              id="save-history-title"
              className="text-xl font-bold text-slate-900 dark:text-slate-100"
            >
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
          <Dropdown
            fullWidth
            id="archiveRosterSelect"
            label="Squad / Roster to Archive"
            onChange={(val) => {
              setArchiveRosterId(val);
              setSaveHistoryError("");
            }}
            options={rosters.map((r) => ({
              value: r.id,
              label: `${r.name} (${memberCountByRoster.get(r.id)?.active ?? 0} active)`,
            }))}
            required
            size="lg"
            value={archiveRosterId}
          />

          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/40">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Sport:</span>
              <strong className="font-bold text-slate-900 dark:text-slate-100">{sportName}</strong>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Selected Squad:</span>
              <strong className="font-bold text-primary-700 dark:text-primary-400">
                {rosterById.get(archiveRosterId)?.name ?? "—"} (
                {memberCountByRoster.get(archiveRosterId)?.active ?? 0} active)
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
                const isAlreadySaved = teamHistory.some(
                  (h) => h.year === yr && h.rosterId === archiveRosterId
                );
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
              Once archived, this squad&apos;s season snapshot is locked and cannot be edited or
              overwritten. Other squads for the same season can still be archived separately.
            </p>
            <label className="mt-3 flex cursor-pointer items-center gap-2 border-t border-amber-200/60 pt-2 font-semibold dark:border-amber-900/60">
              <input
                type="checkbox"
                checked={confirmedImmutable}
                onChange={(e) => setConfirmedImmutable(e.target.checked)}
                className="h-4 w-4 rounded border-amber-400 text-primary-700 focus:ring-primary-700"
              />
              <span>
                I confirm archiving {rosterById.get(archiveRosterId)?.name ?? "this squad"} for{" "}
                {historyYearInput}
              </span>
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
              disabled={!confirmedImmutable || savingHistory || !archiveRosterId}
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
            <h2
              id="history-modal-title"
              className="text-xl font-bold text-slate-900 dark:text-slate-100"
            >
              {selectedHistoricalTeam
                ? `${selectedHistoricalTeam.rosterName ?? "Full Squad"} · ${selectedHistoricalTeam.year}`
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
              <div className="flex flex-col gap-3 rounded-xl border border-primary-200/70 bg-primary-50/50 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-primary-900/50 dark:bg-primary-950/30">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-xs font-bold text-primary-900 dark:text-primary-200">
                      Season {selectedHistoricalTeam.year} ·{" "}
                      {selectedHistoricalTeam.rosterName ?? "Full Squad (Legacy)"} ·{" "}
                      {selectedHistoricalTeam.memberCount} Members
                    </strong>
                    {selectedHistoricalTeam.gender && (
                      <StatusPill tone={getRosterGenderTone(selectedHistoricalTeam.gender)} size="sm">
                        {selectedHistoricalTeam.gender}
                      </StatusPill>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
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
                      {[member.position, member.faculty].filter(Boolean).join(" · ") || "—"}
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
                        <td className="px-4 py-3">{member.position || "—"}</td>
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
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        Season {record.year}
                      </strong>
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {record.rosterName ?? "Full Squad (Legacy)"}
                      </span>
                      {record.gender && (
                        <StatusPill tone={getRosterGenderTone(record.gender)} size="sm">
                          {record.gender}
                        </StatusPill>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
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
              description={`Archive an active ${sportName} squad to preserve this season's team list.`}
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
            <h2
              id="export-pdf-title"
              className="text-xl font-bold text-slate-900 dark:text-slate-100"
            >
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

        <div className="flex flex-col gap-4 py-4">
          <Dropdown
            fullWidth
            id="exportScopeSelect"
            label="Squad Scope"
            onChange={(val) => {
              setExportScope(val);
              setExportError("");
            }}
            options={[
              { value: "all", label: `All Active Squads (${activeMembers.length} active)` },
              ...rosters.map((r) => ({
                value: r.id,
                label: `${r.name} (${memberCountByRoster.get(r.id)?.active ?? 0} active)`,
              })),
            ]}
            size="lg"
            value={exportScope}
          />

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
              className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
            >
              {exportError}
            </div>
          )}

          <footer className="mt-2 flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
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
              disabled={
                Object.values(selectedColumns).filter(Boolean).length === 0 ||
                exportMembers.length === 0 ||
                exportingPdf
              }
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
