import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Mail, Lock, User, ArrowRight, Loader2, Eye, EyeOff } from "lucide-react";
import { useNavigate, Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { notify } from "@/lib/notify";
import { DeepDiveLogoIcon } from "@/components/DeepDiveLogo";
import InstallPrompt from "@/components/InstallPrompt";

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const Signup = () => {
  const navigate = useNavigate();
  const { signUp, signInWithGoogle, user, loading: authLoading } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [justSignedUp, setJustSignedUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  // Already logged in (and didn't just sign up) → go straight to the app
  useEffect(() => {
    if (!authLoading && user && !justSignedUp) {
      navigate("/research", { replace: true });
    }
  }, [user, authLoading, justSignedUp, navigate]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const validate = (
    field: keyof FieldErrors,
    values: { name: string; email: string; password: string; confirmPassword: string }
  ): FieldErrors => {
    const e: FieldErrors = { ...errors };
    if (field === "name") {
      e.name = values.name.trim() ? undefined : "Name is required";
    }
    if (field === "email") {
      e.email = EMAIL_RE.test(values.email) ? undefined : "Enter a valid email address";
    }
    if (field === "password") {
      e.password = values.password.length >= 6 ? undefined : "Password must be at least 6 characters";
      // Re-check confirm if already touched
      if (touched.confirmPassword) {
        e.confirmPassword = values.password === values.confirmPassword ? undefined : "Passwords don't match";
      }
    }
    if (field === "confirmPassword") {
      e.confirmPassword = values.confirmPassword === values.password ? undefined : "Passwords don't match";
    }
    return e;
  };

  const handleBlur = (field: keyof FieldErrors) => {
    setTouched((t) => ({ ...t, [field]: true }));
    setErrors(validate(field, { name, email, password, confirmPassword }));
  };

  const handleChange = (field: keyof FieldErrors, value: string) => {
    const values = { name, email, password, confirmPassword, [field]: value };
    if (field === "name") setName(value);
    if (field === "email") setEmail(value);
    if (field === "password") setPassword(value);
    if (field === "confirmPassword") setConfirmPassword(value);
    // Only show errors live after the field has been touched
    if (touched[field]) {
      setErrors(validate(field, values));
    }
  };

  const isValid = () => {
    return (
      name.trim() &&
      EMAIL_RE.test(email) &&
      password.length >= 6 &&
      password === confirmPassword
    );
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    const { error } = await signInWithGoogle();
    setGoogleLoading(false);
    if (error) {
      notify.error("Google sign-in failed", { description: error.message });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Touch all fields to reveal any remaining errors
    const allTouched = { name: true, email: true, password: true, confirmPassword: true };
    setTouched(allTouched);
    const allFields: (keyof FieldErrors)[] = ["name", "email", "password", "confirmPassword"];
    let combined: FieldErrors = {};
    allFields.forEach((f) => {
      combined = { ...combined, ...validate(f, { name, email, password, confirmPassword }) };
    });
    setErrors(combined);
    if (!isValid()) return;

    setLoading(true);
    const { error } = await signUp(email, password, name);
    setLoading(false);
    if (error) {
      notify.error("Signup failed", { description: error.message });
    } else {
      setJustSignedUp(true);
      setTimeout(() => navigate("/research"), 1400);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <InstallPrompt trigger={justSignedUp} />
      <div className="w-full max-w-[430px] min-h-screen md:min-h-0 md:h-[932px] relative flex flex-col items-center justify-center bg-background md:rounded-[2.5rem] md:border md:border-border/30 md:shadow-2xl px-8">
        <div className="absolute inset-0 pointer-events-none overflow-hidden md:rounded-[2.5rem]">
          <div className="absolute top-[10%] right-[30%] w-[200px] h-[200px] rounded-full bg-neon-blue/5 blur-[80px]" />
          <div className="absolute bottom-[20%] left-[20%] w-[150px] h-[150px] rounded-full bg-neon-purple/5 blur-[80px]" />
        </div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full relative z-10">
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-1.5 mb-5">
              <DeepDiveLogoIcon size={24} />
              <span className="text-xl font-display font-bold gradient-text">DeepDive</span>
            </div>
            <h1 className="text-2xl font-display font-bold text-foreground">Create account</h1>
            <p className="text-sm text-muted-foreground mt-1">Start researching in seconds</p>
          </div>

          {/* Google SSO */}
          <Button
            type="button"
            variant="outline"
            onClick={handleGoogleSignIn}
            disabled={googleLoading || loading}
            className="w-full h-12 border-border/40 bg-secondary/40 hover:bg-secondary/70 text-foreground font-medium gap-2.5 mb-4"
          >
            {googleLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GoogleIcon />}
            Continue with Google
          </Button>

          {/* Divider */}
          <div className="relative mb-4">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border/30" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-background px-3 text-muted-foreground">or sign up with email</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3" noValidate>
            {/* Name */}
            <div className="space-y-1">
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Name"
                  value={name}
                  onChange={(e) => handleChange("name", e.target.value)}
                  onBlur={() => handleBlur("name")}
                  className={`pl-10 bg-secondary/50 border-border/30 focus:border-neon-purple/50 h-12 ${errors.name && touched.name ? "border-destructive/60 focus:border-destructive/60" : ""}`}
                />
              </div>
              <AnimatePresence>
                {errors.name && touched.name && (
                  <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-xs text-destructive pl-1">
                    {errors.name}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            {/* Email */}
            <div className="space-y-1">
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type="email"
                  placeholder="Email"
                  value={email}
                  onChange={(e) => handleChange("email", e.target.value)}
                  onBlur={() => handleBlur("email")}
                  className={`pl-10 bg-secondary/50 border-border/30 focus:border-neon-purple/50 h-12 ${errors.email && touched.email ? "border-destructive/60 focus:border-destructive/60" : ""}`}
                />
              </div>
              <AnimatePresence>
                {errors.email && touched.email && (
                  <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-xs text-destructive pl-1">
                    {errors.email}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            {/* Password */}
            <div className="space-y-1">
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password (min. 6 characters)"
                  value={password}
                  onChange={(e) => handleChange("password", e.target.value)}
                  onBlur={() => handleBlur("password")}
                  className={`pl-10 pr-10 bg-secondary/50 border-border/30 focus:border-neon-purple/50 h-12 ${errors.password && touched.password ? "border-destructive/60 focus:border-destructive/60" : ""}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <AnimatePresence>
                {errors.password && touched.password && (
                  <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-xs text-destructive pl-1">
                    {errors.password}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            {/* Confirm Password */}
            <div className="space-y-1">
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  type={showConfirm ? "text" : "password"}
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => handleChange("confirmPassword", e.target.value)}
                  onBlur={() => handleBlur("confirmPassword")}
                  className={`pl-10 pr-10 bg-secondary/50 border-border/30 focus:border-neon-purple/50 h-12 ${errors.confirmPassword && touched.confirmPassword ? "border-destructive/60 focus:border-destructive/60" : ""}`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <AnimatePresence>
                {errors.confirmPassword && touched.confirmPassword && (
                  <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-xs text-destructive pl-1">
                    {errors.confirmPassword}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full gradient-primary text-primary-foreground glow-purple h-12 font-display font-semibold mt-1 disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Create account
              {!loading && <ArrowRight className="w-4 h-4 ml-2" />}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground mt-6">
            Already have an account?{" "}
            <Link to="/login" className="text-neon-purple hover:underline">Log in</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
};

export default Signup;
