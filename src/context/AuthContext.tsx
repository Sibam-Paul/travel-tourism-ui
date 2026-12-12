import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api, TOKEN_STORAGE } from "@/lib/api";
import type { User, UserRole } from "@/types";

interface RegisterPayload {
  full_name: string;
  email: string;
  phone: string;
  password: string;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  registerTourist: (payload: RegisterPayload) => Promise<User>;
  logout: () => Promise<void>;
  changeOwnPassword: (currentPassword: string, newPassword: string) => Promise<string>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function getHomeRouteForRole(role: UserRole): string {
  if (role === "AGENCY") return "/agency/dashboard";
  if (role === "ADMIN") return "/admin/dashboard";
  return "/explore";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const clearLocalSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE.ACCESS);
    localStorage.removeItem(TOKEN_STORAGE.REFRESH);
    setUser(null);
  }, []);

  const logout = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_STORAGE.ACCESS);
    if (token) {
      try {
        await api.post("/auth/logout/");
      } catch {
        // Proceed with local cleanup even if token was already revoked
      }
    }
    clearLocalSession();
  }, [clearLocalSession]);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_STORAGE.ACCESS);
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .get<User>("/auth/me/")
      .then((res) => setUser(res.data))
      .catch(() => clearLocalSession())
      .finally(() => setLoading(false));
  }, [clearLocalSession]);

  useEffect(() => {
    const handleExpired = () => clearLocalSession();
    window.addEventListener("auth:expired", handleExpired);
    return () => window.removeEventListener("auth:expired", handleExpired);
  }, [clearLocalSession]);

  const login = async (email: string, password: string): Promise<User> => {
    const res = await api.post<{ access: string; refresh: string; user: User }>("/auth/login/", {
      email,
      password,
    });
    localStorage.setItem(TOKEN_STORAGE.ACCESS, res.data.access);
    localStorage.setItem(TOKEN_STORAGE.REFRESH, res.data.refresh);
    setUser(res.data.user);
    return res.data.user;
  };

  const registerTourist = async (payload: RegisterPayload): Promise<User> => {
    const res = await api.post<{ access: string; refresh: string; user: User }>(
      "/auth/register/",
      payload
    );
    localStorage.setItem(TOKEN_STORAGE.ACCESS, res.data.access);
    localStorage.setItem(TOKEN_STORAGE.REFRESH, res.data.refresh);
    setUser(res.data.user);
    return res.data.user;
  };

  const changeOwnPassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<string> => {
    const res = await api.post<{ detail: string; access: string; refresh: string }>(
      "/auth/change-password/",
      {
        current_password: currentPassword,
        new_password: newPassword,
      }
    );
    localStorage.setItem(TOKEN_STORAGE.ACCESS, res.data.access);
    localStorage.setItem(TOKEN_STORAGE.REFRESH, res.data.refresh);
    return res.data.detail;
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, registerTourist, logout, changeOwnPassword }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}