"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { hostLoginAction, hostSignupAction } from "@/app/host/actions";

const ERRORS: Record<string, string> = {
  SIGNUP_DISABLED: "Host sign-up isn’t switched on. Ask the tech team for an account.",
  BAD_CODE: "That host code isn’t right. Ask the tech team for the current code.",
  USERNAME_TAKEN: "That username is taken. Pick another.",
};

export function HostAuth({ signupEnabled }: { signupEnabled: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [form, setForm] = useState({ username: "", displayName: "", password: "", code: "" });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const result = mode === "signin" ? await hostLoginAction(form) : await hostSignupAction(form);
      if (!result.ok) return setError(result.message ?? ERRORS[result.error] ?? "Something went wrong.");
      router.refresh();
    });
  };

  const field = "w-full rounded-2xl border border-rule bg-black px-5 py-3.5 outline-none transition-colors placeholder:text-ash focus:border-white";
  return (
    <div className="mx-auto max-w-md">
      <div role="tablist" className="mb-8 flex rounded-full border border-rule p-1 text-sm">
        {(["signin", "signup"] as const).map((m) => (
          <button
            key={m}
            role="tab"
            type="button"
            aria-selected={mode === m}
            onClick={() => (setMode(m), setError(null))}
            className={`flex-1 rounded-full py-2.5 transition-colors ${mode === m ? "bg-white text-black" : "text-graphite hover:text-white"}`}
          >
            {m === "signin" ? "Sign in" : "Create host account"}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label>
          <span className="mb-2 block text-sm text-graphite">Username</span>
          <input value={form.username} onChange={set("username")} autoComplete="username" autoCapitalize="none" required className={field} />
        </label>
        {mode === "signup" && (
          <label>
            <span className="mb-2 block text-sm text-graphite">Your name</span>
            <input value={form.displayName} onChange={set("displayName")} autoComplete="name" required className={field} />
          </label>
        )}
        <label>
          <span className="mb-2 block text-sm text-graphite">Password</span>
          <input
            type="password"
            value={form.password}
            onChange={set("password")}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            minLength={mode === "signup" ? 10 : undefined}
            required
            className={field}
          />
        </label>
        {mode === "signup" && (
          <label>
            <span className="mb-2 block text-sm text-graphite">Host code</span>
            <input value={form.code} onChange={set("code")} autoComplete="off" required className={field} />
            <span className="mt-2 block text-xs text-ash">
              {signupEnabled ? "Given to coordinators by the tech team." : "Sign-up is currently switched off."}
            </span>
          </label>
        )}
        {error && (
          <p role="alert" className="text-sm text-red">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className="mt-2 rounded-full bg-white py-4 font-medium text-black transition-opacity disabled:opacity-50">
          {pending ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
        </button>
      </form>
    </div>
  );
}
