import { Navigate } from "react-router";
import { useAuth } from "../context/AuthContext";
import { ROLE_HOME } from "../lib/roles";

interface Props {
  children: React.ReactNode;
  allowedRoles: string[];
}

export function ProtectedRoute({ children, allowedRoles }: Props) {
  const { user, loading } = useAuth();

  // Still checking session — show nothing (avoid flash)
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-sm" style={{ color: "#9CA3AF" }}>Loading...</div>
      </div>
    );
  }

  // Not logged in — send to login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Wrong role — send to their correct portal
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={ROLE_HOME[user.role] ?? "/login"} replace />;
  }

  return <>{children}</>;
}