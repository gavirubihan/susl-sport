"use client";

import { useState, useEffect, useRef, useCallback, type FormEvent, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ProfileNav from "@/components/layout/ProfileNav";
import StudentAvatar from "@/components/ui/StudentAvatar";
import FloatingField from "@/components/ui/FloatingField";
import Dropdown from "@/components/ui/Dropdown";
import Button from "@/components/ui/Button";
import StatusPill from "@/components/ui/StatusPill";
import EmptyState from "@/components/ui/EmptyState";
import { ProfilePageSkeleton } from "@/components/ui/Skeleton";
import Modal from "@/components/ui/Modal";
import Icon from "@/components/icons/Icon";
import SportLogo from "@/components/icons/SportLogo";
import { useAuth } from "@/hooks/useAuth";
import { changePassword, getMyProfile, updateMyProfile } from "@/lib/services/studentProfile";
import { cancelMyRegistration, listMyRegistrations } from "@/lib/services/registrations";
import { uploadImage } from "@/lib/services/cloudinary";
import { getSportCounts, type SportCounts } from "@/lib/services/sportsAdmin";
import { formatIsoDate } from "@/lib/utils/sportIcon";
import { PHONE_9_DIGIT_REGEX, SUSL_FACULTIES, type StudentProfile } from "@/lib/contracts/auth";
import type { StudentRegistrationItem } from "@/lib/contracts/registrations";
import type { PublicSportListItem } from "@/lib/contracts/sports";

interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
}

function meetsPasswordPolicy(password: string): boolean {
  if (password.length < 8 || password.length > 128) return false;
  let classes = 0;
  if (/[A-Z]/.test(password)) classes += 1;
  if (/[a-z]/.test(password)) classes += 1;
  if (/\d/.test(password)) classes += 1;
  if (/[^A-Za-z0-9]/.test(password)) classes += 1;
  return classes >= 3;
}

function formatStatusLabel(status: StudentRegistrationItem["status"]): string {
  if (status === "active") return "Active";
  if (status === "waitlisted") return "Waitlisted";
  return "Cancelled";
}

function formatSlugTitle(slug: string): string {
  return slug
    .split("-")
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : ""))
    .join(" ");
}

