"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createOutreachAction, resetPasswordAction, setAccessAction } from "@/app/admin/actions";
import type { StaffAccount } from "@/lib/types";

const field = "w-full rounded-2xl border border-rule bg-black px-4 py-3 outline-none transition-colors placeholder:text-ash focus:border-white";
const btn = "rounded-full border border-rule px-4 py-2 text-sm transition-colors hover:border-graphite disabled:opacity-50";

/** Admin: create outreach accounts, reset their passwords, remove or restore access. */
export function Accounts({ accounts }: { accounts: StaffAccount[] }) {
  const router = useRouter();
  const [form, setForm] = useState({ username: "", displayName: "", password: "" });
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await createOutreachAction(form);
      if (!r.ok) return setMessage({ ok: false, text: r.message ?? (r.error === "USERNAME_TAKEN" ? "That username is taken." : "Couldn’t create the account.") });
      setMessage({ ok: true, text: `Account created. Send ${form.username} their password privately.` });
      setForm({ username: "", displayName: "", password: "" });
      router.refresh();
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <form onSubmit={create} className="flex flex-col gap-3 rounded-3xl border border-rule p-5 sm:p-6">
        <h3 className="font-medium">New outreach account</h3>
        <input value={form.displayName} onChange={set("displayName")} placeholder="Their name" aria-label="Their name" required maxLength={60} className={field} />
        <input value={form.username} onChange={set("username")} placeholder="Username, e.g. riya" aria-label="Username" autoCapitalize="none" spellCheck={false} required className={field} />
        <input value={form.password} onChange={set("password")} placeholder="Password, 10+ characters" aria-label="Password" minLength={10} required autoComplete="new-password" className={field} />
        {message && <p role="status" className={`text-sm ${message.ok ? "text-green" : "text-red"}`}>{message.text}</p>}
        <button type="submit" disabled={pending} className="mt-1 self-start rounded-full bg-white px-6 py-3 font-medium text-black disabled:opacity-50">
          Create account
        </button>
      </form>

      {accounts.length ? (
        <ul className="divide-y divide-rule rounded-3xl border border-rule">
          {accounts.map((a) => (
            <AccountRow key={a.id} account={a} />
          ))}
        </ul>
      ) : (
        <p className="rounded-3xl border border-dashed border-rule p-8 text-graphite">No outreach accounts yet.</p>
      )}
    </div>
  );
}

function AccountRow({ account }: { account: StaffAccount }) {
  const router = useRouter();
  const [resetting, setResetting] = useState(false);
  const [password, setPassword] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const reset = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await resetPasswordAction(account.id, password);
      setNote(r.ok ? "Password changed." : (r.message ?? "Couldn’t change it."));
      if (r.ok) {
        setResetting(false);
        setPassword("");
      }
    });
  };
  const toggle = () =>
    start(async () => {
      await setAccessAction(account.id, !account.active);
      router.refresh();
    });

  return (
    <li className="flex flex-col gap-3 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className={`font-medium ${account.active ? "" : "text-graphite line-through"}`}>
            {account.displayName} <span className="font-normal text-graphite">@{account.username}</span>
          </p>
          <p className="text-sm text-graphite">
            {account.roomCount} {account.roomCount === 1 ? "room" : "rooms"}
            {account.active ? "" : ", no access"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {account.active && (
            <button type="button" onClick={() => setResetting((v) => !v)} disabled={pending} className={btn}>
              Reset password
            </button>
          )}
          <button type="button" onClick={toggle} disabled={pending} className={`${btn} ${account.active ? "hover:border-red hover:text-red" : ""}`}>
            {account.active ? "Remove access" : "Restore access"}
          </button>
        </div>
      </div>
      {resetting && (
        <form onSubmit={reset} className="flex gap-2">
          <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password, 10+ characters" aria-label={`New password for ${account.username}`} minLength={10} required autoComplete="new-password" className={field} />
          <button type="submit" disabled={pending} className="shrink-0 rounded-full bg-white px-5 font-medium text-black disabled:opacity-50">
            Save
          </button>
        </form>
      )}
      {note && <p className="text-sm text-graphite">{note}</p>}
    </li>
  );
}
