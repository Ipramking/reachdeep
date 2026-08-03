import { useAuth } from "@/contexts/AuthContext";
import { Navigate, useLocation } from "react-router-dom";

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-neon-purple border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    // Save the page they were trying to reach so Login can redirect back.
    return <Navigate to="/login" replace state={{ returnTo: location.pathname + location.search }} />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
