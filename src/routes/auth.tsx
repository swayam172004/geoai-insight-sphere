
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff, LockKeyhole, Mail, UserPlus, LogIn } from "lucide-react";
import { toast } from "sonner";

import { GlassCard } from "@/components/ui/glass-card";
import { PageHeader } from "@/components/ui/page-header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import { login, register } from "@/lib/auth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Login — GeoAI" },
      {
        name: "description",
        content: "Sign in or create your GeoAI account.",
      },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setLoading(true);

    try {
      if (mode === "register") {
        await register(email, password);
        toast.success("Your GeoAI account has been created!");
      } else {
        await login(email, password);
        toast.success("Welcome back to GeoAI!");
      }

      setPassword("");

      await navigate({ to: "/" });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Authentication failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-10">
      <PageHeader
        eyebrow="GeoAI Account"
        title="Your Earth Intelligence Workspace"
        description="Create an account or sign in to access your personal analysis history."
      />

      <div className="mx-auto mt-8 max-w-xl">
        <GlassCard>
          <div className="flex justify-center">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10">
              {mode === "login" ? (
                <LogIn className="h-7 w-7 text-primary" />
              ) : (
                <UserPlus className="h-7 w-7 text-primary" />
              )}
            </div>
          </div>

          <div className="mt-4 text-center">
            <h2 className="text-2xl font-semibold">
              {mode === "login" ? "Welcome Back" : "Create Your Account"}
            </h2>

            <p className="mt-2 text-sm text-muted-foreground">
              {mode === "login"
                ? "Sign in to continue to your GeoAI workspace."
                : "Join GeoAI to keep track of your own analyses."}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-background/60 p-1">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                mode === "login"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Login
            </button>

            <button
              type="button"
              onClick={() => setMode("register")}
              className={`rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                mode === "register"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium">
                Email address
              </label>

              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                <Input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="h-12 rounded-xl pl-10"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Password
              </label>

              <div className="relative">
                <LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                <Input
                  type={showPassword ? "text" : "password"}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={
                    mode === "register"
                      ? "At least 10 characters"
                      : "Enter your password"
                  }
                  className="h-12 rounded-xl pl-10 pr-12"
                  minLength={mode === "register" ? 10 : 1}
                  maxLength={128}
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              {mode === "register" && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Password must contain at least 10 characters.
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="h-12 w-full rounded-xl"
              disabled={loading || !email.trim() || !password}
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Sign In"
                  : "Create Account"}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-muted-foreground">
            Your access token is kept in page memory and is not stored in
            browser local storage. Refreshing the page will require signing
            in again.
          </p>
        </GlassCard>
      </div>
    </div>
  );
}
