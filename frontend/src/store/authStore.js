import { create } from "zustand";
import { apiLogin, apiSignup, apiGetMe } from "../lib/authApi";

const TOKEN_KEY = "ace_token";

function savedToken() {
  return localStorage.getItem(TOKEN_KEY) ?? null;
}

const initialLoginForm = { email: "", password: "" };
const initialSignupForm = { username: "", email: "", password: "", confirmPassword: "" };

export const useAuthStore = create((set, get) => ({
  // ── state ─────────────────────────────────────────────
  user: null,
  token: savedToken(),
  isLoading: false,
  error: null,
  loginForm: initialLoginForm,
  signupForm: initialSignupForm,

  // ── form helpers ──────────────────────────────────────
  updateLoginField: (field, value) =>
    set((state) => ({ loginForm: { ...state.loginForm, [field]: value } })),
  updateSignupField: (field, value) =>
    set((state) => ({ signupForm: { ...state.signupForm, [field]: value } })),
  resetLoginForm: () => set({ loginForm: initialLoginForm, error: null }),
  resetSignupForm: () => set({ signupForm: initialSignupForm, error: null }),
  clearError: () => set({ error: null }),

  // ── actions ───────────────────────────────────────────
  login: async () => {
    const { loginForm } = get();
    set({ isLoading: true, error: null });
    try {
      const { token, user } = await apiLogin(loginForm);
      localStorage.setItem(TOKEN_KEY, token);
      set({ token, user, isLoading: false });
      return true;
    } catch (err) {
      set({ error: err.message ?? "Login failed.", isLoading: false });
      return false;
    }
  },

  signup: async () => {
    const { signupForm } = get();
    set({ isLoading: true, error: null });
    try {
      const { token, user } = await apiSignup(signupForm);
      localStorage.setItem(TOKEN_KEY, token);
      set({ token, user, isLoading: false });
      return true;
    } catch (err) {
      set({ error: err.message ?? "Sign up failed.", isLoading: false });
      return false;
    }
  },

  restoreSession: async () => {
    const token = savedToken();
    if (!token) return;
    try {
      const { user } = await apiGetMe(token);
      set({ user, token });
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      set({ user: null, token: null });
    }
  },

  logout: () => {
    localStorage.removeItem(TOKEN_KEY);
    set({ user: null, token: null, loginForm: initialLoginForm });
  },
}));