export default function ProfilePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const {
    loading: authLoading,
    isAuthenticated,
    isSuperAdmin,
    isSportAdmin,
    sportIds,
    logout,
    logoutAll,
  } = useAuth();

  const [activeTab, setActiveTab] = useState("Profile Details");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (tabParam === "manage" && isSportAdmin) {
      setActiveTab("Manage Sport");
    } else if (tabParam === "registrations") {
      setActiveTab("Registered Sports");
    }
  }, [isSportAdmin]);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [registrations, setRegistrations] = useState<StudentRegistrationItem[]>([]);
  const [allSports, setAllSports] = useState<PublicSportListItem[]>([]);
  const [adminCounts, setAdminCounts] = useState<Record<string, SportCounts>>({});

  const [dataLoading, setDataLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Editable contact form state
  const [otherEmail, setOtherEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [faculty, setFaculty] = useState("");
  const [department, setDepartment] = useState("");
  const [academicYear, setAcademicYear] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState("");
  const [saveError, setSaveError] = useState("");

  // Photo upload state
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");

  // Registration cancellation state
  const [cancellingSportId, setCancellingSportId] = useState<string | null>(null);
  const [regError, setRegError] = useState("");

  // Password modal state
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  // Logout all devices state
  const [revokingAll, setRevokingAll] = useState(false);

  const hydrateForm = (p: StudentProfile) => {
    setOtherEmail(p.otherEmail ?? "");
    setPhone(p.phone ?? "");
    setFaculty(p.faculty ?? "");
    setDepartment(p.department ?? "");
    setAcademicYear(p.academicYear ?? "");
  };

  const loadStudentData = useCallback(async () => {
    setDataLoading(true);
    setLoadError("");
    try {
      const [studentProfile, myRegs, sportsRes] = await Promise.all([
        getMyProfile(),
        listMyRegistrations(),
        fetch("/api/sports?sort=popularity")
          .then((r) => r.json().catch(() => null) as Promise<ApiEnvelope<PublicSportListItem[]> | null>)
          .catch(() => null),
      ]);

      setProfile(studentProfile);
      hydrateForm(studentProfile);
      setRegistrations(myRegs);
      if (sportsRes?.ok && Array.isArray(sportsRes.data)) {
        setAllSports(sportsRes.data);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load your profile.");
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      router.replace("/login?next=/profile");
      return;
    }
    if (isSuperAdmin) {
      setDataLoading(false);
      return;
    }
    void loadStudentData();
  }, [authLoading, isAuthenticated, isSuperAdmin, router, loadStudentData]);

  useEffect(() => {
    if (!isSportAdmin || sportIds.length === 0) return;
    let mounted = true;
    Promise.all(
      sportIds.map(async (slug) => {
        try {
          const counts = await getSportCounts(slug);
          return [slug, counts] as const;
        } catch {
          return [slug, { registrationsCount: 0, teamMembersCount: 0 }] as const;
        }
      })
    ).then((entries) => {
      if (!mounted) return;
      setAdminCounts(Object.fromEntries(entries));
    });
    return () => {
      mounted = false;
    };
  }, [isSportAdmin, sportIds]);

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setSaveError("");
    setSaveSuccess("");

    const trimmedPhone = phone.replace(/[\s-]/g, "");
    if (!PHONE_9_DIGIT_REGEX.test(trimmedPhone)) {
      setSaveError("Mobile number must be exactly 9 digits (e.g. 771234567).");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateMyProfile({
        otherEmail: otherEmail.trim() || null,
        phone: trimmedPhone,
        faculty: faculty.trim() || null,
        department: department.trim() || null,
        academicYear: academicYear.trim() || null,
      });
      setProfile(updated);
      hydrateForm(updated);
      setSaveSuccess("Changes saved successfully.");
      window.setTimeout(() => setSaveSuccess(""), 3000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save profile changes.");
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadingPhoto(true);
    setPhotoError("");
    try {
      const uploaded = await uploadImage(file, "profile-photo");
      const updated = await updateMyProfile({ photoURL: uploaded.url });
      setProfile(updated);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "Failed to upload profile photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCancelRegistration = async (sportId: string) => {
    setCancellingSportId(sportId);
    setRegError("");
    try {
      await cancelMyRegistration(sportId);
      setRegistrations((current) =>
        current.map((reg) =>
          reg.sportId === sportId
            ? { ...reg, status: "cancelled", cancelledAt: new Date().toISOString() }
            : reg
        )
      );
    } catch (err) {
      setRegError(err instanceof Error ? err.message : "Failed to cancel registration.");
    } finally {
      setCancellingSportId(null);
    }
  };

  const handleChangePasswordSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (!currentPassword) {
      setPasswordError("Please enter your current password.");
      return;
    }
    if (!meetsPasswordPolicy(newPassword)) {
      setPasswordError(
        "New password must be at least 8 characters and include at least 3 of: uppercase, lowercase, digit, symbol."
      );
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setChangingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setPasswordSuccess("Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      window.setTimeout(() => {
        setPasswordModalOpen(false);
        setPasswordSuccess("");
      }, 1400);
    } catch (err) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      if (code === "auth/wrong-password" || code === "auth/invalid-credential") {
        setPasswordError("Your current password is incorrect.");
      } else {
        setPasswordError(err instanceof Error ? err.message : "Failed to change password.");
      }
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLogoutAllDevices = async () => {
    setRevokingAll(true);
    try {
      await logoutAll();
      router.push("/login");
    } finally {
      setRevokingAll(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    router.push("/login");
  };

  if (authLoading || (isAuthenticated && !isSuperAdmin && dataLoading)) {
    return (
      <div className="min-h-dvh bg-slate-50/60 pb-20 dark:bg-slate-950">
        <ProfileNav loadingUser onLogout={handleSignOut} />
        <main id="main" tabIndex={-1} className="page-container py-8 focus:outline-none sm:py-12">
          <ProfilePageSkeleton />
        </main>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (isSuperAdmin) {
    return (
      <div className="min-h-dvh bg-slate-50/60 pb-20 dark:bg-slate-950">
        <ProfileNav userName="Super Admin" onLogout={handleSignOut} />
        <main className="mx-auto w-[min(720px,calc(100%-32px))] py-20">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
              <Icon name="shield" size={28} />
            </span>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
              Signed in as Super Admin
            </h1>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Super Admin accounts do not have a student profile. Continue to the administration
              dashboard to manage sports, assignments, and registrations.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/admin">
                <Button variant="primary">Open Super Admin Dashboard</Button>
              </Link>
              <Button variant="ghost" onClick={handleSignOut}>
                Sign Out
              </Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div className="min-h-dvh bg-slate-50/60 pb-20 dark:bg-slate-950">
        <ProfileNav userName="Student" onLogout={handleSignOut} />
        <main className="mx-auto w-[min(720px,calc(100%-32px))] py-20">
          <EmptyState
            icon="shield"
            title="Could not load profile"
            description={loadError || "Your student profile could not be retrieved."}
            action={
              <Button variant="primary" size="sm" onClick={() => void loadStudentData()}>
                Retry
              </Button>
            }
          />
        </main>
      </div>
    );
  }

  const tabs = ["Profile Details", "Registered Sports", ...(isSportAdmin ? ["Manage Sport"] : [])];
  const activeSportSlugs = new Set(
    registrations.filter((r) => r.status === "active").map((r) => r.sportId)
  );
  const exploreSports = allSports.filter((s) => !activeSportSlugs.has(s.slug)).slice(0, 3);
  const sportNameBySlug = new Map(allSports.map((s) => [s.slug, s.name]));
  const sportLogoBySlug = new Map(allSports.map((s) => [s.slug, s.logoUrl]));

  return (
    <div className="min-h-dvh bg-slate-50/60 pb-20 transition-colors dark:bg-slate-950">
      <ProfileNav
        activeTab={activeTab}
        isSportAdmin={isSportAdmin}
        onLogout={handleSignOut}
        onSelectTab={setActiveTab}
        photoURL={profile.photoURL}
        sportIds={sportIds}
        userName={profile.fullName}
      />

      <main className="page-container">
        {/* Profile Header Identity */}
        <section className="my-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row sm:items-center">
            <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
              <div className="flex flex-col items-center gap-2">
                <StudentAvatar name={profile.fullName} photoURL={profile.photoURL} size="large" />
                <input
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handlePhotoChange(e)}
                  ref={fileInputRef}
                  type="file"
                />
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="cursor-pointer text-xs font-semibold text-primary-700 hover:underline disabled:opacity-50 dark:text-primary-400"
                >
                  {uploadingPhoto ? "Uploading..." : "Change photo"}
                </button>
                {photoError && (
                  <span className="max-w-[160px] text-center text-xs font-medium text-red-600 dark:text-red-400">
                    {photoError}
                  </span>
                )}
              </div>
              <div className="text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
                  <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-slate-100">
                    {profile.fullName}
                  </h1>
                  {isSportAdmin && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700 dark:border-primary-900 dark:bg-primary-950 dark:text-primary-300">
                      <Icon name="shield" size={13} />
                      <span>Sport Admin</span>
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {profile.indexNo} · {profile.faculty || "Sabaragamuwa University"}
                </p>
              </div>
            </div>

            {isSportAdmin && sportIds.length > 0 && activeTab !== "Manage Sport" && (
              <div className="flex shrink-0 items-center justify-center sm:justify-end">
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => setActiveTab("Manage Sport")}
                  className="gap-2"
                >
                  <Icon name="shield" size={16} />
                  <span>Manage Sport</span>
                  {sportIds.length > 1 && (
                    <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-xs font-bold leading-none text-white">
                      {sportIds.length}
                    </span>
                  )}
                  <Icon name="arrow" size={16} />
                </Button>
              </div>
            )}
          </div>
        </section>

        {/* Profile Navigation Tabs */}
        <div
          className="flex gap-2 overflow-x-auto border-b border-slate-200 dark:border-slate-800"
          role="tablist"
          aria-label="Profile sections"
        >
          {tabs.map((tab) => (
            <button
              className={`inline-flex cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 px-5 py-3 text-xs font-bold transition-all ${
                activeTab === tab
                  ? "border-primary-700 text-primary-700 dark:border-primary-400 dark:text-primary-400"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
              key={tab}
              onClick={() => setActiveTab(tab)}
              type="button"
            >
              <span>{tab}</span>
              {tab === "Manage Sport" && (
                <span className="rounded-full bg-primary-100 px-1.5 py-0.5 text-xs font-bold leading-none text-primary-800 dark:bg-primary-950 dark:text-primary-300">
                  {sportIds.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab Panels */}
        <section className="py-8" role="tabpanel">
          {/* TAB 1: PROFILE DETAILS */}
          {activeTab === "Profile Details" && (
            <div className="flex flex-col gap-8">
              {saveSuccess && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                  {saveSuccess}
                </div>
              )}

              {saveError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                >
                  {saveError}
                </div>
              )}

              {/* Card 1: University Identity */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-6 flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      University Identity
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Verified from university student records.
                    </p>
                  </div>
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <Icon name="shield" size={14} />
                    <span>Read-only</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <FloatingField
                    disabled
                    id="profileFullName"
                    label="Full Name"
                    onChange={() => {}}
                    type="text"
                    value={profile.fullName}
                  />
                  <FloatingField
                    disabled
                    id="profileIndexNumber"
                    label="Index Number"
                    onChange={() => {}}
                    type="text"
                    value={profile.indexNo}
                  />
                  <FloatingField
                    disabled
                    id="profileDob"
                    label="Date of Birth"
                    onChange={() => {}}
                    type="text"
                    value={profile.dob ?? ""}
                  />
                  <FloatingField
                    disabled
                    id="profileGender"
                    label="Gender"
                    onChange={() => {}}
                    type="text"
                    value={profile.gender}
                  />
                  <FloatingField
                    className="sm:col-span-2"
                    disabled
                    id="profileUniversityEmail"
                    label="University Email"
                    onChange={() => {}}
                    type="email"
                    value={profile.universityEmail}
                  />
                </div>
              </div>

              {/* Card 2: Contact & Academic Information */}
              <form
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900"
                onSubmit={handleSaveProfile}
              >
                <div className="mb-6 flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Contact &amp; Academic Information
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Keep your backup contact and faculty details up to date.
                    </p>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Editable</span>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <FloatingField
                    id="profileOtherEmail"
                    label="Personal Email (Optional)"
                    onChange={(e) => setOtherEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    type="email"
                    value={otherEmail}
                  />
                  <FloatingField
                    id="profilePhone"
                    label="Mobile Number"
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 9))}
                    prefix="+94"
                    required
                    type="tel"
                    value={phone}
                  />
                  <Dropdown
                    fullWidth
                    id="profileFaculty"
                    label="Faculty"
                    onChange={(val) => setFaculty(val)}
                    options={[
                      ...(faculty &&
                      !(SUSL_FACULTIES as readonly string[]).includes(faculty)
                        ? [{ value: faculty, label: faculty }]
                        : []),
                      ...SUSL_FACULTIES.map((f) => ({ value: f, label: f })),
                    ]}
                    placeholder="Select your faculty"
                    size="lg"
                    value={faculty}
                  />
                  <FloatingField
                    id="profileDepartment"
                    label="Department"
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Computing & Information Systems"
                    type="text"
                    value={department}
                  />
                  <FloatingField
                    id="profileAcademicYear"
                    label="Academic Year"
                    onChange={(e) => setAcademicYear(e.target.value)}
                    placeholder="e.g. 2nd Year"
                    type="text"
                    value={academicYear}
                  />
                </div>

                <div className="mt-8 flex justify-end">
                  <Button variant="primary" type="submit" disabled={saving}>
                    {saving ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>

              {/* Card 3: Security */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-6 flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Security &amp; Password
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Manage your password and active sessions.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <strong className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Change account password
                    </strong>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      We recommend updating your password once per semester.
                    </p>
                  </div>
                  <Button variant="ghost" onClick={() => setPasswordModalOpen(true)}>
                    Change Password
                  </Button>
                </div>

                <div className="my-5 border-t border-slate-100 dark:border-slate-800" />

                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <strong className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Log out all devices
                    </strong>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Revokes your active session tokens across all browsers and phones.
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    disabled={revokingAll}
                    onClick={() => void handleLogoutAllDevices()}
                  >
                    {revokingAll ? "Logging out..." : "Log Out All Devices"}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: REGISTERED SPORTS */}
          {activeTab === "Registered Sports" && (
            <div className="flex flex-col gap-8">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-6 flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      My Registrations
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Sports you have registered for this academic year.
                    </p>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    <strong className="font-semibold text-slate-700 dark:text-slate-200">
                      {registrations.filter((sport) => sport.status === "active").length}
                    </strong>{" "}
                    active
                  </span>
                </div>

                {regError && (
                  <div
                    role="alert"
                    className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                  >
                    {regError}
                  </div>
                )}

                {registrations.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {registrations.map((reg) => (
                      <div
                        className="flex flex-col justify-between rounded-xl border border-slate-200 p-5 shadow-xs transition-all dark:border-slate-700 dark:bg-slate-800/40"
                        key={reg.regId}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <SportLogo
                              logoUrl={sportLogoBySlug.get(reg.sportId)}
                              name={reg.sportName || formatSlugTitle(reg.sportId)}
                              size="md"
                              slug={reg.sportId}
                              variant="tile"
                            />
                            <div>
                              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                                {reg.sportName || formatSlugTitle(reg.sportId)}
                              </h3>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                Registered {formatIsoDate(reg.registeredAt)}
                              </p>
                            </div>
                          </div>
                          <StatusPill
                            tone={
                              reg.status === "active"
                                ? "success"
                                : reg.status === "waitlisted"
                                ? "warning"
                                : "danger"
                            }
                          >
                            {formatStatusLabel(reg.status)}
                          </StatusPill>
                        </div>

                        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-700/60">
                          <Link
                            className="text-xs font-semibold text-primary-700 hover:underline dark:text-primary-400"
                            href={`/sports/${reg.sportId}`}
                          >
                            View sport page
                          </Link>
                          {reg.status === "active" && (
                            <button
                              className="cursor-pointer text-xs text-slate-400 hover:text-red-600 hover:underline disabled:opacity-50 dark:hover:text-red-400"
                              disabled={cancellingSportId === reg.sportId}
                              onClick={() => void handleCancelRegistration(reg.sportId)}
                              type="button"
                            >
                              {cancellingSportId === reg.sportId
                                ? "Cancelling..."
                                : "Cancel registration"}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon="trophy"
                    title="You haven't registered for any sport yet"
                    description="Explore university sports and find the right team or activity for you."
                    action={
                      <Link href="/sports">
                        <Button variant="primary" size="sm">
                          Browse Sports
                        </Button>
                      </Link>
                    }
                  />
                )}
              </div>

              {/* Explore More Sports */}
              {exploreSports.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                        Explore More Sports
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Discover another way to get active at the university.
                      </p>
                    </div>
                    <Link href="/sports">
                      <Button variant="ghost" size="sm" className="gap-2">
                        <span>View all sports</span>
                        <Icon name="arrow" size={14} />
                      </Button>
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {exploreSports.map((sport) => (
                      <article
                        className="flex items-center justify-between rounded-xl border border-slate-200 p-4 transition-all hover:border-primary-300 dark:border-slate-700"
                        key={sport.slug}
                      >
                        <div className="flex items-center gap-3">
                          <SportLogo
                            logoUrl={sport.logoUrl}
                            name={sport.name}
                            size="sm"
                            slug={sport.slug}
                            variant="tile"
                          />
                          <div>
                            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              {sport.name}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {sport.memberCount} registered
                            </p>
                          </div>
                        </div>
                        <Link href={`/sports/${sport.slug}`}>
                          <Button variant="ghost" size="sm">
                            View
                          </Button>
                        </Link>
                      </article>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: MANAGE SPORT */}
          {activeTab === "Manage Sport" && isSportAdmin && (
            <div className="flex flex-col gap-6">
              <div className="mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                  Administration
                </span>
                <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                  Sports You Administer
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  You have been assigned administrator privileges for the following university
                  sports:
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                {sportIds.map((slug) => {
                  const counts = adminCounts[slug];
                  const displayName = sportNameBySlug.get(slug) ?? formatSlugTitle(slug);
                  return (
                    <article
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all hover:border-primary-300 dark:border-slate-800 dark:bg-slate-900"
                      key={slug}
                    >
                      <div>
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3.5">
                            <SportLogo
                              logoUrl={sportLogoBySlug.get(slug)}
                              name={displayName}
                              size="md"
                              slug={slug}
                              variant="tile"
                            />
                            <div>
                              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                                {displayName}
                              </h3>
                              <span className="text-xs text-slate-500 dark:text-slate-400">Sport Administrator</span>
                            </div>
                          </div>
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                            Active Admin
                          </span>
                        </div>

                        <div className="my-6 grid grid-cols-2 gap-3 border-y border-slate-100 py-4 text-center dark:border-slate-800">
                          <div>
                            <strong className="block text-base font-extrabold text-slate-900 dark:text-slate-100">
                              {counts ? counts.registrationsCount : "—"}
                            </strong>
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              Active registrations
                            </span>
                          </div>
                          <div>
                            <strong className="block text-base font-extrabold text-slate-900 dark:text-slate-100">
                              {counts ? counts.teamMembersCount : "—"}
                            </strong>
                            <span className="text-xs text-slate-500 dark:text-slate-400">Squad members</span>
                          </div>
                        </div>
                      </div>

                      <Button
                        variant="primary"
                        onClick={() => router.push(`/admin/${slug}`)}
                        className="w-full justify-center"
                      >
                        <span>Open Dashboard</span>
                        <Icon name="arrow" size={16} />
                      </Button>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Change Password Modal */}
      <Modal
        isOpen={passwordModalOpen}
        onClose={() => {
          setPasswordModalOpen(false);
          setPasswordError("");
          setPasswordSuccess("");
        }}
        size="md"
        ariaLabelledBy="change-password-title"
      >
        <div>
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <h2
              id="change-password-title"
              className="text-base font-bold text-slate-900 dark:text-slate-100"
            >
              Change Password
            </h2>
            <button
              aria-label="Close modal"
              className="grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              onClick={() => setPasswordModalOpen(false)}
              type="button"
            >
              <Icon name="x" size={18} />
            </button>
          </div>

          {passwordSuccess && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
              {passwordSuccess}
            </div>
          )}

          {passwordError && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
            >
              {passwordError}
            </div>
          )}

          <form className="flex flex-col gap-4" onSubmit={handleChangePasswordSubmit}>
            <FloatingField
              autoComplete="current-password"
              id="currentPassword"
              label="Current Password"
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              type="password"
              value={currentPassword}
            />
            <FloatingField
              autoComplete="new-password"
              helper="Min 8 chars with 3 of: uppercase, lowercase, number, symbol"
              id="newPassword"
              label="New Password"
              onChange={(e) => setNewPassword(e.target.value)}
              required
              type="password"
              value={newPassword}
            />
            <FloatingField
              autoComplete="new-password"
              id="confirmNewPassword"
              label="Confirm New Password"
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              required
              type="password"
              value={confirmNewPassword}
            />

            <div className="mt-2 flex justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                type="button"
                onClick={() => setPasswordModalOpen(false)}
              >
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={changingPassword}>
                {changingPassword ? "Updating..." : "Update Password"}
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
