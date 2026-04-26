import AuthField from "../components/AuthField";
import AuthLayout from "../components/AuthLayout";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

export default function SignupPage() {
  const signupForm = useAuthStore((state) => state.signupForm);
  const updateSignupField = useAuthStore((state) => state.updateSignupField);
  const signup = useAuthStore((state) => state.signup);
  const isLoading = useAuthStore((state) => state.isLoading);
  const error = useAuthStore((state) => state.error);
  const clearError = useAuthStore((state) => state.clearError);
  const navigate = useNavigate();

  async function handleSubmit(event) {
    event.preventDefault();
    clearError();
    const success = await signup();
    if (success) navigate("/editor");
  }

  return (
    <AuthLayout
      activeRoute="signup"
      eyebrow="Create account"
      title="Launch your coding studio in a few clicks."
      description="Set up your profile and start building an editor experience with live diagnostics and AI help."
      footerPrompt="Already have an account?"
      footerLinkLabel="Sign in"
      footerLinkTo="/login"
    >
      <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
        {error && (
          <div className="rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        <AuthField
          id="signup-username"
          label="Username"
          type="text"
          placeholder="aarav_dev"
          value={signupForm.username}
          onChange={(event) => updateSignupField("username", event.target.value)}
        />

        <AuthField
          id="signup-email"
          label="Email address"
          type="email"
          placeholder="you@example.com"
          value={signupForm.email}
          onChange={(event) => updateSignupField("email", event.target.value)}
        />

        <AuthField
          id="signup-password"
          label="Password"
          type="password"
          placeholder="Create a strong password"
          value={signupForm.password}
          onChange={(event) => updateSignupField("password", event.target.value)}
        />

        <AuthField
          id="signup-confirm-password"
          label="Confirm password"
          type="password"
          placeholder="Repeat your password"
          value={signupForm.confirmPassword}
          onChange={(event) => updateSignupField("confirmPassword", event.target.value)}
        />

        <button
          type="submit"
          disabled={isLoading}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-300 via-sky-300 to-emerald-300 px-4 py-3.5 text-sm font-bold text-slate-950 shadow-[0_20px_45px_rgba(56,189,248,0.25)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_55px_rgba(52,211,153,0.25)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading && (
            <svg className="h-4 w-4 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
          )}
          {isLoading ? "Creating account..." : "Launch workspace"}
        </button>
      </form>
    </AuthLayout>
  );
}
