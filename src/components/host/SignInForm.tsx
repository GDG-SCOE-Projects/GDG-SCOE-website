"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { staffLoginAction } from "@/app/admin/actions";

export function SignInForm() {
  const router = useRouter();
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const result = await staffLoginAction(form);
      if (!result.ok) return setError(result.message ?? "Something went wrong.");
      router.refresh();
    });
  };

  const field = "w-full rounded-2xl border border-rule bg-black px-5 py-3.5 outline-none transition-colors placeholder:text-ash focus:border-white";
  return (
    <form onSubmit={submit} className="mx-auto flex max-w-md flex-col gap-4">
      <label>
        <span className="mb-2 block text-sm text-graphite">Username</span>
        <input
          value={form.username}
          onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          className={field}
        />
      </label>
      <label>
        <span className="mb-2 block text-sm text-graphite">Password</span>
        <input
          type="password"
          value={form.password}
          onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
          autoComplete="current-password"
          required
          className={field}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className="mt-2 rounded-full bg-white py-4 font-medium text-black disabled:opacity-50">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
