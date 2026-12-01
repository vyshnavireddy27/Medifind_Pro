import { useState } from "react";
import {
  Menu,
  X,
  Bell,
  Search,
  MessageSquare,
  LogOut,
  ChevronDown,
  User,
  Settings,
  Heart,
  Moon,
  Sun,
  Activity,
  Droplets,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export type SidebarItem = {
  id: string;
  label: string;
  icon: React.ElementType;
  badge?: number;
};

type DashboardLayoutProps = {
  role: "Admin" | "Donor" | "Hospital";
  user: { name: string; email?: string; avatar?: string };
  sidebarItems: SidebarItem[];
  activeTab: string;
  setActiveTab: (id: string) => void;
  onLogout: () => void;
  children: React.ReactNode;
  onToggleTheme?: () => void;
  isDark?: boolean;
};

export function DashboardLayout({
  role,
  user,
  sidebarItems,
  activeTab,
  setActiveTab,
  onLogout,
  children,
  onToggleTheme,
  isDark,
}: DashboardLayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const activeItem = sidebarItems.find((i) => i.id === activeTab) || sidebarItems[0];

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50/50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans selection:bg-[#0F75BC]/20 selection:text-[#0F75BC]">
      {/* Sidebar - Desktop */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 transform transition-all duration-300 ease-in-out md:translate-x-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 shadow-xl shadow-slate-200/30 dark:shadow-none ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between px-6 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F75BC] to-[#0A5A91] text-white shadow-md shadow-blue-500/20">
              <Heart className="h-5 w-5 fill-white/20" />
            </div>
            <div>
              <span className="font-extrabold text-lg tracking-tight text-slate-900 dark:text-white">MediFind</span>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#0F75BC]">
                {role} Portal
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col h-[calc(100%-4rem)] justify-between p-4">
          <nav className="space-y-1.5">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setIsSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3 text-[15px] font-bold rounded-xl transition-all duration-200 cursor-pointer ${
                    isActive
                      ? "bg-[#0F75BC] text-white shadow-md shadow-blue-500/25 translate-x-0.5"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className={`h-4 w-4 shrink-0 transition-transform ${isActive ? "scale-110" : ""}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`px-2 py-0.5 text-xs font-extrabold rounded-full ${
                        isActive ? "bg-white text-[#0F75BC]" : "bg-[#0F75BC] text-white animate-pulse"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="space-y-1.5 pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setActiveTab("settings");
                setIsSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 text-[14px] font-bold rounded-xl transition-all duration-200 cursor-pointer ${
                activeTab === "settings"
                  ? "bg-[#0F75BC] text-white shadow-md shadow-blue-500/25"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              <Settings className="h-4 w-4 shrink-0" />
              <span>Settings</span>
            </button>
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(true)}
              className="w-full flex items-center gap-3 px-4 py-3 text-[14px] font-bold rounded-xl transition-all duration-200 text-slate-600 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col md:ml-64 w-full min-h-screen overflow-hidden">
        {/* Top Navbar */}
        <header
          className="h-16 flex items-center justify-between px-4 md:px-8 border-b border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md z-40 shrink-0 shadow-2xs"
        >
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="md:hidden p-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-extrabold text-slate-900 dark:text-white hidden sm:block">{activeItem?.label}</h1>
          </div>

          <div className="flex items-center gap-3 md:gap-5">
            {/* Search Bar */}
            <div className="hidden md:flex items-center relative">
              <Search className="h-4 w-4 absolute left-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search portal..."
                className="pl-9 pr-4 py-2 rounded-xl text-xs font-semibold outline-none w-64 transition-all focus:ring-2 focus:ring-[#0F75BC]/30 focus:border-[#0F75BC] bg-slate-100/70 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 placeholder:text-slate-400"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1.5 md:gap-2.5 border-r border-slate-200 dark:border-slate-800 pr-3 md:pr-5">
              {onToggleTheme && (
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </button>
              )}
              <button
                type="button"
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors relative"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#0F75BC] ring-2 ring-white dark:ring-slate-900"></span>
              </button>
              <button
                type="button"
                className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors hidden sm:block"
              >
                <MessageSquare className="h-4 w-4" />
              </button>
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsProfileOpen(!isProfileOpen)}
                className="flex items-center gap-3 hover:opacity-90 transition-all cursor-pointer p-1 rounded-xl hover:bg-slate-100/60 dark:hover:bg-slate-800/60"
              >
                <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#0F75BC] to-[#0A5A91] flex items-center justify-center text-white font-extrabold shadow-md shadow-blue-500/20 text-sm">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="hidden md:flex flex-col items-start">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">{user.name}</span>
                  <span className="text-[10px] font-bold text-[#0F75BC] leading-tight">
                    {role} Profile
                  </span>
                </div>
                <ChevronDown className="h-3.5 w-3.5 hidden md:block text-slate-400" />
              </button>

              {isProfileOpen && (
                <div
                  className="absolute right-0 mt-3 w-60 rounded-2xl shadow-2xl shadow-slate-900/10 overflow-hidden border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 z-50 animate-in fade-in slide-in-from-top-2 duration-200"
                >
                  <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">{user.name}</p>
                    <p className="text-[11px] truncate text-slate-500 font-medium mt-0.5">
                      {user.email || "No email provided"}
                    </p>
                  </div>
                  <div className="p-2 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("settings");
                        setIsProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <User className="h-4 w-4 text-[#0F75BC]" />
                      My Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowLogoutConfirm(true);
                        setIsProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                    >
                      <LogOut className="h-4 w-4" />
                      Logout Account
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Content Area */}
        <main className="flex-1 overflow-auto p-4 md:p-8">
          <div className="mx-auto max-w-7xl animate-in fade-in slide-in-from-bottom-4 duration-500 pb-16">
            {children}
          </div>
        </main>
      </div>

      {/* Logout Confirmation Modal */}
      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border border-slate-100 dark:border-slate-800 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto border border-red-100 dark:border-red-900/50">
              <LogOut className="w-7 h-7" />
            </div>
            <div className="text-center space-y-2">
              <h3 className="font-extrabold text-xl text-slate-900 dark:text-white">Confirm Logout</h3>
              <p className="text-slate-600 dark:text-slate-400 text-sm font-semibold">
                Are you sure you want to logout?
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 h-12 rounded-xl border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  setShowLogoutConfirm(false);
                  onLogout();
                }}
                className="flex-1 h-12 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold shadow-lg shadow-red-500/20"
              >
                Logout
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
