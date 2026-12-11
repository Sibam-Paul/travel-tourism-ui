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
  logout: () => void;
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

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE.ACCESS);
    localStorage.removeItem(TOKEN_STORAGE.REFRESH);
    setUser(null);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_STORAGE.ACCESS);
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .get<User>("/auth/me/")
      .then((res) => setUser(res.data))
      .catch(() => logout())
      .finally(() => setLoading(false));
  }, [logout]);

  useEffect(() => {
    const handleExpired = () => logout();
    window.addEventListener("auth:expired", handleExpired);
    return () => window.removeEventListener("auth:expired", handleExpired);
  }, [logout]);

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

  return (
    <AuthContext.Provider value={{ user, loading, login, registerTourist, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}