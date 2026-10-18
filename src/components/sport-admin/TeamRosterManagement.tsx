"use client";

import { useState, type FormEvent } from "react";
import FloatingField from "../ui/FloatingField";
import Button from "../ui/Button";
import Drawer from "../ui/Drawer";
import StatusPill from "../ui/StatusPill";
import EmptyState from "../ui/EmptyState";
import Icon from "../icons/Icon";
import type { RosterMember } from "../../types/roster";

export type TeamRosterManagementProps = {
  sport: string;
};

export default function TeamRosterManagement({ sport }: TeamRosterManagementProps) {
  const [members, setMembers] = useState<RosterMember[]>([
    { id: 1, name: "Kasun Perera", position: "Captain · Midfielder", joinDate: "2022-09-12", status: "Active" },
    { id: 2, name: "Nimal Jayasinghe", position: "Goalkeeper", joinDate: "2023-02-18", status: "Active" },
    { id: 3, name: "Ravindu Silva", position: "Centre Back", joinDate: "2023-03-04", status: "Active" },
    { id: 4, name: "Dinesh Fernando", position: "Right Back", joinDate: "2024-01-22", status: "Active" },
    { id: 5, name: "Akila Bandara", position: "Midfielder", joinDate: "2024-02-10", status: "Inactive" },
  ]);

  const emptyMember: RosterMember = { id: 0, name: "", position: "", joinDate: "", status: "Active" };
  const [editingMember, setEditingMember] = useState<RosterMember | null>(null);
  const [draft, setDraft] = useState<RosterMember>(emptyMember);
  const [formError, setFormError] = useState("");
  const [drawerMode, setDrawerMode] = useState<"add" | "edit" | null>(null);

  const openAdd = () => {
    setDraft(emptyMember);
    setEditingMember(null);
    setFormError("");
    setDrawerMode("add");
  };

  const openEdit = (member: RosterMember) => {
    setEditingMember(member);
    setDraft({ ...member });
    setFormError("");
    setDrawerMode("edit");
  };

  const closeDrawer = () => {
    setEditingMember(null);
    setDraft(emptyMember);
    setFormError("");
    setDrawerMode(null);
  };

  const saveMember = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim() || !draft.position.trim() || !draft.joinDate) {
      setFormError("Complete all required fields");
      return;
    }
    if (editingMember) {
      setMembers((current) =>
        current.map((member) => (member.id === editingMember.id ? { ...draft } : member)),
      );
    } else {
      setMembers((current) => [...current, { ...draft, id: Date.now() }]);
    }
    closeDrawer();
  };

  const removeMember = (id: number) => {
    setMembers((current) => current.filter((member) => member.id !== id));
    if (editingMember?.id === id) closeDrawer();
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
            Manage the public team list, player roles, and membership status.
          </p>
        </div>
        <Button variant="primary" onClick={openAdd} size="sm" className="gap-2 self-start sm:self-end">
          <Icon name="plus" size={17} />
          <span>Add Member</span>
        </Button>
      </div>

      {members.length ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-850">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-6 py-3 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
            <span>
              <strong className="text-slate-900 dark:text-slate-100">{members.length}</strong> team members
            </span>
            <span className="text-emerald-700 dark:text-emerald-400">
              {members.filter((member) => member.status === "Active").length} active
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[560px]">
              <thead className="border-b border-slate-100 bg-slate-50/30 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/20">
                <tr>
                  <th className="px-6 py-3.5">Name</th>
                  <th className="px-6 py-3.5">Role/Position</th>
                  <th className="px-6 py-3.5">Join Date</th>
                  <th className="px-6 py-3.5">Status</th>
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
                          {member.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
                        </span>
                        <strong className="font-bold text-slate-900 dark:text-slate-100">
                          {member.name}
                        </strong>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-slate-600 dark:text-slate-300">{member.position}</td>
                    <td className="px-6 py-3.5 text-slate-500 dark:text-slate-400">
                      {new Date(`${member.joinDate}T00:00:00`).toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-6 py-3.5">
                      <StatusPill tone={member.status === "Active" ? "success" : "neutral"} size="sm">
                        {member.status}
                      </StatusPill>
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
          description="Add players and staff to create the public roster for this sport."
          action={
            <Button variant="primary" onClick={openAdd} size="sm">
              <Icon name="plus" size={16} /> Add Member
            </Button>
          }
        />
      )}

      {/* Roster Member Drawer */}
      <Drawer
        isOpen={Boolean(drawerMode)}
        onClose={closeDrawer}
        ariaLabelledBy="member-editor-title"
      >
        <header className="flex items-center justify-between border-b border-slate-100 p-6 dark:border-slate-800">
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
            onClick={closeDrawer}
            type="button"
          >
            <Icon name="x" size={18} />
          </button>
        </header>

        <form onSubmit={saveMember} className="flex flex-1 flex-col justify-between p-6">
          <div className="flex flex-col gap-5">
            {!editingMember && (
              <div className="flex items-start gap-2.5 rounded-xl border border-primary-200/80 bg-primary-50/50 p-3 text-xs text-primary-900 dark:border-primary-900 dark:bg-primary-950/40 dark:text-primary-300">
                <Icon name="shield" size={17} className="shrink-0 mt-0.5" />
                <p>
                  This is separate from sport registrations. Adding a student here places them directly
                  on the public team roster.
                </p>
              </div>
            )}

            <FloatingField
              autoFocus
              id="rosterMemberName"
              label="Full Name"
              onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))}
              type="text"
              value={draft.name}
            />

            <FloatingField
              id="rosterPosition"
              label="Role / Position"
              onChange={(event) => setDraft((current) => ({ ...current, position: event.target.value }))}
              placeholder="e.g. Midfielder"
              type="text"
              value={draft.position}
            />

            <FloatingField
              id="rosterJoinDate"
              label="Join Date"
              onChange={(event) => setDraft((current) => ({ ...current, joinDate: event.target.value }))}
              type="date"
              value={draft.joinDate}
            />

            <div className="relative">
              <label
                htmlFor="rosterStatus"
                className="absolute -top-2 left-2.5 z-10 bg-white px-1 text-[10px] font-semibold text-slate-500 dark:bg-slate-900 dark:text-slate-400"
              >
                Status
              </label>
              <select
                id="rosterStatus"
                className="h-12 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    status: event.target.value as RosterMember["status"],
                  }))
                }
                value={draft.status}
              >
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </div>

            {formError && (
              <span className="text-xs font-semibold text-red-600 dark:text-red-400">{formError}</span>
            )}
          </div>

          <footer className="mt-8 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            {editingMember ? (
              <Button
                variant="danger"
                size="sm"
                onClick={() => removeMember(editingMember.id)}
                type="button"
              >
                <Icon name="trash" size={15} /> Remove
              </Button>
            ) : <div />}

            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={closeDrawer} type="button">
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit">
                {editingMember ? "Save Changes" : "Add Member"}
              </Button>
            </div>
          </footer>
        </form>
      </Drawer>
    </div>
  );
}

export { TeamRosterManagement };
