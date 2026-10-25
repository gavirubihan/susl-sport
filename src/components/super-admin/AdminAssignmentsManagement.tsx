"use client";

import { useState, type FormEvent } from "react";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import StatusPill from "../ui/StatusPill";
import Icon from "../icons/Icon";
import type { AdminAssignment } from "../../types/admin";

export default function AdminAssignmentsManagement() {
  const users = [
    { name: "Madhavi Senanayake", email: "madhavi.s@staff.sab.ac.lk" },
    { name: "Thilina Dissanayake", email: "thilina.d@staff.sab.ac.lk" },
    { name: "Piumi Herath", email: "piumi.h@staff.sab.ac.lk" },
    { name: "Suresh Rathnayake", email: "suresh.r@staff.sab.ac.lk" },
  ];
  const availableSports = ["Football", "Basketball", "Badminton", "Athletics", "Swimming", "Cricket"];
  const [assignments, setAssignments] = useState<AdminAssignment[]>([
    { id: 1, name: "Kasun Perera", email: "kasun.p@staff.sab.ac.lk", sports: ["Football", "Badminton"], assignedDate: "2025-01-12", status: "Active" },
    { id: 2, name: "Shanika Silva", email: "shanika.s@staff.sab.ac.lk", sports: ["Basketball"], assignedDate: "2025-02-03", status: "Active" },
    { id: 3, name: "Dinesh Jayawardena", email: "dinesh.j@staff.sab.ac.lk", sports: ["Athletics"], assignedDate: "2024-11-18", status: "Active" },
    { id: 4, name: "Ruwan Fernando", email: "ruwan.f@staff.sab.ac.lk", sports: ["Cricket"], assignedDate: "2025-03-08", status: "Active" },
  ]);

  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState<(typeof users)[number] | null>(null);
  const [selectedSports, setSelectedSports] = useState<string[]>([]);
  const [sportsMenuOpen, setSportsMenuOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<AdminAssignment | null>(null);
  const [revokeSport, setRevokeSport] = useState("");

  const matchingUsers = users.filter((user) =>
    `${user.name} ${user.email}`.toLowerCase().includes(userQuery.toLowerCase()),
  );

  const closeAssignModal = () => {
    setAssignModalOpen(false);
    setUserQuery("");
    setSelectedUser(null);
    setSelectedSports([]);
    setSportsMenuOpen(false);
  };

  const assignAdmin = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedUser || !selectedSports.length) return;
    setAssignments((current) => [
      ...current,
      {
        id: Date.now(),
        ...selectedUser,
        sports: selectedSports,
        assignedDate: new Date().toISOString().split("T")[0],
        status: "Active",
      },
    ]);
    closeAssignModal();
  };

  const openRevoke = (assignment: AdminAssignment) => {
    setRevokeTarget(assignment);
    setRevokeSport(assignment.sports[0]);
  };

  const confirmRevoke = () => {
    if (!revokeTarget || !revokeSport) return;
    setAssignments((current) =>
      current
        .map((assignment) =>
          assignment.id === revokeTarget.id
            ? { ...assignment, sports: assignment.sports.filter((sport) => sport !== revokeSport) }
            : assignment,
        )
        .filter((assignment) => assignment.sports.length),
    );
    setRevokeTarget(null);
    setRevokeSport("");
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
            University Sports Center
          </span>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Admin Assignments
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Control which administrators can manage each university sport.
          </p>
        </div>
        <Button variant="primary" onClick={() => setAssignModalOpen(true)} size="sm" className="gap-2 self-start sm:self-end">
          <Icon name="plus" size={17} />
          <span>Assign New Admin</span>
        </Button>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-850">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1 border-b border-slate-100 bg-slate-50/60 px-4 sm:px-6 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
          <span>
            <strong className="text-slate-900 dark:text-slate-100">{assignments.length}</strong> assigned
            administrators
          </span>
          <span>
            {assignments.reduce((count, assignment) => count + assignment.sports.length, 0)} active
            sport assignments
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[620px]">
            <thead className="border-b border-slate-100 bg-slate-50/30 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/20">
              <tr>
                <th className="px-6 py-3.5">Admin Name / Email</th>
                <th className="px-6 py-3.5">Assigned Sport(s)</th>
                <th className="px-6 py-3.5">Assigned Date</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {assignments.map((assignment) => (
                <tr key={assignment.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="px-6 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-primary-50 text-[11px] font-bold text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                        {assignment.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
                      </span>
                      <div>
                        <strong className="block font-bold text-slate-900 dark:text-slate-100">
                          {assignment.name}
                        </strong>
                        <small className="text-[11px] text-slate-400">{assignment.email}</small>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      {assignment.sports.map((sport) => (
                        <span
                          key={sport}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {sport}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-3.5 text-slate-500 dark:text-slate-400">
                    {new Date(`${assignment.assignedDate}T00:00:00`).toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  <td className="px-6 py-3.5">
                    <StatusPill tone={assignment.status === "Active" ? "success" : "neutral"} size="sm">
                      {assignment.status}
                    </StatusPill>
                  </td>
                  <td className="px-6 py-3.5 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openRevoke(assignment)}
                      className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <Icon name="trash" size={14} /> Revoke
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Assign Modal */}
      <Modal
        isOpen={assignModalOpen}
        onClose={closeAssignModal}
        size="md"
        ariaLabelledBy="assign-admin-title"
      >
        <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              System access
            </span>
            <h2 id="assign-admin-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Assign New Admin
            </h2>
          </div>
          <button
            aria-label="Close assignment form"
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={closeAssignModal}
            type="button"
          >
            <Icon name="x" size={19} />
          </button>
        </header>

        <form onSubmit={assignAdmin} className="py-4">
          <div className="flex flex-col gap-5">
            <div className="relative">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Staff member
              </label>
              <div className="relative mt-1">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                  <Icon name="search" size={16} />
                </span>
                <input
                  type="search"
                  className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-xs text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  placeholder="Search staff by name or email"
                  value={selectedUser ? `${selectedUser.name} · ${selectedUser.email}` : userQuery}
                  onChange={(event) => {
                    setUserQuery(event.target.value);
                    setSelectedUser(null);
                  }}
                />
              </div>

              {userQuery && !selectedUser && (
                <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-800">
                  {matchingUsers.length ? (
                    matchingUsers.map((user) => (
                      <button
                        key={user.email}
                        className="flex w-full items-center gap-2.5 rounded-lg p-2 text-left hover:bg-slate-50 cursor-pointer dark:hover:bg-slate-700"
                        onClick={() => {
                          setSelectedUser(user);
                          setUserQuery("");
                        }}
                        type="button"
                      >
                        <span className="grid h-7 w-7 place-items-center rounded-full bg-primary-100 text-[10px] font-bold text-primary-700">
                          {user.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
                        </span>
                        <div>
                          <strong className="block text-xs text-slate-900 dark:text-slate-100">
                            {user.name}
                          </strong>
                          <small className="text-[10px] text-slate-400">{user.email}</small>
                        </div>
                      </button>
                    ))
                  ) : (
                    <p className="p-3 text-center text-xs text-slate-400">No matching staff members</p>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                Assign Sport(s)
              </span>
              <button
                type="button"
                className="flex h-11 items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                onClick={() => setSportsMenuOpen((open) => !open)}
              >
                <span>
                  {selectedSports.length
                    ? `${selectedSports.length} sport${selectedSports.length > 1 ? "s" : ""} selected`
                    : "Select one or more sports"}
                </span>
                <Icon name="chevron" size={15} />
              </button>

              {sportsMenuOpen && (
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
                  {availableSports.map((sport) => (
                    <label key={sport} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedSports.includes(sport)}
                        onChange={(event) =>
                          setSelectedSports((current) =>
                            event.target.checked
                              ? [...current, sport]
                              : current.filter((item) => item !== sport),
                          )
                        }
                        className="rounded border-slate-300 text-primary-700 focus:ring-primary-700"
                      />
                      <span>{sport}</span>
                    </label>
                  ))}
                </div>
              )}

              {selectedSports.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedSports.map((sport) => (
                    <span
                      key={sport}
                      className="rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-primary-700 dark:bg-primary-950 dark:text-primary-300"
                    >
                      {sport}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-3 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <Icon name="shield" size={16} className="shrink-0" />
              <p>The selected user will receive management access only to the assigned sports.</p>
            </div>
          </div>

          <footer className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button variant="ghost" size="sm" onClick={closeAssignModal} type="button">
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={!selectedUser || !selectedSports.length}
              type="submit"
            >
              Confirm Assignment
            </Button>
          </footer>
        </form>
      </Modal>

      {/* Revoke Access Dialog Modal */}
      <Modal
        isOpen={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        size="sm"
        ariaLabelledBy="revoke-title"
      >
        {revokeTarget && (
          <div className="flex flex-col items-center py-2 text-center">
            <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400">
              <Icon name="trash" size={22} />
            </span>
            <h2 id="revoke-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Revoke administrator access?
            </h2>

            {revokeTarget.sports.length > 1 && (
              <label className="my-3 flex w-full flex-col text-left text-xs">
                <span className="mb-1 font-semibold text-slate-500">Sport assignment</span>
                <select
                  className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-slate-800"
                  onChange={(event) => setRevokeSport(event.target.value)}
                  value={revokeSport}
                >
                  {revokeTarget.sports.map((sport) => (
                    <option key={sport}>{sport}</option>
                  ))}
                </select>
              </label>
            )}

            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Revoke access for{" "}
              <strong className="text-slate-900 dark:text-slate-100">{revokeTarget.name}</strong> to{" "}
              <strong className="text-slate-900 dark:text-slate-100">{revokeSport}</strong>?
            </p>
            <small className="mt-1 text-[11px] text-slate-400">
              They will immediately lose access to this sport's private administration data.
            </small>

            <div className="mt-6 flex w-full justify-center gap-3">
              <Button variant="ghost" size="sm" onClick={() => setRevokeTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={confirmRevoke}>
                Confirm Revoke
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export { AdminAssignmentsManagement };
