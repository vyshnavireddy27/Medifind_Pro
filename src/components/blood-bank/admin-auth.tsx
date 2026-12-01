import { useState } from "react";
import { Shield, Eye, EyeOff, Loader2, AlertCircle, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { loginAdminAccount, type AdminSession } from "@/lib/auth.functions";

type AdminAuthProps = {
  onSuccess: (session: AdminSession) => void;
  onBack: () => void;
};

export function AdminAuth({ onSuccess, onBack }: AdminAuthProps) {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginId.trim() || !password) {
      setError("Please enter your Admin Username and Password.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await loginAdminAccount({
        data: {
          loginId,
          password,
          rememberMe,
        },
      });

      if (res.success && res.session) {
        onSuccess(res.session);
      } else {
        setError("Invalid administrator credentials.");
      }
    } catch (err: any) {
      setError(err.message || "Failed to log in as administrator.");
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    alert("Admin password recovery: Please contact the system developer or coordinate with the system database administrator to reset the admin password root key.");
  };

  return (
    <div className="mx-auto max-w-md px-6 py-12 md:py-20 flex-grow">
      <Button
        variant="ghost"
        size="sm"
        onClick={onBack}
        className="mb-6 hover:bg-muted/50 gap-2 text-sm text-muted-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to roles
      </Button>

      <Card className="shadow-sm border-muted bg-card/50 backdrop-blur supports-[backdrop-filter]:bg-card/50">
        <CardContent className="p-8 space-y-8">
          <div className="text-center space-y-3">
            <div className="mx-auto h-14 w-14 rounded-2xl flex items-center justify-center bg-primary/5 text-red-600 mb-4">
              <Shield className="h-7 w-7" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight">
              Administrator Login
            </h2>
            <p className="text-sm text-muted-foreground">
              Sign in with your authorized admin credentials.
            </p>
          </div>

          {error && (
            <div className="flex gap-3 p-4 rounded-xl border border-primary/20 bg-primary/5 text-red-600 dark:text-red-400 text-sm font-medium items-start">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider block text-muted-foreground">
                Admin Username or Email
              </label>
              <Input
                type="text"
                placeholder="e.g. admin"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                required
                className="w-full text-base rounded-xl bg-input/50 border-border focus-visible:ring-primary h-12 px-4"
              />
            </div>

            <div className="space-y-2 relative">
              <div className="flex justify-between items-center">
                <label className="text-xs font-bold uppercase tracking-wider block text-muted-foreground">
                  Admin Password
                </label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs hover:underline text-secondary hover:text-secondary/80 transition-colors"
                >
                  Forgot Password?
                </button>
              </div>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full pr-12 text-base rounded-xl bg-input/50 border-border focus-visible:ring-primary h-12 px-4"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-red-900 transition-colors"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 py-1">
              <input
                type="checkbox"
                id="remember"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-border text-red-600 focus:ring-primary bg-input/50 cursor-pointer"
              />
              <label htmlFor="remember" className="text-sm cursor-pointer text-muted-foreground select-none">
                Remember me on this device
              </label>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full font-semibold h-12 text-base shadow-sm hover:shadow-md transition-all rounded-xl"
            >
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : "Authenticate Admin"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
