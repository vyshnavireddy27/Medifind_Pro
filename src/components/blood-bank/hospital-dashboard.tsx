import { useState, useEffect } from "react";
import { 
  Building2, Droplets, MapPin, Users, Mail, AlertTriangle, 
  PlusCircle, Search, Activity, RefreshCw, ClipboardList, Map, HeartPulse, CheckCircle2, ShieldCheck, Trash2,
  Settings, Lock, Bell, Sliders, Shield, LogOut, Key, Info, HelpCircle, PhoneCall, Check, UserCircle, FileText,
  MessageSquare, Clock, Layers, ArrowRight, Share2, Radio, HeartHandshake, Bot
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { 
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, 
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle 
} from "@/components/ui/alert-dialog";
import { BloodRequestForm } from "./blood-request-form";
import { RequestBloodPage } from "./request-blood-page";
import { PatientRecords } from "./patient-records";
import { BloodCompatibility } from "./blood-compatibility";
import { RequestTracker } from "./request-tracker";
import { BloodDashboard } from "./blood-dashboard";
import { RecentCommunications } from "./recent-communications";
import { DonationHistorySection } from "./donation-history-section";
import { HospitalAIAssistant } from "./hospital-ai-assistant";
import { DashboardLayout, SidebarItem } from "./dashboard-layout";
import { HospitalActivityLogComponent } from "./hospital-activity-log";
import { toast } from "sonner";
import { 
  updateBloodInventory, deleteBloodInventoryRecord, getAdminHospitals, getCommunicationLogs, getAllBloodRequests, getAdminDonors, fetchHospitalInventory, fetchAllBloodInventory, logHospitalActivity
} from "@/lib/blood-bank.functions";

type HospitalDashboardProps = {
  hospitalSession: any;
  onLogout: () => void;
};

export function HospitalDashboard({ hospitalSession, onLogout }: HospitalDashboardProps) {
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [settingsTab, setSettingsTab] = useState<string>("profile");
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [networkInventory, setNetworkInventory] = useState<any[]>([]);
  const [donorsCount, setDonorsCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  // Hospital profile settings state
  const [profileName, setProfileName] = useState<string>("");
  const [profileEmail, setProfileEmail] = useState<string>("");
  const [profilePhone, setProfilePhone] = useState<string>("");
  const [profileAddress, setProfileAddress] = useState<string>("");
  const [profileCity, setProfileCity] = useState<string>("");
  const [profileState, setProfileState] = useState<string>("");
  const [profileRegNo, setProfileRegNo] = useState<string>("");
  const [profileLicense, setProfileLicense] = useState<string>("");

  // Account / Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(true);

  // Notification toggles
  const [notifyRequests, setNotifyRequests] = useState(true);
  const [notifyEmergency, setNotifyEmergency] = useState(true);
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [notifySms, setNotifySms] = useState(true);

  // Blood bank settings
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(5);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [autoSync, setAutoSync] = useState(true);

  useEffect(() => {
    if (hospitalSession) {
      setProfileName(hospitalSession.name || "");
      setProfileEmail(hospitalSession.email || "");
      setProfilePhone(hospitalSession.phone || hospitalSession.contact || "+1 (555) 234-5678");
      setProfileAddress(hospitalSession.address || "123 Healthcare Ave, Suite 400");
      setProfileCity(hospitalSession.city || "Metropolis");
      setProfileState(hospitalSession.state || "State");
      setProfileRegNo(hospitalSession.regNo || "HOSP-2024-9842");
      setProfileLicense(hospitalSession.license || "LIC-BB-88391");
    }
  }, [hospitalSession]);

  // Saved stock from database displayed on the card badges
  const [savedStock, setSavedStock] = useState<Record<string, number>>({
    "A+": 0, "A-": 0, "B+": 0, "B-": 0, "AB+": 0, "AB-": 0, "O+": 0, "O-": 0,
  });
  // Local editable stock inputs for each blood group (resets to 0 after successful update)
  const [stockInput, setStockInput] = useState<Record<string, number>>({
    "A+": 0, "A-": 0, "B+": 0, "B-": 0, "AB+": 0, "AB-": 0, "O+": 0, "O-": 0,
  });
  const [lastUpdatedMap, setLastUpdatedMap] = useState<Record<string, string>>({});
  const [inventoryRecords, setInventoryRecords] = useState<any[]>([]);
  const [searchGroup, setSearchGroup] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("All");

  const loadData = async () => {
    setLoading(true);
    try {
      const results = await Promise.allSettled([
        getAdminHospitals(),
        getCommunicationLogs(),
        getAllBloodRequests(),
        getAdminDonors(),
        fetchHospitalInventory({ data: { hospitalId: hospitalSession?.id } }),
        fetchAllBloodInventory(),
      ]);

      const getValue = <T,>(res: PromiseSettledResult<T>, fallback: T): T =>
        res.status === "fulfilled" ? res.value : fallback;

      const allHospitals = getValue(results[0], []);
      const allLogs = getValue(results[1], []);
      const allReqs = getValue(results[2], []);
      const allDonors = getValue(results[3], []);
      const hospInv = getValue(results[4], []);
      const allInv = getValue(results[5], []);

      setHospitals(Array.isArray(allHospitals) ? allHospitals : []);
      setLogs(Array.isArray(allLogs) ? allLogs : []);
      setRequests(Array.isArray(allReqs) ? allReqs : []);
      setDonorsCount(Array.isArray(allDonors) ? allDonors.length : 0);
      setNetworkInventory(Array.isArray(allInv) ? allInv : []);

      const initialSavedStock: Record<string, number> = {
        "A+": 0, "A-": 0, "B+": 0, "B-": 0, "AB+": 0, "AB-": 0, "O+": 0, "O-": 0,
      };
      const updatedMap: Record<string, string> = {};
      if (Array.isArray(hospInv)) {
        hospInv.forEach((item: any) => {
          const qty = item.available !== undefined ? item.available : (item.availableUnits || 0);
          initialSavedStock[item.bloodGroup] = Math.max(0, qty);
          if (item.lastUpdated) {
            updatedMap[item.bloodGroup] = item.lastUpdated;
          }
        });

        hospInv.sort((a: any, b: any) => {
          const tA = a.lastUpdated ? new Date(a.lastUpdated).getTime() : 0;
          const tB = b.lastUpdated ? new Date(b.lastUpdated).getTime() : 0;
          return tB - tA;
        });
      }

      setSavedStock(initialSavedStock);
      setLastUpdatedMap(updatedMap);
      setInventoryRecords(Array.isArray(hospInv) ? hospInv : []);
    } catch (e) {
      console.error("Hospital dashboard data load error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [hospitalSession]);

  const [recordToDelete, setRecordToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const handleDeleteRecord = async () => {
    if (!recordToDelete) return;
    setIsDeleting(true);
    try {
      const res = await deleteBloodInventoryRecord({ data: { bloodGroup: recordToDelete as any } });
      if (res.success) {
        toast.success("Inventory record deleted successfully.", { duration: 3500 });
        setSavedStock((prev) => ({ ...prev, [recordToDelete]: 0 }));
        setStockInput((prev) => ({ ...prev, [recordToDelete]: 0 }));
        setInventoryRecords((prev) => prev.filter((r) => r.bloodGroup !== recordToDelete));

        const hospInv = await fetchHospitalInventory({ data: { hospitalId: hospitalSession?.id } });
        const initialStock: Record<string, number> = {
          "A+": 0, "A-": 0, "B+": 0, "B-": 0, "AB+": 0, "AB-": 0, "O+": 0, "O-": 0,
        };
        const updatedMap: Record<string, string> = {};
        hospInv.forEach((item: any) => {
          const qty = item.available !== undefined ? item.available : (item.availableUnits || 0);
          initialStock[item.bloodGroup] = Math.max(0, qty);
          if (item.lastUpdated) {
            updatedMap[item.bloodGroup] = item.lastUpdated;
          }
        });
        hospInv.sort((a: any, b: any) => {
          const tA = a.lastUpdated ? new Date(a.lastUpdated).getTime() : 0;
          const tB = b.lastUpdated ? new Date(b.lastUpdated).getTime() : 0;
          return tB - tA;
        });

        setSavedStock(initialStock);
        setLastUpdatedMap(updatedMap);
        setInventoryRecords(hospInv);
      } else {
        toast.error("Failed to delete inventory record.", { duration: 3500 });
      }
    } catch (err) {
      console.error("Error deleting inventory record:", err);
      toast.error("Error deleting inventory record.", { duration: 3500 });
    } finally {
      setIsDeleting(false);
      setRecordToDelete(null);
    }
  };

  const handleUpdateStock = async (bloodGroup: string) => {
    const units = Math.max(0, stockInput[bloodGroup] || 0);
    const nowIso = new Date().toISOString();

    try {
      // 1. Persist to database server
      const res = await updateBloodInventory({
        data: {
          bloodGroup: bloodGroup as any,
          available: units,
          hospitalId: hospitalSession?.id,
          hospitalName: hospitalSession?.name,
        }
      });

      if (res.success) {
        // 2. Immediately update displayed saved stock badge and inventory table
        setSavedStock((prev) => ({
          ...prev,
          [bloodGroup]: units,
        }));
        setLastUpdatedMap((prev) => ({
          ...prev,
          [bloodGroup]: nowIso,
        }));

        setInventoryRecords((prev) => {
          const existingIdx = prev.findIndex((i) => i.bloodGroup === bloodGroup);
          const updated = [...prev];
          if (existingIdx >= 0) {
            updated[existingIdx] = {
              ...updated[existingIdx],
              available: units,
              availableUnits: units,
              lastUpdated: nowIso,
            };
          } else {
            updated.unshift({
              hospitalId: hospitalSession.id,
              hospitalName: hospitalSession.name,
              bloodGroup,
              available: units,
              availableUnits: units,
              reserved: 0,
              required: 0,
              lastUpdated: nowIso,
            });
          }
          return updated.sort((a, b) => {
            const tA = a.lastUpdated ? new Date(a.lastUpdated).getTime() : 0;
            const tB = b.lastUpdated ? new Date(b.lastUpdated).getTime() : 0;
            return tB - tA;
          });
        });

        // 3. Reset ONLY the editable input field back to 0 after successful update
        setStockInput((prev) => ({
          ...prev,
          [bloodGroup]: 0,
        }));

        toast.success("Blood stock updated successfully.", {
          duration: 3500,
        });

        // 4. Re-fetch fresh inventory from backend to remain synchronized
        try {
          const hospInv = await fetchHospitalInventory({ data: { hospitalId: hospitalSession?.id } });
          const initialStock: Record<string, number> = {
            "A+": 0, "A-": 0, "B+": 0, "B-": 0, "AB+": 0, "AB-": 0, "O+": 0, "O-": 0,
          };
          const updatedMap: Record<string, string> = {};
          hospInv.forEach((item: any) => {
            const qty = item.available !== undefined ? item.available : (item.availableUnits || 0);
            initialStock[item.bloodGroup] = Math.max(0, qty);
            if (item.lastUpdated) {
              updatedMap[item.bloodGroup] = item.lastUpdated;
            }
          });
          hospInv.sort((a: any, b: any) => {
            const tA = a.lastUpdated ? new Date(a.lastUpdated).getTime() : 0;
            const tB = b.lastUpdated ? new Date(b.lastUpdated).getTime() : 0;
            return tB - tA;
          });

          setSavedStock(initialStock);
          setLastUpdatedMap(updatedMap);
          setInventoryRecords(hospInv);
        } catch (err) {
          console.error("Error background refreshing inventory:", err);
        }
      } else {
        // If update fails, do NOT reset input to 0, keep entered value and show error
        toast.error(res.error || "Failed to update blood stock.", {
          duration: 3500,
        });
      }
    } catch (err) {
      console.error("Error updating stock:", err);
      toast.error("Failed to update blood stock.", {
        duration: 3500,
      });
    }
  };

  const sidebarItems: SidebarItem[] = [
    { id: "dashboard", label: "Overview", icon: Building2 },
    { id: "request", label: "Create Request", icon: PlusCircle },
    { id: "patients", label: "Patient Records", icon: Users },
    { id: "compatibility", label: "Blood Inventory & Compatibility", icon: Layers },
    { id: "request_blood", label: "Request Blood", icon: Droplets },
    { id: "tracker", label: "Track Requests", icon: Activity },
    { id: "inventory", label: "Blood Stock", icon: Building2 },
    { id: "donation_history", label: "Donation History", icon: Droplets },
    { id: "logs", label: "Common Logs", icon: ClipboardList },
    { id: "communications", label: "Recent Hospital Communications", icon: MessageSquare },
    { id: "ai_assistant", label: "AI Assistant", icon: Bot },
  ];

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center flex-col gap-4 bg-background">
        <RefreshCw className="h-10 w-10 animate-spin text-[#0F75BC]" />
        <p className="text-xl text-muted-foreground font-medium">Loading hospital portal...</p>
      </div>
    );
  }

  const myHospInfo = hospitals.find((h) => h.id === hospitalSession.id) || hospitalSession;

  // Calculate stats for summary cards
  const activeRequestsList = requests.filter(
    (r) => r.status !== "Fulfilled" && r.status !== "Cancelled" && r.status !== "Expired"
  );
  const activeRequestsCount = activeRequestsList.length;

  const registeredPatientsCount = new Set(
    requests
      .map((r) => (r.patientName || r.patientDetails?.name || "").trim().toLowerCase())
      .filter(Boolean)
  ).size || requests.length;

  const emergencyRequestsCount = activeRequestsList.filter(
    (r) => r.priority === "Emergency" || r.priority === "Critical"
  ).length;

  const bloodUnitsRequired = activeRequestsList.reduce(
    (sum, r) => sum + (Number(r.unitsRequired) || 0),
    0
  );

  const totalAvailableUnits = Object.values(savedStock).reduce(
    (sum, count) => sum + (Number(count) || 0),
    0
  );

  const pendingRequestsCount = requests.filter(
    (r) =>
      r.status === "Pending" ||
      r.status === "Searching" ||
      r.status === "Verification Pending" ||
      (!r.status && r.verificationStatus !== "Rejected")
  ).length;

  const acceptedRequestsCount = requests.filter(
    (r) =>
      r.status === "Hospital Contacted" ||
      r.status === "Donor Contacted" ||
      r.status === "Accepted" ||
      (r.hospitalResponses && r.hospitalResponses.some((hr: any) => hr.responseStatus === "Accepted"))
  ).length;

  const partiallyFulfilledCount = requests.filter(
    (r) => r.status === "Partially Fulfilled"
  ).length;

  const fulfilledRequestsCount = requests.filter(
    (r) => r.status === "Fulfilled" || r.status === "Blood Found"
  ).length;

  return (
    <DashboardLayout
      role="Hospital"
      user={{ name: myHospInfo.name, email: myHospInfo.email }}
      sidebarItems={sidebarItems}
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      onLogout={onLogout}
    >
      <div className="space-y-8 animate-in fade-in duration-500 pb-12">
        {/* TAB 1: HOSPITAL OVERVIEW (HOME) */}
        {activeTab === "dashboard" && (
          <div className="space-y-[56px] animate-in fade-in duration-300">
            {/* 1. FIRST SECTION — WELCOME */}
            <div className="relative rounded-[2.25rem] bg-gradient-to-br from-[#0F75BC] via-[#1588d6] to-[#0A5A91] text-white p-8 md:p-10 overflow-hidden shadow-2xl border border-blue-400/20">
              <div className="absolute right-0 top-0 w-1/2 h-full opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] pointer-events-none" />

              <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-8 md:gap-12">
                {/* Left: Heading & Subheading */}
                <div className="flex-1 min-w-0">
                  <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold mb-3 tracking-tight drop-shadow-sm">
                    Welcome back, {myHospInfo.name || "Hospital"}!
                  </h1>
                  <p className="text-blue-100 text-base md:text-lg font-medium max-w-2xl leading-relaxed">
                    MediFind helps your hospital coordinate blood requirements, monitor availability, and connect with the blood network when additional support is needed.
                  </p>
                </div>

                {/* Right: Clean Healthcare Visual */}
                <div className="shrink-0 w-full md:w-64 bg-white/10 backdrop-blur-md border border-white/20 rounded-3xl p-6 flex flex-col items-center justify-center text-center shadow-inner min-h-[140px]">
                  <div className="relative flex items-center justify-center mb-2">
                    <div className="absolute w-20 h-20 rounded-full bg-white/15 animate-ping opacity-30" />
                    <div className="w-16 h-16 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shadow-md">
                      <HeartPulse className="w-9 h-9 text-white drop-shadow-md animate-pulse" />
                    </div>
                  </div>
                  <span className="text-xs font-extrabold uppercase tracking-widest text-blue-100">Blood Bank Network</span>
                </div>
              </div>
            </div>

            {/* 2. SECOND SECTION — HOSPITAL OVERVIEW (4 SUMMARY CARDS) */}
            <div className="space-y-6">
              <div>
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-blue-50 dark:bg-blue-950/60 rounded-full text-[#0F75BC] dark:text-blue-400 font-bold text-xs mb-2 border border-blue-100 dark:border-blue-900/50">
                  <Activity className="w-3.5 h-3.5" />
                  <span>Real-time Summary</span>
                </div>
                <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-foreground tracking-tight">
                  Hospital Overview
                </h2>
                <p className="text-sm md:text-base text-slate-500 dark:text-muted-foreground font-medium mt-1">
                  Key operational metrics and active patient requirements across your hospital.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
                {/* 1. Active Requests */}
                <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[1.75rem] overflow-hidden bg-white dark:bg-card hover:-translate-y-1 hover:shadow-2xl transition-all duration-300">
                  <CardContent className="p-6 md:p-7 flex flex-col justify-between h-full space-y-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-muted-foreground mb-3">
                        Active Requests
                      </p>
                      <div className="flex items-center justify-between">
                        <h3 className="text-3xl font-extrabold text-slate-900 dark:text-foreground tracking-tight">
                          {activeRequestsCount}
                        </h3>
                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-[#0F75BC] shrink-0">
                          <Activity className="w-5 h-5" />
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-muted-foreground font-medium leading-relaxed">
                      Pending & active blood requests
                    </p>
                  </CardContent>
                </Card>

                {/* 2. Registered Patients */}
                <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[1.75rem] overflow-hidden bg-white dark:bg-card hover:-translate-y-1 hover:shadow-2xl transition-all duration-300">
                  <CardContent className="p-6 md:p-7 flex flex-col justify-between h-full space-y-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-muted-foreground mb-3">
                        Registered Patients
                      </p>
                      <div className="flex items-center justify-between">
                        <h3 className="text-3xl font-extrabold text-slate-900 dark:text-foreground tracking-tight">
                          {registeredPatientsCount}
                        </h3>
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 flex items-center justify-center text-indigo-600 shrink-0">
                          <Users className="w-5 h-5" />
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-muted-foreground font-medium leading-relaxed">
                      Patient records in database
                    </p>
                  </CardContent>
                </Card>

                {/* 3. Emergency Requests */}
                <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[1.75rem] overflow-hidden bg-white dark:bg-card hover:-translate-y-1 hover:shadow-2xl transition-all duration-300">
                  <CardContent className="p-6 md:p-7 flex flex-col justify-between h-full space-y-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-muted-foreground mb-3">
                        Emergency Requests
                      </p>
                      <div className="flex items-center justify-between">
                        <h3 className="text-3xl font-extrabold text-slate-900 dark:text-foreground tracking-tight">
                          {emergencyRequestsCount}
                        </h3>
                        <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 flex items-center justify-center text-amber-600 shrink-0">
                          <AlertTriangle className="w-5 h-5" />
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-muted-foreground font-medium leading-relaxed">
                      Urgent & critical priority cases
                    </p>
                  </CardContent>
                </Card>

                {/* 4. Blood Units Required */}
                <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[1.75rem] overflow-hidden bg-white dark:bg-card hover:-translate-y-1 hover:shadow-2xl transition-all duration-300">
                  <CardContent className="p-6 md:p-7 flex flex-col justify-between h-full space-y-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-muted-foreground mb-3">
                        Blood Units Required
                      </p>
                      <div className="flex items-center justify-between">
                        <h3 className="text-3xl font-extrabold text-slate-900 dark:text-foreground tracking-tight">
                          {bloodUnitsRequired} Units
                        </h3>
                        <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 flex items-center justify-center text-red-600 shrink-0">
                          <Droplets className="w-5 h-5" />
                        </div>
                      </div>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-muted-foreground font-medium leading-relaxed">
                      Total units needed for active cases
                    </p>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* 3. THIRD SECTION — HOW IT WORKS */}
            <div className="space-y-6">
              <div>
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-blue-50 dark:bg-blue-950/60 rounded-full text-[#0F75BC] dark:text-blue-400 font-bold text-xs mb-2 border border-blue-100 dark:border-blue-900/50">
                  <Activity className="w-3.5 h-3.5" />
                  <span>Workflow Overview</span>
                </div>
                <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-foreground tracking-tight">
                  How MediFind Supports Your Hospital
                </h2>
                <p className="text-sm md:text-base text-slate-500 dark:text-muted-foreground font-medium mt-1 max-w-3xl leading-relaxed">
                  From identifying a blood requirement to coordinating with the network, MediFind keeps every step connected.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
                {/* Step 1: Create Request */}
                <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card hover:-translate-y-1 hover:shadow-2xl transition-all duration-300 flex flex-col justify-between overflow-hidden">
                  <CardContent className="p-7 flex flex-col justify-between h-full space-y-4">
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F75BC] bg-blue-50 dark:bg-blue-950/50 px-2.5 py-0.5 rounded-full border border-blue-100 dark:border-blue-900/40">
                          Step 1
                        </span>
                        <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#0F75BC] flex items-center justify-center border border-blue-100 dark:border-blue-900/40 shadow-2xs">
                          <PlusCircle className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-foreground">
                        Create Request
                      </h3>
                      <p className="text-[17px] text-slate-600 dark:text-muted-foreground font-medium leading-relaxed">
                        Enter the patient's blood requirement and request the required units.
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* Step 2: Check Availability */}
                <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card hover:-translate-y-1 hover:shadow-2xl transition-all duration-300 flex flex-col justify-between overflow-hidden">
                  <CardContent className="p-7 flex flex-col justify-between h-full space-y-4">
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 px-2.5 py-0.5 rounded-full border border-indigo-100 dark:border-indigo-900/40">
                          Step 2
                        </span>
                        <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center border border-indigo-100 dark:border-indigo-900/40 shadow-2xs">
                          <Droplets className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-foreground">
                        Check Availability
                      </h3>
                      <p className="text-[17px] text-slate-600 dark:text-muted-foreground font-medium leading-relaxed">
                        Check your hospital's available blood stock and compatibility.
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* Step 3: Network Coordination */}
                <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card hover:-translate-y-1 hover:shadow-2xl transition-all duration-300 flex flex-col justify-between overflow-hidden">
                  <CardContent className="p-7 flex flex-col justify-between h-full space-y-4">
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-teal-600 bg-teal-50 dark:bg-teal-950/50 px-2.5 py-0.5 rounded-full border border-teal-100 dark:border-teal-900/40">
                          Step 3
                        </span>
                        <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 flex items-center justify-center border border-teal-100 dark:border-teal-900/40 shadow-2xs">
                          <Share2 className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-foreground">
                        Network Coordination
                      </h3>
                      <p className="text-[17px] text-slate-600 dark:text-muted-foreground font-medium leading-relaxed">
                        If additional blood is required, the request is shared with eligible hospitals in the MediFind network.
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* Step 4: Fulfill the Need */}
                <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card hover:-translate-y-1 hover:shadow-2xl transition-all duration-300 flex flex-col justify-between overflow-hidden">
                  <CardContent className="p-7 flex flex-col justify-between h-full space-y-4">
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-0.5 rounded-full border border-emerald-100 dark:border-emerald-900/40">
                          Step 4
                        </span>
                        <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/40 shadow-2xs">
                          <CheckCircle2 className="w-5 h-5" />
                        </div>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-foreground">
                        Fulfill the Need
                      </h3>
                      <p className="text-[17px] text-slate-600 dark:text-muted-foreground font-medium leading-relaxed">
                        Track the response, coordinate the transfer, and mark the request as fulfilled.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* 4. FOURTH SECTION — HOSPITAL BLOOD CARE CENTER */}
            <div className="space-y-6">
              <div>
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-blue-50 dark:bg-blue-950/60 rounded-full text-[#0F75BC] dark:text-blue-400 font-bold text-xs mb-2 border border-blue-100 dark:border-blue-900/50">
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Blood Care Center</span>
                </div>
                <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-foreground tracking-tight">
                  Hospital Blood Care Center
                </h2>
                <p className="text-sm md:text-base text-slate-500 dark:text-muted-foreground font-medium mt-1 max-w-3xl leading-relaxed">
                  A clear view of how your hospital supports safe, timely, and coordinated blood care.
                </p>
              </div>

              {/* 3 Professional Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
                {/* 1. Patient-Centered Requests */}
                <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card hover:-translate-y-1 hover:shadow-2xl transition-all duration-300 flex flex-col justify-between overflow-hidden">
                  <CardContent className="p-7 flex flex-col justify-between h-full space-y-4">
                    <div className="space-y-3.5">
                      <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#0F75BC] flex items-center justify-center border border-blue-100 dark:border-blue-900/40 shadow-2xs">
                        <FileText className="w-5 h-5" />
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-foreground">
                        Patient-Centered Requests
                      </h3>
                      <p className="text-[17px] text-slate-600 dark:text-muted-foreground font-medium leading-relaxed">
                        Record the blood requirement for each patient and keep every request organized and traceable.
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* 2. Verified Blood Availability */}
                <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card hover:-translate-y-1 hover:shadow-2xl transition-all duration-300 flex flex-col justify-between overflow-hidden">
                  <CardContent className="p-7 flex flex-col justify-between h-full space-y-4">
                    <div className="space-y-3.5">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center border border-emerald-100 dark:border-emerald-900/40 shadow-2xs">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-foreground">
                        Verified Blood Availability
                      </h3>
                      <p className="text-[17px] text-slate-600 dark:text-muted-foreground font-medium leading-relaxed">
                        Maintain accurate hospital blood-stock information to support timely decisions when blood is needed.
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* 3. Connected Hospital Support */}
                <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card hover:-translate-y-1 hover:shadow-2xl transition-all duration-300 flex flex-col justify-between overflow-hidden">
                  <CardContent className="p-7 flex flex-col justify-between h-full space-y-4">
                    <div className="space-y-3.5">
                      <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center border border-indigo-100 dark:border-indigo-900/40 shadow-2xs">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-foreground">
                        Connected Hospital Support
                      </h3>
                      <p className="text-[17px] text-slate-600 dark:text-muted-foreground font-medium leading-relaxed">
                        Coordinate with eligible hospitals across the MediFind network when additional blood support is required.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* 5. FIFTH SECTION — HOSPITAL READINESS */}
            <div className="space-y-6">
              <div>
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-blue-50 dark:bg-blue-950/60 rounded-full text-[#0F75BC] dark:text-blue-400 font-bold text-xs mb-2 border border-blue-100 dark:border-blue-900/50">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Hospital Readiness</span>
                </div>
                <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-foreground tracking-tight">
                  Hospital Readiness
                </h2>
                <p className="text-sm md:text-base text-slate-500 dark:text-muted-foreground font-medium mt-1 max-w-3xl leading-relaxed">
                  Stay prepared by keeping blood availability, patient requirements, and hospital coordination up to date.
                </p>
              </div>

              {/* 3 Compact Information Points */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
                {/* 1. Blood Availability */}
                <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card hover:-translate-y-1 hover:shadow-2xl transition-all duration-300 flex flex-col justify-between overflow-hidden">
                  <CardContent className="p-7 flex flex-col justify-between h-full space-y-4">
                    <div className="space-y-3.5">
                      <div className="w-10 h-10 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#0F75BC] flex items-center justify-center border border-blue-100 dark:border-blue-900/40 shadow-2xs">
                        <Droplets className="w-5 h-5" />
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-foreground">
                        Blood Availability
                      </h3>
                      <p className="text-[17px] text-slate-600 dark:text-muted-foreground font-medium leading-relaxed">
                        Keep current hospital stock accurate.
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* 2. Patient Requirements */}
                <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card hover:-translate-y-1 hover:shadow-2xl transition-all duration-300 flex flex-col justify-between overflow-hidden">
                  <CardContent className="p-7 flex flex-col justify-between h-full space-y-4">
                    <div className="space-y-3.5">
                      <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center border border-indigo-100 dark:border-indigo-900/40 shadow-2xs">
                        <FileText className="w-5 h-5" />
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-foreground">
                        Patient Requirements
                      </h3>
                      <p className="text-[17px] text-slate-600 dark:text-muted-foreground font-medium leading-relaxed">
                        Keep blood requests organized and traceable.
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* 3. Network Coordination */}
                <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card hover:-translate-y-1 hover:shadow-2xl transition-all duration-300 flex flex-col justify-between overflow-hidden">
                  <CardContent className="p-7 flex flex-col justify-between h-full space-y-4">
                    <div className="space-y-3.5">
                      <div className="w-10 h-10 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 flex items-center justify-center border border-teal-100 dark:border-teal-900/40 shadow-2xs">
                        <Share2 className="w-5 h-5" />
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-foreground">
                        Network Coordination
                      </h3>
                      <p className="text-[17px] text-slate-600 dark:text-muted-foreground font-medium leading-relaxed">
                        Connect with the MediFind network when additional support is required.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* 6. SIXTH SECTION — READY TO COORDINATE (HOSPITAL CALLOUT CARD) */}
            <div className="w-full relative overflow-hidden rounded-[2.25rem] bg-gradient-to-r from-blue-50/80 via-white to-blue-50/50 dark:from-card dark:via-card dark:to-card border border-blue-100 dark:border-border/80 shadow-sm p-6 sm:p-7 md:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
              {/* Subtle Healthcare Watermark Element */}
              <div className="absolute right-24 -bottom-10 pointer-events-none opacity-[0.06] text-[#0F75BC] select-none hidden sm:block">
                <HeartPulse className="w-48 h-48" />
              </div>
              <div className="absolute top-1/2 -right-10 -translate-y-1/2 w-64 h-64 bg-blue-400/10 rounded-full blur-3xl pointer-events-none" />

              {/* Left: Refined Circular Icon + Vertical Text Hierarchy */}
              <div className="relative z-10 flex items-center gap-4 sm:gap-5">
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#0F75BC] to-[#0A5A91] text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-500/20 ring-4 ring-blue-100/60 dark:ring-blue-900/40">
                  <HeartPulse className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h4 className="text-slate-900 dark:text-foreground font-bold text-[22px] tracking-tight leading-snug">
                    Ready to Coordinate. Ready to Respond. Ready to Support.
                  </h4>
                  <p className="text-slate-600 dark:text-muted-foreground text-[16px] font-medium mt-1 leading-relaxed max-w-2xl">
                    Your hospital plays an important role in keeping blood requirements coordinated, availability updated, and patient support moving through the MediFind network.
                  </p>
                </div>
              </div>

              {/* Right: Network Hospital Badge */}
              <div className="relative z-10 shrink-0 self-start sm:self-center">
                <Badge className="bg-[#0F75BC] hover:bg-[#0A5A91] text-white font-extrabold px-4 py-2.5 rounded-xl text-[13px] sm:text-[14px] shadow-xs border-none tracking-wide flex items-center gap-1.5 transition-colors">
                  <ShieldCheck className="w-4 h-4" />
                  <span>MediFind Network Hospital</span>
                </Badge>
              </div>
            </div>
          </div>
        )}


        {/* TAB 1.5: REQUEST BLOOD */}
        {activeTab === "request_blood" && (
          <RequestBloodPage
            hospitalSession={hospitalSession}
            onCreateRequestClick={() => setActiveTab("request")}
            onRequestUpdated={loadData}
          />
        )}

        {/* TAB 2: CREATE REQUEST */}
        {activeTab === "request" && (
          <div className="space-y-6">
            <h2 className="text-[28px] md:text-[32px] font-bold text-slate-900 dark:text-foreground tracking-tight">Create Blood Request</h2>
            <Card className="shadow-xl shadow-slate-200/40 border-none rounded-[2rem] overflow-hidden bg-white dark:bg-card">
              <CardContent className="p-8">
                <BloodRequestForm 
                  hospitalSession={hospitalSession}
                  onSuccess={() => {
                    toast.success("Request processed successfully!", { duration: 3500 });
                    setActiveTab("tracker");
                    loadData();
                  }}
                />
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB 2.5: PATIENT RECORDS */}
        {activeTab === "patients" && (
          <PatientRecords
            hospitalSession={hospitalSession}
            onCreateRequestClick={() => setActiveTab("request")}
          />
        )}

        {/* TAB: BLOOD INVENTORY & COMPATIBILITY */}
        {activeTab === "compatibility" && (
          <BloodCompatibility
            hospitalSession={hospitalSession}
            stockInput={savedStock}
            inventoryRecords={inventoryRecords}
            onStockUpdate={loadData}
          />
        )}

        {/* TAB 3: TRACKER */}
        {activeTab === "tracker" && (
          <RequestTracker 
            hospitalSession={hospitalSession}
            onCreateRequestClick={() => setActiveTab("request")}
          />
        )}

        {/* TAB 4: LOCAL INVENTORY */}
        {activeTab === "inventory" && (() => {
          const filteredTableRecords = inventoryRecords.filter((rec) => {
            const units = rec.available !== undefined ? rec.available : (rec.availableUnits || 0);

            // Rule: Do NOT show zero-stock rows (only display blood groups that currently have available units > 0)
            if (units <= 0) return false;

            const bgMatch = rec.bloodGroup.toLowerCase().includes(searchGroup.trim().toLowerCase());
            let status = "Available";
            if (units <= 5) status = "Low Stock";

            const statusMatch = filterStatus === "All" || status === filterStatus;
            return bgMatch && statusMatch;
          });

          return (
            <div className="space-y-[40px] animate-in fade-in duration-300">
              <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
                <Droplets className="w-8 h-8 text-[#0F75BC]" />
                Local Hospital Stock
              </h2>

              <Card className="shadow-xl shadow-slate-200/40 border border-slate-100 rounded-[2.25rem] bg-white overflow-hidden">
                <CardContent className="p-8 md:p-10 space-y-8">
                  <div>
                    <h3 className="font-extrabold text-2xl text-slate-900">Blood Inventory Management</h3>
                    <p className="text-base text-slate-500 mt-1 font-semibold">Update available stock counts physically located inside your hospital's blood bank storage.</p>
                  </div>

                  <div className="grid gap-6 sm:grid-cols-2 md:grid-cols-4 items-stretch">
                    {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                      <div key={bg} className="p-6 rounded-2xl border border-slate-200/80 bg-slate-50/60 hover:bg-white shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col justify-between space-y-4">
                        <div className="flex justify-between items-center">
                          <strong className="text-3xl font-black text-[#0F75BC]">{bg}</strong>
                          <Badge className="text-sm px-3 py-1 bg-blue-50 text-[#0F75BC] border border-blue-100 font-extrabold rounded-full">
                            {savedStock[bg] !== undefined ? savedStock[bg] : 0} Units
                          </Badge>
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Current Stock</p>
                          <div className="flex gap-3">
                            <Input
                              type="number"
                              min="0"
                              placeholder="Qty"
                              value={stockInput[bg] !== undefined ? stockInput[bg] : ""}
                              onChange={(e) => setStockInput({...stockInput, [bg]: Math.max(0, parseInt(e.target.value) || 0)})}
                              className="text-base h-11 rounded-xl flex-1 focus:ring-2 focus:ring-[#0F75BC] bg-white border border-slate-200 text-slate-900 font-extrabold"
                            />
                            <Button 
                              onClick={() => handleUpdateStock(bg)}
                              className="bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-extrabold text-sm h-11 px-5 rounded-xl shrink-0 shadow-md transition-all hover:scale-[1.02] active:scale-95"
                            >
                              Update
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* INVENTORY RECORDS TABLE SECTION */}
              <Card className="shadow-xl shadow-slate-200/40 border border-slate-100 rounded-[2.25rem] bg-white overflow-hidden">
                <CardContent className="p-8 md:p-10 space-y-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <h3 className="font-extrabold text-2xl text-slate-900">
                        Inventory Records
                      </h3>
                      <p className="text-base text-slate-500 mt-1 font-semibold">
                        Real-time database log of blood stock entries for your hospital.
                      </p>
                    </div>

                    {/* Search & Filter Controls */}
                    <div className="flex flex-wrap items-center gap-3">
                      {/* Search by Blood Group */}
                      <div className="relative min-w-[200px]">
                        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <Input
                          type="text"
                          placeholder="Search Blood Group..."
                          value={searchGroup}
                          onChange={(e) => setSearchGroup(e.target.value)}
                          className="pl-9 h-11 rounded-xl bg-slate-50 border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-[#0F75BC]"
                        />
                      </div>

                      {/* Filter by Stock Status */}
                      <select
                        value={filterStatus}
                        onChange={(e) => setFilterStatus(e.target.value)}
                        className="h-11 rounded-xl bg-slate-50 border border-slate-200 px-3.5 text-sm font-semibold text-slate-700 outline-none focus:ring-2 focus:ring-[#0F75BC] cursor-pointer"
                      >
                        <option value="All">All Active Stock</option>
                        <option value="Available">Available (&gt;5 Units)</option>
                        <option value="Low Stock">Low Stock (1–5 Units)</option>
                      </select>
                    </div>
                  </div>

                  {/* Inventory Records Table Section */}
                  <div className="w-full border border-slate-200/80 rounded-2xl bg-white shadow-xs overflow-x-auto">
                    <table className="w-full text-left text-sm border-collapse min-w-[750px]">
                      <thead className="bg-slate-50/90 border-b border-slate-200/80">
                        <tr>
                          <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap">
                            Blood Group
                          </th>
                          <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap">
                            Available Units
                          </th>
                          <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap">
                            Hospital Name
                          </th>
                          <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap">
                            City
                          </th>
                          <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap">
                            State
                          </th>
                          <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap">
                            Last Updated Date &amp; Time
                          </th>
                          <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap">
                            Updated By (Hospital User)
                          </th>
                          <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap text-right">
                            Stock Status
                          </th>
                          <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap text-right">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {filteredTableRecords.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="px-4 py-8 text-center text-slate-400 font-medium text-sm">
                              No inventory records found matching your filters.
                            </td>
                          </tr>
                        ) : (
                          filteredTableRecords.map((rec: any) => {
                            const units = rec.available !== undefined ? rec.available : (rec.availableUnits || 0);
                            const formattedDate = rec.lastUpdated
                              ? new Date(rec.lastUpdated).toLocaleString("en-IN", {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : "Just now";

                            return (
                              <tr key={rec.bloodGroup} className="hover:bg-slate-50/60 transition-colors">
                                <td className="px-3.5 py-3 font-bold text-[#0F75BC] text-sm align-middle whitespace-nowrap">
                                  {rec.bloodGroup}
                                </td>
                                <td className="px-3.5 py-3 font-semibold text-slate-900 text-sm align-middle whitespace-nowrap">
                                  {units} Units
                                </td>
                                <td className="px-3.5 py-3 font-medium text-slate-800 text-sm align-middle whitespace-nowrap">
                                  {rec.hospitalName || hospitalSession.name}
                                </td>
                                <td className="px-3.5 py-3 font-medium text-slate-600 text-sm align-middle whitespace-nowrap">
                                  {hospitalSession.city || "Mumbai"}
                                </td>
                                <td className="px-3.5 py-3 font-medium text-slate-600 text-sm align-middle whitespace-nowrap">
                                  {hospitalSession.state || "Maharashtra"}
                                </td>
                                <td className="px-3.5 py-3 font-medium text-slate-600 text-sm align-middle whitespace-nowrap">
                                  {formattedDate}
                                </td>
                                <td className="px-3.5 py-3 font-medium text-slate-600 text-sm align-middle whitespace-nowrap">
                                  {hospitalSession.name || "Hospital Admin"}
                                </td>
                                <td className="px-3.5 py-3 text-right align-middle whitespace-nowrap">
                                  {units <= 5 ? (
                                    <Badge className="bg-amber-50 text-amber-600 border border-amber-200 font-semibold text-xs px-2.5 py-1">
                                      Low Stock
                                    </Badge>
                                  ) : (
                                    <Badge className="bg-emerald-50 text-emerald-600 border border-emerald-200 font-semibold text-xs px-2.5 py-1">
                                      Available
                                    </Badge>
                                  )}
                                </td>
                                <td className="px-3.5 py-3 text-right align-middle whitespace-nowrap">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setRecordToDelete(rec.bloodGroup)}
                                    className="h-7 px-2.5 rounded-lg text-xs font-semibold border-red-200 text-red-600 hover:bg-red-50 hover:scale-[1.02] active:scale-95 transition-all gap-1.5 cursor-pointer shadow-2xs"
                                  >
                                    <Trash2 className="w-3.5 h-3.5 text-red-600" />
                                    Remove
                                  </Button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </div>
          );
        })()}

        {/* TAB: DONATION HISTORY */}
        {activeTab === "donation_history" && (
          <DonationHistorySection
            hospitalId={hospitalSession?.id}
            hospitalSession={hospitalSession}
          />
        )}

        {/* TAB 5: COMMON LOGS / HOSPITAL ACTIVITY LOG */}
        {activeTab === "logs" && (
          <HospitalActivityLogComponent hospitalSession={hospitalSession} />
        )}

        {/* TAB: RECENT HOSPITAL COMMUNICATIONS */}
        {activeTab === "communications" && (
          <RecentCommunications hospitalSession={hospitalSession} />
        )}

        {/* TAB: AI ASSISTANT */}
        {activeTab === "ai_assistant" && (
          <HospitalAIAssistant hospitalSession={hospitalSession} />
        )}

        {/* TAB 6: SETTINGS */}
        {activeTab === "settings" && (
          <div className="max-w-6xl mx-auto w-full space-y-8 animate-in fade-in duration-500 pb-16">
            <div className="mb-2">
              <h2 className="font-extrabold text-3xl md:text-4xl text-slate-900 dark:text-foreground tracking-tight">Hospital Settings</h2>
              <p className="text-base md:text-lg text-slate-500 dark:text-muted-foreground mt-1">Manage hospital profile, credentials, notification preferences, and blood bank system settings.</p>
            </div>

            <div className="flex flex-col md:flex-row gap-8">
              {/* Settings Navigation Sidebar */}
              <Card className="w-full md:w-64 shrink-0 shadow-lg shadow-slate-200/50 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card h-fit overflow-hidden">
                <div className="p-3">
                  {[
                    { id: "profile", label: "Hospital Profile", icon: Building2 },
                    { id: "account", label: "Account Settings", icon: Lock },
                    { id: "notifications", label: "Notifications", icon: Bell },
                    { id: "bloodbank", label: "Blood Bank Settings", icon: Sliders },
                    { id: "security", label: "Security & Sessions", icon: ShieldCheck },
                    { id: "about", label: "About & Support", icon: HelpCircle },
                  ].map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setSettingsTab(item.id)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all duration-200 cursor-pointer ${
                        settingsTab === item.id 
                          ? "bg-blue-50 dark:bg-blue-950/50 text-[#0F75BC] dark:text-blue-400" 
                          : "text-slate-600 dark:text-muted-foreground hover:bg-slate-50 dark:hover:bg-accent hover:text-slate-900 dark:hover:text-foreground"
                      }`}
                    >
                      <item.icon className="w-5 h-5" />
                      {item.label}
                    </button>
                  ))}
                  
                  <div className="my-3 border-t border-slate-100 dark:border-border" />
                  
                  <button
                    onClick={onLogout}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-slate-600 dark:text-muted-foreground hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 transition-all duration-200 cursor-pointer"
                  >
                    <LogOut className="w-5 h-5" />
                    Logout
                  </button>
                </div>
              </Card>

              {/* Main Settings Content */}
              <div className="flex-1 space-y-6">
                {/* SUBTAB 1: HOSPITAL PROFILE */}
                {settingsTab === "profile" && (
                  <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card">
                    <div className="p-6 px-8 border-b border-slate-100 dark:border-border/80">
                      <h3 className="font-bold text-slate-900 dark:text-foreground text-xl flex items-center gap-3">
                        <Building2 className="w-6 h-6 text-[#0F75BC]" />
                        Hospital Profile Information
                      </h3>
                    </div>
                    <CardContent className="p-8">
                      {/* Logo Preview */}
                      <div className="flex items-center gap-6 mb-8 pb-8 border-b border-slate-100 dark:border-border/80">
                        <div className="w-20 h-20 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border-2 border-blue-100 dark:border-blue-900/50 text-[#0F75BC] dark:text-blue-400 flex items-center justify-center text-3xl font-black shadow-xs">
                          <Building2 className="w-10 h-10" />
                        </div>
                        <div>
                          <Button variant="outline" onClick={() => toast.info("Logo upload dialog opened.")} className="text-[#0F75BC] dark:text-blue-400 border-blue-200 dark:border-blue-900/50 hover:bg-blue-50 dark:hover:bg-blue-950/50 font-bold mb-2 rounded-xl cursor-pointer">
                            Upload Hospital Logo
                          </Button>
                          <p className="text-xs text-slate-400 dark:text-muted-foreground font-medium">PNG, JPG or SVG. Max size 2MB.</p>
                        </div>
                      </div>

                      <form onSubmit={async (e) => { 
                        e.preventDefault(); 
                        toast.success("Hospital profile updated successfully!"); 
                        try {
                          await logHospitalActivity({
                            data: {
                              hospitalId: hospitalSession.id,
                              activityType: "Hospital Profile Updated",
                              description: `Updated hospital profile details for ${profileName}`,
                              performedBy: hospitalSession.name || "Hospital Admin",
                              status: "Success",
                            }
                          });
                        } catch (_) {}
                      }} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-foreground">Hospital Name *</label>
                            <Input className="rounded-xl border-slate-200 dark:border-border focus-visible:ring-[#0F75BC]" required value={profileName} onChange={(e) => setProfileName(e.target.value)} />
                          </div>
                          <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-foreground">Hospital Email *</label>
                            <Input type="email" className="rounded-xl border-slate-200 dark:border-border focus-visible:ring-[#0F75BC]" required value={profileEmail} onChange={(e) => setProfileEmail(e.target.value)} />
                          </div>
                          <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-foreground">Contact Number *</label>
                            <Input className="rounded-xl border-slate-200 dark:border-border focus-visible:ring-[#0F75BC]" required value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} />
                          </div>
                          <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-foreground">Hospital Registration Number *</label>
                            <Input className="rounded-xl border-slate-200 dark:border-border focus-visible:ring-[#0F75BC]" required value={profileRegNo} onChange={(e) => setProfileRegNo(e.target.value)} />
                          </div>
                          <div className="space-y-2 md:col-span-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-foreground">Street Address *</label>
                            <Input className="rounded-xl border-slate-200 dark:border-border focus-visible:ring-[#0F75BC]" required value={profileAddress} onChange={(e) => setProfileAddress(e.target.value)} />
                          </div>
                          <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-foreground">City *</label>
                            <Input className="rounded-xl border-slate-200 dark:border-border focus-visible:ring-[#0F75BC]" required value={profileCity} onChange={(e) => setProfileCity(e.target.value)} />
                          </div>
                          <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-foreground">State *</label>
                            <Input className="rounded-xl border-slate-200 dark:border-border focus-visible:ring-[#0F75BC]" required value={profileState} onChange={(e) => setProfileState(e.target.value)} />
                          </div>
                          <div className="space-y-2 md:col-span-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-foreground">License Number (Optional)</label>
                            <Input className="rounded-xl border-slate-200 dark:border-border focus-visible:ring-[#0F75BC]" placeholder="e.g. LIC-BB-88391" value={profileLicense} onChange={(e) => setProfileLicense(e.target.value)} />
                          </div>
                        </div>

                        <div className="flex justify-end pt-4">
                          <Button type="submit" className="bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold rounded-xl px-8 py-2.5 shadow-md cursor-pointer">
                            Edit Profile & Save
                          </Button>
                        </div>
                      </form>
                    </CardContent>
                  </Card>
                )}

                {/* SUBTAB 2: ACCOUNT SETTINGS */}
                {settingsTab === "account" && (
                  <div className="space-y-6">
                    <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card">
                      <div className="p-6 px-8 border-b border-slate-100 dark:border-border/80">
                        <h3 className="font-bold text-slate-900 dark:text-foreground text-xl flex items-center gap-3">
                          <Lock className="w-6 h-6 text-[#0F75BC]" />
                          Change Password & Credentials
                        </h3>
                      </div>
                      <CardContent className="p-8">
                        <form onSubmit={(e) => {
                          e.preventDefault();
                          if (newPassword !== confirmPassword) {
                            toast.error("New passwords do not match!");
                            return;
                          }
                          toast.success("Password updated successfully!");
                          setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
                        }} className="space-y-6 max-w-xl">
                          <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-foreground">Current Password *</label>
                            <Input type="password" required className="rounded-xl border-slate-200 dark:border-border" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
                          </div>
                          <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-foreground">New Password *</label>
                            <Input type="password" required className="rounded-xl border-slate-200 dark:border-border" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                          </div>
                          <div className="space-y-2">
                            <label className="text-sm font-semibold text-slate-700 dark:text-foreground">Confirm New Password *</label>
                            <Input type="password" required className="rounded-xl border-slate-200 dark:border-border" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                          </div>
                          <Button type="submit" className="bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold rounded-xl px-6 cursor-pointer">
                            Update Password
                          </Button>
                        </form>
                      </CardContent>
                    </Card>

                    <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card">
                      <div className="p-6 px-8 border-b border-slate-100 dark:border-border/80 flex items-center justify-between">
                        <h3 className="font-bold text-slate-900 dark:text-foreground text-xl flex items-center gap-3">
                          <Shield className="w-6 h-6 text-[#0F75BC]" />
                          Two-Factor Authentication (2FA)
                        </h3>
                        <Badge className="bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 border border-emerald-200 text-xs">Optional</Badge>
                      </div>
                      <CardContent className="p-8 flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-foreground">Require 2FA verification on hospital login</p>
                          <p className="text-sm text-slate-500 dark:text-muted-foreground mt-0.5">Adds an additional layer of security for blood bank operations.</p>
                        </div>
                        <Switch checked={twoFactorEnabled} onCheckedChange={(val) => { setTwoFactorEnabled(val); toast.success(val ? "2FA enabled" : "2FA disabled"); }} />
                      </CardContent>
                    </Card>

                    <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card">
                      <div className="p-6 px-8 border-b border-slate-100 dark:border-border/80">
                        <h3 className="font-bold text-slate-900 dark:text-foreground text-xl flex items-center gap-3">
                          <LogOut className="w-6 h-6 text-red-600" />
                          Session Termination
                        </h3>
                      </div>
                      <CardContent className="p-8 flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-foreground">Logout from all devices</p>
                          <p className="text-sm text-slate-500 dark:text-muted-foreground mt-0.5">Terminates active sessions on all browsers, tablets, and devices.</p>
                        </div>
                        <Button variant="outline" onClick={() => { toast.success("Logged out from all active devices."); onLogout(); }} className="border-red-200 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 font-bold rounded-xl cursor-pointer">
                          Logout All Devices
                        </Button>
                      </CardContent>
                    </Card>
                  </div>
                )}

                {/* SUBTAB 3: NOTIFICATION SETTINGS */}
                {settingsTab === "notifications" && (
                  <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card">
                    <div className="p-6 px-8 border-b border-slate-100 dark:border-border/80">
                      <h3 className="font-bold text-slate-900 dark:text-foreground text-xl flex items-center gap-3">
                        <Bell className="w-6 h-6 text-[#0F75BC]" />
                        Notification Preferences
                      </h3>
                    </div>
                    <CardContent className="p-8 space-y-6">
                      {[
                        { title: "Blood Request Notifications", desc: "Receive instant alerts when a new blood request is created in your network area", state: notifyRequests, setState: setNotifyRequests },
                        { title: "Emergency Alerts", desc: "High-priority alerts for critical emergency blood shortages", state: notifyEmergency, setState: setNotifyEmergency },
                        { title: "Email Notifications", desc: "Receive email dispatches for network communications and requests", state: notifyEmail, setState: setNotifyEmail },
                        { title: "SMS Notifications", desc: "Receive SMS alerts for emergency donor match updates", state: notifySms, setState: setNotifySms },
                      ].map((item, i) => (
                        <div key={i} className="flex items-center justify-between py-3 border-b border-slate-100 dark:border-border/60 last:border-none">
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-foreground">{item.title}</p>
                            <p className="text-sm text-slate-500 dark:text-muted-foreground">{item.desc}</p>
                          </div>
                          <Switch checked={item.state} onCheckedChange={(val) => { item.setState(val); toast.success("Notification preferences saved"); }} />
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                )}

                {/* SUBTAB 4: BLOOD BANK SETTINGS */}
                {settingsTab === "bloodbank" && (
                  <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card">
                    <div className="p-6 px-8 border-b border-slate-100 dark:border-border/80">
                      <h3 className="font-bold text-slate-900 dark:text-foreground text-xl flex items-center gap-3">
                        <Sliders className="w-6 h-6 text-[#0F75BC]" />
                        Blood Bank & Inventory Settings
                      </h3>
                    </div>
                    <CardContent className="p-8 space-y-8">
                      <div className="space-y-3 max-w-md">
                        <label className="text-sm font-semibold text-slate-700 dark:text-foreground">Low Stock Alert Threshold (Units)</label>
                        <div className="flex items-center gap-3">
                          <Input type="number" min={1} max={50} className="rounded-xl border-slate-200 dark:border-border" value={lowStockThreshold} onChange={(e) => setLowStockThreshold(Number(e.target.value))} />
                          <span className="text-sm text-slate-500 font-medium">units</span>
                        </div>
                        <p className="text-xs text-slate-400 dark:text-muted-foreground">Alerts trigger when available blood units drop below this number.</p>
                      </div>

                      <div className="pt-4 border-t border-slate-100 dark:border-border/80 space-y-6">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-foreground">Auto Refresh Inventory</p>
                            <p className="text-sm text-slate-500 dark:text-muted-foreground">Automatically refresh stock count periodically</p>
                          </div>
                          <Switch checked={autoRefresh} onCheckedChange={(val) => { setAutoRefresh(val); toast.success("Auto refresh setting updated"); }} />
                        </div>
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-foreground">Auto Sync Blood Requests</p>
                            <p className="text-sm text-slate-500 dark:text-muted-foreground">Real-time network sync for active requests and status updates</p>
                          </div>
                          <Switch checked={autoSync} onCheckedChange={(val) => { setAutoSync(val); toast.success("Auto sync setting updated"); }} />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* SUBTAB 5: SECURITY */}
                {settingsTab === "security" && (
                  <div className="space-y-6">
                    <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card">
                      <div className="p-6 px-8 border-b border-slate-100 dark:border-border/80">
                        <h3 className="font-bold text-slate-900 dark:text-foreground text-xl flex items-center gap-3">
                          <ShieldCheck className="w-6 h-6 text-[#0F75BC]" />
                          Security & Login History
                        </h3>
                      </div>
                      <CardContent className="p-8 space-y-6">
                        <div className="p-4 rounded-2xl bg-blue-50/50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/40 flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/50 text-[#0F75BC] dark:text-blue-400 flex items-center justify-center">
                              <Building2 className="w-6 h-6" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="font-bold text-slate-900 dark:text-foreground">Active Workstation Session</p>
                                <Badge className="bg-emerald-50 text-emerald-600 border border-emerald-200 text-xs">Current Session</Badge>
                              </div>
                              <p className="text-xs text-slate-500 dark:text-muted-foreground mt-0.5">IP: 192.168.1.42 • Active Now • Metropolis Network</p>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-3 pt-2">
                          <h4 className="font-bold text-sm text-slate-900 dark:text-foreground uppercase tracking-wider">Login History</h4>
                          <div className="border rounded-2xl border-slate-100 dark:border-border overflow-hidden">
                            <div className="p-4 bg-slate-50 dark:bg-muted/40 border-b border-slate-100 dark:border-border flex justify-between text-xs font-bold text-slate-500">
                              <span>Device / IP</span>
                              <span>Last Login Info</span>
                              <span>Status</span>
                            </div>
                            <div className="p-4 flex justify-between items-center text-sm border-b border-slate-100 dark:border-border/60">
                              <span className="font-medium text-slate-700 dark:text-foreground">Chrome / Windows (192.168.1.42)</span>
                              <span className="text-xs text-slate-500">Today, 11:45 AM</span>
                              <Badge className="bg-green-100 text-green-700 text-xs">Authenticated</Badge>
                            </div>
                            <div className="p-4 flex justify-between items-center text-sm">
                              <span className="font-medium text-slate-700 dark:text-foreground">Android Tablet (10.0.0.15)</span>
                              <span className="text-xs text-slate-500">Yesterday, 04:30 PM</span>
                              <Badge className="bg-green-100 text-green-700 text-xs">Authenticated</Badge>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}

                {/* SUBTAB 6: ABOUT */}
                {settingsTab === "about" && (
                  <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2rem] bg-white dark:bg-card">
                    <div className="p-6 px-8 border-b border-slate-100 dark:border-border/80">
                      <h3 className="font-bold text-slate-900 dark:text-foreground text-xl flex items-center gap-3">
                        <HelpCircle className="w-6 h-6 text-[#0F75BC]" />
                        About & Support
                      </h3>
                    </div>
                    <CardContent className="p-8 space-y-6">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-5 rounded-2xl bg-slate-50 dark:bg-muted/40 border border-slate-100 dark:border-border">
                          <p className="text-xs font-bold text-slate-400 dark:text-muted-foreground uppercase tracking-wider">Hospital Dashboard Version</p>
                          <p className="text-2xl font-black text-slate-900 dark:text-foreground mt-1">v2.4.0</p>
                          <p className="text-xs text-slate-500 mt-1">Hospital Management Console</p>
                        </div>
                        <div className="p-5 rounded-2xl bg-slate-50 dark:bg-muted/40 border border-slate-100 dark:border-border">
                          <p className="text-xs font-bold text-slate-400 dark:text-muted-foreground uppercase tracking-wider">MediFind Version</p>
                          <p className="text-2xl font-black text-[#0F75BC] mt-1">v3.1.0</p>
                          <p className="text-xs text-slate-500 mt-1">Healthcare Blood Network Engine</p>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-slate-100 dark:border-border/80 space-y-4">
                        <h4 className="font-bold text-slate-900 dark:text-foreground text-base">Support & Documentation</h4>
                        <div className="flex flex-wrap gap-4">
                          <Button variant="outline" onClick={() => toast.info("Connecting to 24/7 MediFind Support...")} className="rounded-xl border-slate-200 dark:border-border gap-2 cursor-pointer">
                            <PhoneCall className="w-4 h-4 text-[#0F75BC]" /> Contact Support
                          </Button>
                          <Button variant="outline" onClick={() => toast.info("Opening Privacy Policy...")} className="rounded-xl border-slate-200 dark:border-border cursor-pointer">
                            Privacy Policy
                          </Button>
                          <Button variant="outline" onClick={() => toast.info("Opening Terms & Conditions...")} className="rounded-xl border-slate-200 dark:border-border cursor-pointer">
                            Terms & Conditions
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Dialog for Record Removal */}
      <AlertDialog open={!!recordToDelete} onOpenChange={(open) => !open && setRecordToDelete(null)}>
        <AlertDialogContent className="rounded-2xl bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-bold text-foreground">Delete Inventory Record</AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-muted-foreground font-medium">
              Are you sure you want to delete this inventory record?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0">
            <AlertDialogCancel className="rounded-xl font-semibold border-border">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteRecord}
              disabled={isDeleting}
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground font-semibold rounded-xl"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
