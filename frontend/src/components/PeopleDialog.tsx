"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Loader2, ShieldCheck, UserMinus, UserPlus, X } from "lucide-react";
import {
  createOrganization,
  createTeam,
  fetchOrganizations,
  fetchTeamMembers,
  inviteTeamMember,
  offboardOrganizationMember,
  removeTeamMember,
  type RemoteOrganization,
  type RemoteTeam,
  type RemoteTeamMember,
  type SessionAuth,
} from "@/lib/api";

interface PeopleDialogProps {
  session: SessionAuth;
  onClose: () => void;
}

/**
 * The team surface: create an organization, add a team, invite people, and
 * offboard someone in one click. Kept deliberately small — it is the proof
 * that access is enforced, not a full admin console.
 */
export function PeopleDialog({ session, onClose }: PeopleDialogProps) {
  const [orgs, setOrgs] = useState<RemoteOrganization[]>([]);
  const [activeTeam, setActiveTeam] = useState<RemoteTeam | null>(null);
  const [activeOrg, setActiveOrg] = useState<RemoteOrganization | null>(null);
  const [members, setMembers] = useState<RemoteTeamMember[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [orgName, setOrgName] = useState("");
  const [teamName, setTeamName] = useState("");
  const [email, setEmail] = useState("");
  const [confirming, setConfirming] = useState<string | null>(null);

  const loadOrgs = useCallback(async () => {
    const result = await fetchOrganizations(session);
    if (result) {
      setOrgs(result);
      const firstOrg = result.find((o) => o.teams.length > 0) ?? result[0];
      if (firstOrg) {
        setActiveOrg(firstOrg);
        setActiveTeam((current) => current ?? firstOrg.teams[0] ?? null);
      }
    }
  }, [session]);

  useEffect(() => {
    void loadOrgs();
  }, [loadOrgs]);

  const loadMembers = useCallback(async () => {
    if (!activeOrg || !activeTeam) return;
    const result = await fetchTeamMembers(activeOrg.id, activeTeam.id, session);
    setMembers(result ?? []);
  }, [activeOrg, activeTeam, session]);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const handleCreateOrg = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!orgName.trim()) return;
    setBusy(true);
    setError(null);
    const created = await createOrganization(orgName.trim(), session);
    setBusy(false);
    if (!created) {
      setError("Could not create that organization (is the name taken?).");
      return;
    }
    setOrgName("");
    await loadOrgs();
  };

  const handleCreateTeam = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeOrg || !teamName.trim()) return;
    setBusy(true);
    setError(null);
    const created = await createTeam(activeOrg.id, teamName.trim(), session);
    setBusy(false);
    if (!created) {
      setError("Could not create that team.");
      return;
    }
    setTeamName("");
    setActiveTeam(created);
    await loadOrgs();
  };

  const handleInvite = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeOrg || !activeTeam || !email.trim()) return;
    setBusy(true);
    setError(null);
    const result = await inviteTeamMember(activeOrg.id, activeTeam.id, email.trim(), session);
    setBusy(false);
    if (!result.ok) {
      setError(
        result.status === 404
          ? "No account with that email — ask them to sign up first."
          : "Only a team owner can invite people."
      );
      return;
    }
    setEmail("");
    setNotice(`${email.trim()} was added to ${activeTeam.name}.`);
    await loadMembers();
  };

  const handleRemove = async (member: RemoteTeamMember) => {
    if (!activeOrg || !activeTeam) return;
    setBusy(true);
    const ok = await removeTeamMember(activeOrg.id, activeTeam.id, member.user_id, session);
    setBusy(false);
    if (!ok) {
      setError("Could not remove that person.");
      return;
    }
    setConfirming(null);
    await loadMembers();
  };

  const handleOffboard = async (member: RemoteTeamMember) => {
    if (!activeOrg) return;
    setBusy(true);
    setError(null);
    const result = await offboardOrganizationMember(
      activeOrg.id,
      member.user_id,
      session
    );
    setBusy(false);
    setConfirming(null);
    if (!result) {
      setError(
        "Only the organization owner can offboard people."
      );
      return;
    }
    const { teams, shares, workspaces } = result.summary;
    setNotice(
      `${member.display_name} was offboarded — ${teams} team(s), ${shares} share(s)` +
        (workspaces ? `, ${workspaces} workspace(s) reassigned` : "") +
        "."
    );
    await Promise.all([loadMembers(), loadOrgs()]);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="People"
        className="sheet w-[560px] max-w-[calc(100vw-32px)]"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="sheet-title">People</h2>
            <p className="sheet-subtitle">
              Teams, access, and one-click offboarding.
            </p>
          </div>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        {notice ? (
          <p className="mt-3 rounded-[8px] border border-[var(--hairline)] bg-[var(--field)] px-3 py-2 text-[11.5px] text-[var(--ink-2)]">
            {notice}
          </p>
        ) : null}
        {error ? (
          <p className="mt-3 rounded-[8px] border border-[var(--danger,#b4483f)] px-3 py-2 text-[11.5px] text-[var(--danger,#b4483f)]">
            {error}
          </p>
        ) : null}

        {orgs.length === 0 ? (
          <form onSubmit={handleCreateOrg} className="mt-5 space-y-2">
            <label className="block text-[11px] font-medium text-[var(--ink-2)]">
              Create an organization
            </label>
            <div className="flex gap-2">
              <input
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="Acme Inc"
                className="input flex-1"
              />
              <button type="submit" disabled={busy} className="btn btn-primary">
                Create
              </button>
            </div>
          </form>
        ) : null}

        {activeOrg ? (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {activeOrg.teams.length === 0 ? (
                <p className="text-[11.5px] text-[var(--ink-3)]">
                  No teams yet — add one to start inviting people.
                </p>
              ) : null}
              {activeOrg.teams.map((team) => (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => setActiveTeam(team)}
                  data-active={activeTeam?.id === team.id}
                  className="chip"
                >
                  {team.name}
                </button>
              ))}
            </div>

            <form onSubmit={handleCreateTeam} className="flex gap-2">
              <input
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="New team name"
                className="input flex-1"
              />
              <button type="submit" disabled={busy} className="btn">
                Add team
              </button>
            </form>

            {activeTeam ? (
              <div className="rounded-[10px] border border-[var(--hairline)]">
                <form onSubmit={handleInvite} className="flex gap-2 border-b border-[var(--hairline)] p-2.5">
                  <input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="teammate@example.com"
                    className="input flex-1"
                  />
                  <button type="submit" disabled={busy} className="btn btn-primary gap-1.5">
                    <UserPlus className="h-3.5 w-3.5" />
                    Invite
                  </button>
                </form>

                {members.length === 0 ? (
                  <p className="px-3 py-4 text-[11.5px] text-[var(--ink-3)]">
                    Nobody on this team yet.
                  </p>
                ) : null}

                <ul className="divide-y divide-[var(--hairline)]">
                  {members.map((member) => (
                    <li key={member.id} className="flex items-center gap-2.5 px-3 py-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--field)] text-[10px] font-semibold text-[var(--ink-2)]">
                        {member.display_name.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12px] font-medium text-[var(--ink)]">
                          {member.display_name}
                        </span>
                        <span className="block truncate text-[10.5px] text-[var(--ink-3)]">
                          {member.email}
                        </span>
                      </span>
                      {member.role === "owner" ? (
                        <span className="inline-flex items-center gap-1 text-[10px] text-[var(--ink-3)]">
                          <ShieldCheck className="h-3 w-3" />
                          owner
                        </span>
                      ) : null}

                      {confirming === member.id ? (
                        <span className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOffboard(member)}
                            disabled={busy}
                            className="btn btn-primary !h-7 !px-2 text-[10.5px]"
                          >
                            {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : "Offboard"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirming(null)}
                            className="btn !h-7 !px-2 text-[10.5px]"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <span className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => handleRemove(member)}
                            title={`Remove ${member.display_name} from this team only`}
                            className="icon-btn"
                            aria-label={`Remove ${member.display_name} from this team`}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirming(member.id)}
                            title="Remove from every team and revoke all shares"
                            className="icon-btn"
                            aria-label={`Offboard ${member.display_name}`}
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </motion.div>
    </div>
  );
}