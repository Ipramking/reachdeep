import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import OrientationLock from "@/components/OrientationLock";
import ScrollToTop from "@/components/ScrollToTop";
import UpdatePrompt from "@/components/UpdatePrompt";
import Index from "./pages/Index";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Research from "./pages/Research";
import ResearchResults from "./pages/ResearchResults";
import ResearchOutline from "./pages/ResearchOutline";
import ResearchChat from "./pages/ResearchChat";
import ResearchHistory from "./pages/ResearchHistory";
import ShareResearch from "./pages/ShareResearch";
import Settings from "./pages/Settings";
import Admin from "./pages/Admin";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner position="bottom-center" richColors closeButton />
      <BrowserRouter>
        <OrientationLock>
        <AuthProvider>
          <ScrollToTop />
          <UpdatePrompt />
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/home" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/share/:id" element={<ShareResearch />} />
            <Route path="/research" element={<ProtectedRoute><Research /></ProtectedRoute>} />
            <Route path="/outline/:id" element={<ProtectedRoute><ResearchOutline /></ProtectedRoute>} />
            <Route path="/results/:id" element={<ProtectedRoute><ResearchResults /></ProtectedRoute>} />
            <Route path="/chat/:sessionId" element={<ProtectedRoute><ResearchChat /></ProtectedRoute>} />
            <Route path="/history" element={<ProtectedRoute><ResearchHistory /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute><Admin /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
        </OrientationLock>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
