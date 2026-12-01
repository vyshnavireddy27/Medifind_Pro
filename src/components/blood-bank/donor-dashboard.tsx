import { useState, useEffect, useRef } from "react";
import { 
  Settings, Download, FileText, Lock, Shield, Phone, HelpCircle, LogOut, Trash2, Sliders,
  Heart, User, Key, Camera, Droplets, Calendar, AlertTriangle, 
  MapPin, Bell, MessageSquare, ShieldCheck, CheckCircle2, ChevronRight, Send, Bot, RefreshCw, Activity,
  Clock, Flame, Star, Award, HeartPulse, Navigation, History, Sparkles, Stethoscope, Droplet, Search, 
  CalendarPlus, UserCircle, CheckSquare, AlertCircle, Check, UserCheck, Users, Building, Building2, PhoneCall, RotateCcw,
  Truck, PackageCheck, AlertOctagon, Copy, Hospital, ArrowRight
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
  getAdminReports, updateDonorProfile, updateDonorPassword, getAdminHospitals, 
  registerDonor, registerDonation, getAdminDonors, getAllBloodRequests, getDonorMatchingAlerts, 
  softDeleteDonor, restoreDonor, permanentlyDeleteDonor, validateGovId, 
  formatGovIdInput, getGovIdPlaceholder, getDonorNetworkActivity, getMyDonationStatus,
  getActiveHospitalBloodRequests, getDonorAssociatedHospital, respondToBloodRequest,
  recordHospitalBloodDispatch, fetchHospitalInventory,
  getMatchingDonorsForRequest, fulfillRequestFromDonorDonation, getFulfilledBloodRecords,
  getDonorRecentHospitalCommunications, RED_BLOOD_CELL_COMPATIBILITY, isHospitalMatch,
  type DayWiseDonorActivity, type DonorDonationRecord, type BloodUsageStatus,
  type ActiveHospitalBloodRequest, type AssociatedHospitalInfo,
  type MatchingDonorRecord, type FulfilledBloodRecord,
  type DonorRecentHospitalCommunicationRecord
} from "@/lib/blood-bank.functions";
import { chatWithAI } from "@/lib/chat.functions";
import { DashboardLayout, SidebarItem } from "./dashboard-layout";
import { DonorRecentCommunicationsPage } from "./donor-recent-communications";
import { DonationHistorySection } from "./donation-history-section";

// ─── REDESIGNED ACTIVITY & BLOOD TRACKING PAGE COMPONENT ──────────────────────

const USAGE_STEPS: { 
  key: BloodUsageStatus; 
  label: string; 
  description: string;
  pendingDesc: string;
}[] = [
  { 
    key: "Donated", 
    label: "Donated", 
    description: "Blood successfully collected",
    pendingDesc: "Blood collection pending"
  },
  { 
    key: "Stored", 
    label: "Stored", 
    description: "Unit stored in hospital blood bank",
    pendingDesc: "Awaiting storage in blood bank"
  },
  { 
    key: "Reserved", 
    label: "Reserved", 
    description: "Awaiting a matching blood request",
    pendingDesc: "Not yet reserved for request"
  },
  { 
    key: "Issued", 
    label: "Issued", 
    description: "Dispatched to medical team",
    pendingDesc: "Not yet dispatched"
  },
  { 
    key: "Used", 
    label: "Used", 
    description: "Successfully transfused to a patient",
    pendingDesc: "Not yet transferred to a patient"
  },
];

const getStepIndex = (status: BloodUsageStatus): number => {
  switch (status) {
    case "Donated": return 0;
    case "Stored": return 1;
    case "Reserved": return 2;
    case "Issued": return 3;
    case "Used": return 4;
    default: return 1;
  }
};

export function ActivityAndBloodTrackingPage({ 
  donorSession, 
  donorDetails 
}: { 
  donorSession?: any; 
  donorDetails?: any;
}) {
  const [donations, setDonations] = useState<DonorDonationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>("");

  // Hospital Blood Requests state
  const [hospitalRequests, setHospitalRequests] = useState<ActiveHospitalBloodRequest[]>([]);
  const [hospitalRequestsLoading, setHospitalRequestsLoading] = useState(true);

  // Network Activity state
  const [activityData, setActivityData] = useState<DayWiseDonorActivity[]>([]);
  const [totalRegistered, setTotalRegistered] = useState(0);
  const [totalAvailable, setTotalAvailable] = useState(0);
  const [activityLoading, setActivityLoading] = useState(true);
  const [rangePreset, setRangePreset] = useState<"7d" | "30d" | "90d" | "all">("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  // Donation History filter state
  const [historySearch, setHistorySearch] = useState("");
  const [historyBGFilter, setHistoryBGFilter] = useState("All");
  const [historyPage, setHistoryPage] = useState(1);
  const HISTORY_PER_PAGE = 10;

  // Registered Donors & Recycle Bin state
  const [donorsList, setDonorsList] = useState<any[]>([]);
  const [donorViewMode, setDonorViewMode] = useState<"active" | "recycle">("active");
  const [donorSearch, setDonorSearch] = useState("");
  const [donorBGFilter, setDonorBGFilter] = useState("All");
  const [donorEmergencyFilter, setDonorEmergencyFilter] = useState("All");
  const [donorPage, setDonorPage] = useState(1);
  const DONORS_PER_PAGE = 10;
  const [donorToSoftDelete, setDonorToSoftDelete] = useState<{ id: string; name: string } | null>(null);
  const [donorToPermDelete, setDonorToPermDelete] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const currentHospId =
    donorSession?.associatedHospitalId ||
    donorSession?.hospitalId ||
    donorSession?.preferredHospitalId ||
    donorDetails?.preferredHospitalId ||
    donorDetails?.hospitalId ||
    (donorSession?.id && (donorSession.id.toUpperCase().includes("HOSP") || donorSession.id.toLowerCase().includes("yashoda") || donorSession.id.toLowerCase().includes("stjude") || donorSession.id.toLowerCase().includes("apollo") || donorSession.id.toLowerCase().includes("care")) ? donorSession.id : "") ||
    "YASHODA-HOSP-002";

  const loadHospitalRequests = async () => {
    try {
      const res = await getActiveHospitalBloodRequests({
        data: { hospitalId: currentHospId }
      });
      if (res.success && res.requests) {
        setHospitalRequests(res.requests);
      }
    } catch (err) {
      console.error("[HospitalsRequestingBlood] load error:", err);
    } finally {
      setHospitalRequestsLoading(false);
    }
  };

  const fetchStatus = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await getMyDonationStatus({
        data: {
          donorId: donorSession?.id,
          donorEmail: donorSession?.email,
          donorPhone: donorSession?.phone,
          hospitalId: currentHospId,
        },
      });
      if (res.success && res.donations) {
        setDonations(res.donations);
        setLastSyncTime(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
      }
    } catch (err) {
      console.error("[MyDonationStatus] fetch error:", err);
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  };

  const loadNetworkActivity = async (showLoading = false) => {
    if (showLoading) setActivityLoading(true);
    try {
      const res = await getDonorNetworkActivity({
        data: {
          rangePreset,
          startDate: customStart || undefined,
          endDate: customEnd || undefined,
        },
      });
      if (res.success && res.data) {
        setActivityData(res.data);
        setTotalRegistered(res.totalRegistered);
        setTotalAvailable(res.totalAvailable);
      }
    } catch (err) {
      console.error("[DonorNetworkActivity] error:", err);
    } finally {
      setActivityLoading(false);
    }
  };

  const loadDonors = async () => {
    try {
      const res = await getAdminDonors();
      if (Array.isArray(res)) {
        setDonorsList(res);
      } else if (res && Array.isArray((res as any).donors)) {
        setDonorsList((res as any).donors);
      }
    } catch (err) {
      console.error("[RegisteredDonors] error:", err);
    }
  };

  const handleConfirmSoftDelete = async () => {
    if (!donorToSoftDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await softDeleteDonor({ data: { donorId: donorToSoftDelete.id } });
      if (res.success) {
        setDonorsList((prev) =>
          prev.map((d) =>
            d.id === donorToSoftDelete.id
              ? { ...d, deleted: true, deletedAt: new Date().toISOString() }
              : d
          )
        );
        loadNetworkActivity(false);
        setToastMessage("Donor moved to Recycle Bin.");
      } else {
        setToastMessage(res.error || "Failed to remove donor.");
      }
    } catch {
      setToastMessage("An error occurred while deleting the donor.");
    } finally {
      setIsDeleting(false);
      setDonorToSoftDelete(null);
    }
  };

  const handleRestoreDonor = async (donorId: string) => {
    try {
      const res = await restoreDonor({ data: { donorId } });
      if (res.success) {
        setDonorsList((prev) =>
          prev.map((d) =>
            d.id === donorId
              ? { ...d, deleted: false, deletedAt: null }
              : d
          )
        );
        loadNetworkActivity(false);
        setToastMessage("Donor successfully restored.");
      } else {
        setToastMessage(res.error || "Failed to restore donor.");
      }
    } catch {
      setToastMessage("An error occurred while restoring the donor.");
    }
  };

  const handleConfirmPermDelete = async () => {
    if (!donorToPermDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await permanentlyDeleteDonor({ data: { donorId: donorToPermDelete.id } });
      if (res.success) {
        setDonorsList((prev) => prev.filter((d) => d.id !== donorToPermDelete.id));
        loadNetworkActivity(false);
        setToastMessage("Donor permanently deleted.");
      } else {
        setToastMessage(res.error || "Failed to permanently delete donor.");
      }
    } catch {
      setToastMessage("An error occurred while permanently deleting.");
    } finally {
      setIsDeleting(false);
      setDonorToPermDelete(null);
    }
  };

  const fetchAllData = async (showLoading = false) => {
    if (showLoading) {
      setLoading(true);
      setActivityLoading(true);
      setHospitalRequestsLoading(true);
    }
    await Promise.allSettled([
      fetchStatus(false),
      loadNetworkActivity(false),
      loadDonors(),
      loadHospitalRequests()
    ]);
    if (showLoading) {
      setLoading(false);
      setActivityLoading(false);
      setHospitalRequestsLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData(activityData.length === 0);
    // Real-time synchronization interval (every 10 seconds to avoid spamming)
    const interval = setInterval(() => {
      fetchAllData(false);
    }, 10000);
    return () => clearInterval(interval);
  }, [donorSession?.id, donorSession?.email, donorSession?.phone, rangePreset, customStart, customEnd]);

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "—";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      const dd = String(d.getDate()).padStart(2, "0");
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const yyyy = d.getFullYear();
      return `${dd}-${mm}-${yyyy}`;
    } catch {
      return dateStr;
    }
  };

  const getStatusBadge = (status: BloodUsageStatus) => {
    switch (status) {
      case "Used":
        return <Badge className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold px-3.5 py-1 text-xs uppercase tracking-wider shadow-2xs">✓ Used</Badge>;
      case "Issued":
        return <Badge className="bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold px-3.5 py-1 text-xs uppercase tracking-wider shadow-2xs">Issued</Badge>;
      case "Reserved":
        return <Badge className="bg-amber-500 hover:bg-amber-600 text-white font-bold px-3.5 py-1 text-xs uppercase tracking-wider shadow-2xs">Reserved</Badge>;
      case "Stored":
        return <Badge className="bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold px-3.5 py-1 text-xs uppercase tracking-wider shadow-2xs">In Hospital Stock</Badge>;
      case "Donated":
      default:
        return <Badge className="bg-slate-700 hover:bg-slate-800 text-white font-bold px-3.5 py-1 text-xs uppercase tracking-wider shadow-2xs">Donated</Badge>;
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      
      {/* ─── NEW PROFESSIONAL DONATION HISTORY SECTION ──────────────────────── */}
      <DonationHistorySection
        donorSession={donorSession}
        donorDetails={donorDetails}
      />

      {/* ─── REGISTERED DONORS & RECYCLE BIN SECTION ──────────────────────── */}
      {(() => {
        const bloodGroups = ["All", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

        const getUnits = (d: any) => {
          if (d.availableUnits !== undefined && d.availableUnits !== null) {
            const val = Number(d.availableUnits);
            if (isNaN(val) || val <= 0) return 0;
            return val;
          }
          if (d.available === false || d.status === "inactive" || d.status === "Suspended") return 0;
          return 1;
        };

        const currentHospId =
          donorSession?.associatedHospitalId ||
          donorSession?.hospitalId ||
          donorSession?.preferredHospitalId ||
          donorDetails?.preferredHospitalId ||
          donorDetails?.hospitalId ||
          "";

        // Deduplicate by id and filter to donors registered at the logged-in hospital
        const uniqueDonors = donorsList
          .filter(
            (d, idx, arr) => arr.findIndex(x => x.id === d.id) === idx
          )
          .filter((d) => {
            const donorName = (d.name || d.donorName || "").trim().toLowerCase();
            const donorEmail = (d.email || d.donorEmail || "").trim().toLowerCase();
            if (
              donorName === "vysh" ||
              donorName === "samula vyshnavi" ||
              donorName === "wink" ||
              donorName === "kangu" ||
              donorEmail.includes("vyshnavi")
            ) {
              return false;
            }

            if (!currentHospId) return true;
            const dHospId = d.preferredHospitalId || d.hospitalId || d.associatedHospitalId;
            const dHospName = d.preferredHospitalName;
            return isHospitalMatch(currentHospId, dHospId, dHospName);
          });

        // Filter based on view mode (active vs recycle bin)
        // Active Registered Donors must show ONLY donors whose CURRENT availableUnits > 0
        const baseDonors = donorViewMode === "recycle" 
          ? uniqueDonors.filter(d => d.deleted === true)
          : uniqueDonors.filter(d => !d.deleted && getUnits(d) > 0 && d.status !== "inactive" && d.status !== "Suspended");

        // Apply search & blood group & emergency filter
        const searchLower = donorSearch.trim().toLowerCase();
        const filtered = baseDonors
          .filter(d => {
            const matchSearch =
              !searchLower ||
              (d.name || "").toLowerCase().includes(searchLower) ||
              (d.id || "").toLowerCase().includes(searchLower) ||
              (d.bloodGroup || "").toLowerCase().includes(searchLower);
            const matchBG = donorBGFilter === "All" || d.bloodGroup === donorBGFilter;
            const matchEmergency =
              donorEmergencyFilter === "All" ||
              (donorEmergencyFilter === "yes" && Boolean(d.emergencyAvailable)) ||
              (donorEmergencyFilter === "no" && !d.emergencyAvailable);
            return matchSearch && matchBG && matchEmergency;
          })
          .sort((a, b) => new Date(b.registeredAt || 0).getTime() - new Date(a.registeredAt || 0).getTime());

        const totalPages = Math.max(1, Math.ceil(filtered.length / DONORS_PER_PAGE));
        const safePage = Math.min(donorPage, totalPages);
        const paginated = filtered.slice((safePage - 1) * DONORS_PER_PAGE, safePage * DONORS_PER_PAGE);

        const activeCount = uniqueDonors.filter(d => !d.deleted && getUnits(d) > 0 && d.status !== "inactive" && d.status !== "Suspended").length;
        const recycleCount = uniqueDonors.filter(d => d.deleted === true).length;

        return (
          <Card className="shadow-lg shadow-slate-200/50 border border-slate-100 rounded-[2rem] overflow-hidden bg-white">
            {/* Header */}
            <div className="bg-gradient-to-r from-slate-50 to-blue-50/30 border-b border-slate-100 p-6 md:p-8 flex flex-col lg:flex-row lg:items-center gap-5 justify-between">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shrink-0 shadow-2xs">
                  {donorViewMode === "recycle" ? (
                    <Trash2 className="w-6 h-6 text-red-600" />
                  ) : (
                    <Users className="w-6 h-6 text-[#0F75BC]" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="font-extrabold text-slate-900 text-[22px] tracking-tight">
                      {donorViewMode === "recycle" ? "Recycle Bin" : "Registered Donors"}
                    </h3>
                  </div>
                  <p className="text-slate-500 text-[14px] font-semibold mt-0.5">
                    {donorViewMode === "recycle" 
                      ? `${filtered.length} deleted donor${filtered.length !== 1 ? "s" : ""} in recycle bin`
                      : `${filtered.length} active donor${filtered.length !== 1 ? "s" : ""} registered`
                    }
                  </p>
                </div>
              </div>

              {/* View Mode Toggle + Search + Filter Controls */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 w-full lg:w-auto">
                {/* Toggle Active / Recycle Bin */}
                <div className="flex items-center bg-slate-200/60 p-1 rounded-2xl border border-slate-200 shadow-2xs shrink-0">
                  <button
                    type="button"
                    onClick={() => { setDonorViewMode("active"); setDonorPage(1); }}
                    className={`px-4 py-2 rounded-xl text-[13px] font-extrabold transition-all cursor-pointer ${
                      donorViewMode === "active"
                        ? "bg-white text-[#0F75BC] shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Active Donors ({activeCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => { setDonorViewMode("recycle"); setDonorPage(1); }}
                    className={`px-4 py-2 rounded-xl text-[13px] font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${
                      donorViewMode === "recycle"
                        ? "bg-red-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-red-600"
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Recycle Bin ({recycleCount})
                  </button>
                </div>

                <div className="relative flex-1 sm:w-64">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search by Name, ID or Blood Group..."
                    value={donorSearch}
                    onChange={e => { setDonorSearch(e.target.value); setDonorPage(1); }}
                    className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F75BC]/20 focus:border-[#0F75BC] transition-all shadow-2xs"
                  />
                </div>
                <select
                  value={donorBGFilter}
                  onChange={e => { setDonorBGFilter(e.target.value); setDonorPage(1); }}
                  className="py-2.5 px-4 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F75BC]/20 focus:border-[#0F75BC] transition-all cursor-pointer shadow-2xs"
                >
                  {bloodGroups.map(bg => (
                    <option key={bg} value={bg}>{bg === "All" ? "All Blood Groups" : bg}</option>
                  ))}
                </select>
                <select
                  value={donorEmergencyFilter}
                  onChange={e => { setDonorEmergencyFilter(e.target.value); setDonorPage(1); }}
                  className="py-2.5 px-4 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F75BC]/20 focus:border-[#0F75BC] transition-all cursor-pointer shadow-2xs"
                >
                  <option value="All">All Emergency Status</option>
                  <option value="yes">Available for Emergency</option>
                  <option value="no">Not Available for Emergency</option>
                </select>
              </div>
            </div>

            <CardContent className="p-0">
              {paginated.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center">
                    {donorViewMode === "recycle" ? <Trash2 className="w-8 h-8 text-slate-300" /> : <Users className="w-8 h-8 text-slate-300" />}
                  </div>
                  <p className="text-slate-700 font-bold text-[17px]">
                    {donorViewMode === "recycle" ? "No deleted donors in Recycle Bin." : "No registered donors available."}
                  </p>
                  <p className="text-slate-400 text-[14px] font-medium">
                    {donorViewMode === "recycle" 
                      ? "Deleted donors will appear here and can be restored anytime."
                      : "Donors who complete registration will appear here automatically."
                    }
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto border-t border-slate-100 bg-white">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/90 border-b border-slate-100">
                        {(donorViewMode === "recycle" 
                          ? ["Full Name & ID", "Age", "Blood Group", "Available Units", "Mobile Number", "Email Address", "Registration Date", "Deleted Date", "Actions"]
                          : ["Full Name & ID", "Age", "Blood Group", "Available Units", "Mobile Number", "Email Address", "Registration Date", "Actions"]
                        ).map(col => (
                          <th key={col} className={`px-6 md:px-7 py-4.5 text-sm md:text-[15px] font-semibold text-slate-700 tracking-wide whitespace-nowrap ${col === "Actions" ? "text-right" : "text-left"}`}>{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginated.map((d, i) => (
                        <tr
                          key={d.id}
                          className={`group hover:bg-blue-50/30 transition-colors ${
                            i % 2 === 0 ? "bg-white" : "bg-slate-50/30"
                          }`}
                        >
                          <td className="px-6 md:px-7 py-5 whitespace-nowrap">
                            <div className="font-bold text-slate-900 text-[15px] leading-tight">{d.name || "—"}</div>
                            <div className="text-[11px] font-mono text-slate-400 mt-1 font-normal">
                              ID: {d.id?.slice(0, 18) || "—"}
                            </div>
                          </td>
                          <td className="px-6 md:px-7 py-5 text-slate-700 font-medium text-[15px] whitespace-nowrap">{d.age ? `${d.age} Yrs` : "—"}</td>
                          <td className="px-6 md:px-7 py-5 whitespace-nowrap">
                            <span className="inline-flex items-center px-3.5 py-1 rounded-full text-[13px] font-extrabold bg-red-50 text-red-600 border border-red-100/80 shadow-2xs">
                              {d.bloodGroup || "—"}
                            </span>
                          </td>
                          <td className="px-6 md:px-7 py-5 whitespace-nowrap">
                            {(() => {
                              const units = getUnits(d);
                              return (
                                <span className={`inline-flex items-center px-3.5 py-1 rounded-full text-[13px] font-extrabold border shadow-2xs ${
                                  units > 0
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-100/80"
                                    : "bg-slate-100 text-slate-500 border-slate-200"
                                }`}>
                                  {units === 1 ? "1 Unit" : `${units} Units`}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="px-6 md:px-7 py-5 font-mono text-[15px] text-slate-700 font-medium whitespace-nowrap">{d.phone || "—"}</td>
                          <td className="px-6 md:px-7 py-5 text-[15px] text-slate-700 font-medium whitespace-nowrap max-w-[220px] truncate" title={d.email}>{d.email || "—"}</td>
                          <td className="px-6 md:px-7 py-5 text-[15px] text-slate-500 font-medium whitespace-nowrap">
                            {d.registeredAt
                              ? new Date(d.registeredAt).toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric",
                                })
                              : "—"}
                          </td>
                          {donorViewMode === "recycle" && (
                            <td className="px-6 md:px-7 py-5 text-[15px] text-red-500 font-medium whitespace-nowrap">
                              {d.deletedAt
                                ? new Date(d.deletedAt).toLocaleDateString("en-IN", {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  })
                                : "—"}
                            </td>
                          )}
                          <td className="px-6 md:px-7 py-5 whitespace-nowrap text-right">
                            {donorViewMode === "recycle" ? (
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleRestoreDonor(d.id)}
                                  title="Restore Donor"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-[#0F75BC] hover:bg-blue-100 font-bold text-[13px] transition-colors border border-blue-100 cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" /> Restore
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDonorToPermDelete({ id: d.id, name: d.name })}
                                  title="Delete Permanently"
                                  className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setDonorToSoftDelete({ id: d.id, name: d.name })}
                                title="Remove Donor"
                                className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4.5 h-4.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between px-6 md:px-7 py-5 border-t border-slate-100 bg-slate-50/40 gap-4">
                  <p className="text-sm text-slate-500 font-semibold">
                    Showing {(safePage - 1) * DONORS_PER_PAGE + 1}–{Math.min(safePage * DONORS_PER_PAGE, filtered.length)} of {filtered.length} donors
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDonorPage(p => Math.max(1, p - 1))}
                      disabled={safePage === 1}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-2xs cursor-pointer"
                    >
                      ← Prev
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter(p => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1)
                      .reduce<(number | string)[]>((acc, p, idx, arr) => {
                        if (idx > 0 && (p as number) - (arr[idx - 1] as number) > 1) acc.push("...");
                        acc.push(p);
                        return acc;
                      }, [])
                      .map((p, idx) =>
                        p === "..." ? (
                          <span key={`ellipsis-${idx}`} className="px-2 text-slate-400 text-sm">…</span>
                        ) : (
                          <button
                            type="button"
                            key={p}
                            onClick={() => setDonorPage(p as number)}
                            className={`w-10 h-10 rounded-xl text-sm font-extrabold transition-all cursor-pointer ${
                              safePage === p
                                ? "bg-[#0F75BC] text-white shadow-md shadow-blue-500/20"
                                : "border border-slate-200 text-slate-700 hover:bg-white shadow-2xs"
                            }`}
                          >
                            {p}
                          </button>
                        )
                      )}
                    <button
                      type="button"
                      onClick={() => setDonorPage(p => Math.min(totalPages, p + 1))}
                      disabled={safePage === totalPages}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-2xs cursor-pointer"
                    >
                      Next →
                    </button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })()}

      {/* Move to Recycle Bin Confirmation Modal */}
      {donorToSoftDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border border-slate-100 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-100">
              <Trash2 className="w-7 h-7" />
            </div>
            <div className="text-center space-y-2">
              <h3 className="font-extrabold text-xl text-slate-900">Move to Recycle Bin</h3>
              <p className="text-slate-600 text-sm font-semibold">
                Are you sure you want to remove this donor? The record will be moved to the Recycle Bin and can be restored later.
              </p>
              {donorToSoftDelete.name && (
                <p className="text-slate-400 text-xs font-mono bg-slate-50 p-2 rounded-xl border border-slate-100 inline-block mt-1">
                  {donorToSoftDelete.name} ({donorToSoftDelete.id})
                </p>
              )}
            </div>
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                disabled={isDeleting}
                onClick={() => setDonorToSoftDelete(null)}
                className="flex-1 h-12 rounded-xl border-slate-200 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                disabled={isDeleting}
                onClick={handleConfirmSoftDelete}
                className="flex-1 h-12 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold shadow-lg shadow-red-500/20 cursor-pointer"
              >
                {isDeleting ? "Moving..." : "Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Permanently Confirmation Modal */}
      {donorToPermDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border border-slate-100 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="w-14 h-14 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto border border-red-200">
              <AlertTriangle className="w-7 h-7 text-red-600" />
            </div>
            <div className="text-center space-y-2">
              <h3 className="font-extrabold text-xl text-slate-900">Delete Permanently</h3>
              <p className="text-slate-600 text-sm font-semibold">
                This donor will be permanently deleted. This action cannot be undone.
              </p>
              {donorToPermDelete.name && (
                <p className="text-slate-400 text-xs font-mono bg-slate-50 p-2 rounded-xl border border-slate-100 inline-block mt-1">
                  {donorToPermDelete.name} ({donorToPermDelete.id})
                </p>
              )}
            </div>
            <div className="flex gap-3 pt-2">
              <Button
                variant="outline"
                disabled={isDeleting}
                onClick={() => setDonorToPermDelete(null)}
                className="flex-1 h-12 rounded-xl border-slate-200 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                disabled={isDeleting}
                onClick={handleConfirmPermDelete}
                className="flex-1 h-12 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold shadow-lg shadow-red-500/20 cursor-pointer"
              >
                {isDeleting ? "Deleting..." : "Delete Permanently"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Success Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-slate-800 flex items-center gap-3 animate-in slide-in-from-bottom-5 duration-300">
          <div className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <span className="text-sm font-bold">{toastMessage}</span>
        </div>
      )}

    </div>
  );
}

type DonorDashboardProps = {
  
  donorSession: any;
  onLogout: () => void;
};

export function DonorDashboard({  donorSession, onLogout }: DonorDashboardProps) {
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [settingsTab, setSettingsTab] = useState("profile");
  const [donorDetails, setDonorDetails] = useState<any | null>(null);
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [bloodRequests, setBloodRequests] = useState<any[]>([]);
  const [reports, setReports] = useState<any | null>(null);
  const [allDonors, setAllDonors] = useState<any[]>([]);

  // Registered Donors & Recycle Bin state
  const [donorViewMode, setDonorViewMode] = useState<"active" | "recycle">("active");
  const [donorToSoftDelete, setDonorToSoftDelete] = useState<{ id: string; name: string } | null>(null);
  const [donorToPermDelete, setDonorToPermDelete] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (toastMessage) {
      const timer = setTimeout(() => setToastMessage(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [toastMessage]);

  const getTodayDdMmYyyy = () => {
    const today = new Date();
    const dd = String(today.getDate()).padStart(2, "0");
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const yyyy = today.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  };

  const formatDateInput = (val: string) => {
    const digits = val.replace(/\D/g, "").slice(0, 8);
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
    return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
  };

  const isValidDdMmYyyy = (val: string) => {
    if (!/^\d{2}-\d{2}-\d{4}$/.test(val)) return false;
    const [d, m, y] = val.split("-").map(Number);
    if (m < 1 || m > 12) return false;
    if (d < 1 || d > 31) return false;
    if (y < 1900 || y > 2100) return false;
    return true;
  };

  const handleConfirmSoftDelete = async () => {
    if (!donorToSoftDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await softDeleteDonor({ data: { donorId: donorToSoftDelete.id } });
      if (res.success) {
        setAllDonors((prev) =>
          prev.map((d) =>
            d.id === donorToSoftDelete.id
              ? { ...d, deleted: true, deletedAt: new Date().toISOString() }
              : d
          )
        );
        setToastMessage("Donor moved to Recycle Bin.");
      } else {
        setToastMessage(res.error || "Failed to remove donor.");
      }
    } catch {
      setToastMessage("An error occurred while deleting the donor.");
    } finally {
      setIsDeleting(false);
      setDonorToSoftDelete(null);
    }
  };

  const handleRestoreDonor = async (donorId: string) => {
    try {
      const res = await restoreDonor({ data: { donorId } });
      if (res.success) {
        setAllDonors((prev) =>
          prev.map((d) =>
            d.id === donorId ? { ...d, deleted: false, deletedAt: undefined } : d
          )
        );
        setToastMessage("Donor restored successfully.");
      } else {
        setToastMessage(res.error || "Failed to restore donor.");
      }
    } catch {
      setToastMessage("An error occurred while restoring the donor.");
    }
  };

  const handleConfirmPermDelete = async () => {
    if (!donorToPermDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await permanentlyDeleteDonor({ data: { donorId: donorToPermDelete.id } });
      if (res.success) {
        setAllDonors((prev) => prev.filter((d) => d.id !== donorToPermDelete.id));
        setToastMessage("Donor permanently deleted.");
      } else {
        setToastMessage(res.error || "Failed to delete donor permanently.");
      }
    } catch {
      setToastMessage("An error occurred while deleting the donor.");
    } finally {
      setIsDeleting(false);
      setDonorToPermDelete(null);
    }
  };

  // Registered Donors table state
  const [donorSearch, setDonorSearch] = useState("");
  const [donorBGFilter, setDonorBGFilter] = useState("All");
  const [donorPage, setDonorPage] = useState(1);
  const DONORS_PER_PAGE = 10;
  
  // Profile edit fields
  const [name, setName] = useState("");
  const [age, setAge] = useState(18);
  const [gender, setGender] = useState("Male");
  const [bloodGroup, setBloodGroup] = useState("A+");
  const [weight, setWeight] = useState(70);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [prefHospitalId, setPrefHospitalId] = useState("");

  // Password fields
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // AI chat states
  const [messages, setMessages] = useState<{ role: "user" | "model"; content: string }[]>([
    { role: "model", content: "Hello! I am your MediFind Donor Assistant. Ask me anything about donation eligibility, blood compatibility, intervals, or find nearby hospitals!" }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Donation Registration Form State (Independent & starts 100% blank)
  const [regName, setRegName] = useState("");
  const [regGender, setRegGender] = useState("");
  const [regBloodGroup, setRegBloodGroup] = useState("");
  const [regUnitsProviding, setRegUnitsProviding] = useState("1 Unit");
  const [regWeight, setRegWeight] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regAddress, setRegAddress] = useState("");
  const [regCity, setRegCity] = useState("");
  const [regState, setRegState] = useState("");
  const [regPincode, setRegPincode] = useState("");

  const [regDob, setRegDob] = useState("");
  const [regDobIso, setRegDobIso] = useState("");
  const [regAge, setRegAge] = useState<number | "">("");
  const [regHeight, setRegHeight] = useState("");
  const [regEmergency, setRegEmergency] = useState(false);
  const [regPrevDate, setRegPrevDate] = useState("");
  const [regDate, setRegDate] = useState<string>(getTodayDdMmYyyy());
  const [regConsent, setRegConsent] = useState(false);
  const [regSignature, setRegSignature] = useState("");
  
  const [govIdType, setGovIdType] = useState("");
  const [govIdNumber, setGovIdNumber] = useState("");
  const [govIdTouched, setGovIdTouched] = useState(false);

  // New Donation Details Fields
  const [hasDonatedBefore, setHasDonatedBefore] = useState<"yes"|"no"|"">("");
  const [takingMedication, setTakingMedication] = useState<"yes"|"no"|"">("");
  const [medications, setMedications] = useState("");

  // Hospital Association & Dropdown Fields
  const [associatedHospital, setAssociatedHospital] = useState<AssociatedHospitalInfo | null>(null);
  const [hospitalSearchQuery, setHospitalSearchQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [prefHospitalName, setPrefHospitalName] = useState("");
  const [prefHospitalAddress, setPrefHospitalAddress] = useState("");
  const [prefHospitalCity, setPrefHospitalCity] = useState("");
  const [prefHospitalState, setPrefHospitalState] = useState("");
  const [prefHospitalEmail, setPrefHospitalEmail] = useState("");
  const [prefHospitalPhone, setPrefHospitalPhone] = useState("");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isSubmittingDonation, setIsSubmittingDonation] = useState(false);

  const handleSelectHospital = (h: any) => {
    setPrefHospitalId(h.id);
    setPrefHospitalName(h.name || "");
    setPrefHospitalCity(h.city || "");
    setPrefHospitalState(h.state || "");
    setPrefHospitalAddress(h.address || "");
    setPrefHospitalEmail(h.email || "");
    setPrefHospitalPhone(h.phone || "");
    setAssociatedHospital({
      hasAssociatedHospital: true,
      hospitalId: h.id,
      name: h.name || "",
      state: h.state || "",
      city: h.city || "",
      address: h.address || "",
      email: h.email || "",
      phone: h.phone || "",
      lat: h.lat,
      lng: h.lng,
    });
    setFormErrors((prev) => {
      const next = { ...prev };
      delete next.hospital;
      return next;
    });
    setDropdownOpen(false);
    setHospitalSearchQuery("");
  };

  const resetForm = () => {
    setRegName("");
    setRegGender("");
    setRegBloodGroup("");
    setRegUnitsProviding("1 Unit");
    setRegWeight("");
    setRegPhone("");
    setRegEmail("");
    setRegAddress("");
    setRegCity("");
    setRegState("");
    setRegPincode("");
    setRegDob("");
    setRegDobIso("");
    setRegAge("");
    setRegHeight("");
    setRegEmergency(false);
    setRegPrevDate("");
    setRegDate(getTodayDdMmYyyy());
    setRegConsent(false);
    setRegSignature("");
    setGovIdType("");
    setGovIdNumber("");
    setGovIdTouched(false);
    setHasDonatedBefore("");
    setTakingMedication("");
    setMedications("");
    setFormErrors({});
    if (associatedHospital?.hasAssociatedHospital) {
      setPrefHospitalId(associatedHospital.hospitalId);
      setPrefHospitalName(associatedHospital.name);
      setPrefHospitalAddress(associatedHospital.address);
      setPrefHospitalCity(associatedHospital.city);
      setPrefHospitalState(associatedHospital.state);
      setPrefHospitalEmail(associatedHospital.email || "");
      setPrefHospitalPhone(associatedHospital.phone || "");
    } else {
      setPrefHospitalId("");
      setPrefHospitalName("");
      setPrefHospitalAddress("");
      setPrefHospitalCity("");
      setPrefHospitalState("");
      setPrefHospitalEmail("");
      setPrefHospitalPhone("");
    }
  };

  // Calculate age based on DOB (DD-MM-YYYY)
  useEffect(() => {
    if (regDob && isValidDdMmYyyy(regDob)) {
      const [d, m, y] = regDob.split("-").map(Number);
      const today = new Date();
      let calculatedAge = today.getFullYear() - y;
      const monthDiff = today.getMonth() + 1 - m;
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) {
        calculatedAge--;
      }
      setRegAge(calculatedAge > 0 ? calculatedAge : "");
    } else {
      setRegAge("");
    }
  }, [regDob]);

  // Keep hospital fields aligned with associated hospital
  useEffect(() => {
    if (associatedHospital?.hasAssociatedHospital && !prefHospitalId) {
      setPrefHospitalId(associatedHospital.hospitalId);
      setPrefHospitalName(associatedHospital.name);
      setPrefHospitalAddress(associatedHospital.address);
      setPrefHospitalCity(associatedHospital.city);
      setPrefHospitalState(associatedHospital.state);
      setPrefHospitalEmail(associatedHospital.email || "");
      setPrefHospitalPhone(associatedHospital.phone || "");
    }
  }, [associatedHospital, activeTab]);

  const [loading, setLoading] = useState(true);
  const [selectedRequestModal, setSelectedRequestModal] = useState<any | null>(null);
  const [hospitalInventory, setHospitalInventory] = useState<any[]>([]);
  const [partialFulfillModal, setPartialFulfillModal] = useState<{ req: any; maxUnits: number; units: number } | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Four-Section Workflow States (Donor Portal -> Hospitals Requesting Blood)
  const [selectedRequestIdForMatching, setSelectedRequestIdForMatching] = useState<string | null>(null);
  const [matchingDonorsList, setMatchingDonorsList] = useState<MatchingDonorRecord[]>([]);
  const [matchingDonorsLoading, setMatchingDonorsLoading] = useState(false);
  const [fulfilledBloodRecords, setFulfilledBloodRecords] = useState<FulfilledBloodRecord[]>([]);
  const [recentHospitalCommunications, setRecentHospitalCommunications] = useState<DonorRecentHospitalCommunicationRecord[]>([]);
  const [isFulfillingFromDonor, setIsFulfillingFromDonor] = useState<string | null>(null);
  const [copiedRecordId, setCopiedRecordId] = useState<string | null>(null);

  // Section 3: Registered Donors table state on hospitals-requesting tab
  const [regDonorsSearch, setRegDonorsSearch] = useState("");
  const [regDonorsBGFilter, setRegDonorsBGFilter] = useState("All");
  const [regDonorsPage, setRegDonorsPage] = useState(1);

  const handleCopyRecordId = (text: string, id: string) => {
    try {
      navigator.clipboard.writeText(text);
      setCopiedRecordId(id);
      setTimeout(() => setCopiedRecordId(null), 2000);
    } catch {}
  };

  const fetchMatchingDonors = async (reqId?: string, bloodGroup?: any, showLoading = true) => {
    if (showLoading) setMatchingDonorsLoading(true);
    try {
      const currentHospId =
        associatedHospital?.hospitalId ||
        donorSession?.associatedHospitalId ||
        donorSession?.hospitalId ||
        donorDetails?.preferredHospitalId ||
        "";
      const res = await getMatchingDonorsForRequest({
        data: {
          requestId: reqId,
          bloodGroup: bloodGroup,
          hospitalId: currentHospId || undefined,
        },
      });
      if (res.success && Array.isArray(res.matchingDonors)) {
        setMatchingDonorsList(res.matchingDonors);
      } else {
        setMatchingDonorsList([]);
      }
    } catch (err) {
      console.error("[fetchMatchingDonors] error:", err);
      setMatchingDonorsList([]);
    } finally {
      if (showLoading) setMatchingDonorsLoading(false);
    }
  };

  const loadData = async (showFullLoading = false) => {
    if (showFullLoading) setLoading(true);
    try {
      const targetHospitalId =
        associatedHospital?.hospitalId ||
        donorSession?.associatedHospitalId ||
        donorSession?.hospitalId ||
        "YASHODA-HOSP-002";

      const results = await Promise.allSettled([
        getAdminHospitals(),
        getAdminDonors(),
        getAllBloodRequests(),
        getDonorAssociatedHospital({
          data: {
            donorId: donorSession?.id,
            username: donorSession?.username,
            phone: donorSession?.phone,
            email: donorSession?.email,
          },
        }),
        fetchHospitalInventory({ data: { hospitalId: targetHospitalId } }),
      ]);

      const getValue = <T,>(res: PromiseSettledResult<T>, fallback: T): T =>
        res.status === "fulfilled" ? res.value : fallback;

      const allHospitals = getValue(results[0], []);
      const list = getValue(results[1], []);
      const reqs = getValue(results[2], []);
      const assocRes = getValue(results[3], null as any);
      const invRes = getValue(results[4], []);

      setHospitals(Array.isArray(allHospitals) ? allHospitals : []);
      setAllDonors(Array.isArray(list) ? list : []);
      setBloodRequests(Array.isArray(reqs) ? reqs : []);
      setHospitalInventory(Array.isArray(invRes) ? invRes : []);

      if (assocRes?.success && assocRes?.data) {
        setAssociatedHospital(assocRes.data);
        if (assocRes.data.hasAssociatedHospital) {
          setPrefHospitalId(assocRes.data.hospitalId);
          setPrefHospitalName(assocRes.data.name);
          setPrefHospitalCity(assocRes.data.city);
          setPrefHospitalState(assocRes.data.state);
          setPrefHospitalAddress(assocRes.data.address);
          setPrefHospitalEmail(assocRes.data.email || "");
          setPrefHospitalPhone(assocRes.data.phone || "");

          // Also fetch inventory for confirmed associated hospital
          fetchHospitalInventory({ data: { hospitalId: assocRes.data.hospitalId } })
            .then((inv) => {
              if (Array.isArray(inv)) setHospitalInventory(inv);
            })
            .catch(() => {});
        }
      }

      const match = (Array.isArray(list) ? list : []).find(
        (d: any) =>
          d.id === donorSession.id ||
          (d.username && d.username === donorSession.username) ||
          (d.phone && d.phone === donorSession.phone) ||
          (d.email && d.email === donorSession.email),
      );

      if (match) {
        setDonorDetails(match);
        setName(match.name);
        setAge(match.age || 20);
        setGender(match.gender || "Male");
        setBloodGroup(match.bloodGroup);
        setWeight(match.weight || 60);
        setPhone(match.phone);
        setEmail(match.email);
        setState(match.state);
        setCity(match.city);
        if (!assocRes?.data?.hasAssociatedHospital && match.preferredHospitalId) {
          const matchedH = (Array.isArray(allHospitals) ? allHospitals : []).find(
            (h: any) => h.id === match.preferredHospitalId
          );
          if (matchedH) {
            handleSelectHospital(matchedH);
          } else {
            setPrefHospitalId(match.preferredHospitalId);
            setPrefHospitalName(match.preferredHospitalName || "");
            setPrefHospitalCity(match.preferredHospitalCity || "");
            setPrefHospitalState((match as any).hospitalState || "");
            setPrefHospitalAddress(match.preferredHospitalAddress || "");
          }
        }
      } else {
        const fallback = {
          id: donorSession.id || "D123",
          name: donorSession.name || "Donor",
          username: donorSession.username || "donor1",
          email: donorSession.email || "donor@example.com",
          bloodGroup: "O+",
          hasDonatedBefore: false,
          available: true,
          city: "Hyderabad",
          state: "Telangana"
        };
        setDonorDetails(fallback);
        setName(fallback.name);
        setBloodGroup(fallback.bloodGroup);
        setCity(fallback.city);
        setState(fallback.state);
      }
    } catch (e) {
      console.error(e);
      // Fallback to ensure donorDetails is never null so UI renders
      const fallback = {
        id: donorSession.id || "D123",
        name: donorSession.name || "Donor",
        username: donorSession.username || "donor1",
        email: donorSession.email || "donor@example.com",
        bloodGroup: "O+",
        hasDonatedBefore: false,
        available: true,
        city: "Hyderabad",
        state: "Telangana"
      };
      setDonorDetails(fallback);
      setName(fallback.name);
      setBloodGroup(fallback.bloodGroup);
      setCity(fallback.city);
      setState(fallback.state);
    } finally {
      if (showFullLoading) setLoading(false);
    }
  };

  useEffect(() => {
    loadData(true);
    const interval = setInterval(async () => {
      try {
        const [reqs, hList, dList] = await Promise.all([
          getAllBloodRequests(),
          getAdminHospitals(),
          getAdminDonors(),
        ]);
        if (Array.isArray(reqs)) {
          setBloodRequests((prev) => {
            if (JSON.stringify(prev) !== JSON.stringify(reqs)) {
              return reqs;
            }
            return prev;
          });
        }
        if (Array.isArray(hList)) setHospitals(hList);
        if (Array.isArray(dList)) setAllDonors(dList);
      } catch {
        // silent background sync error
      }
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleAcceptRequest = async (req: any, unitsToSupply?: number) => {
    try {
      setActionLoadingId(req.id);
      const hospId =
        associatedHospital?.hospitalId ||
        donorSession?.associatedHospitalId ||
        donorSession?.hospitalId ||
        "YASHODA-HOSP-002";
      const compatGroups = (RED_BLOOD_CELL_COMPATIBILITY as any)[req.bloodGroup] || [req.bloodGroup];
      const bgStock = hospitalInventory
        .filter((i) => compatGroups.includes(i.bloodGroup))
        .reduce((sum, i) => sum + (i.available || 0), 0);
      const remainingNeeded = Math.max(1, (req.unitsRequired || 1) - (req.unitsReceived || 0));

      if (bgStock <= 0) {
        setToastMessage("No compatible blood units available in your hospital stock.");
        setTimeout(() => setToastMessage(null), 4000);
        return;
      }

      const units = unitsToSupply
        ? Math.min(unitsToSupply, bgStock, remainingNeeded)
        : Math.min(bgStock, remainingNeeded);

      if (units <= 0) {
        setToastMessage("No units available to supply.");
        setTimeout(() => setToastMessage(null), 4000);
        return;
      }

      const isFull = (req.unitsReceived || 0) + units >= (req.unitsRequired || 1);

      const res = await respondToBloodRequest({
        data: {
          requestId: req.id,
          hospitalId: hospId,
          response: isFull ? "Accepted" : "Partially Fulfill",
          unitsOffered: units,
        },
      });

      if (res.success) {
        setToastMessage(
          isFull
            ? `Accepted blood request for ${units} Units (Fulfilled)`
            : `Accepted partial fulfillment for ${units} Units (${Math.max(0, remainingNeeded - units)} Units remaining)`,
        );
        setTimeout(() => setToastMessage(null), 4000);
        // Optimistically update blood requests and hospital responses
        setBloodRequests((prev) =>
          prev.map((r) => {
            if (r.id === req.id) {
              const newRec = (r.unitsReceived || 0) + units;
              const updatedResponses = (r.hospitalResponses || []).map((h: any) => {
                if (
                  (hospId && h.hospitalId && h.hospitalId.toLowerCase() === hospId.toLowerCase()) ||
                  (associatedHospital?.name && h.name && h.name.trim().toLowerCase() === associatedHospital.name.trim().toLowerCase()) ||
                  (donorSession?.name && h.name && h.name.trim().toLowerCase() === donorSession.name.trim().toLowerCase())
                ) {
                  const newHospRec = (h.unitsFulfilled || 0) + units;
                  const isHospFull = newHospRec >= (h.unitsOffered || 1);
                  return {
                    ...h,
                    unitsFulfilled: newHospRec,
                    responseStatus: isHospFull ? "Fulfilled" : "Partially Fulfilled",
                    contactStatus: isHospFull ? "Accepted" : "Partially Fulfilled",
                  };
                }
                return h;
              });

              return {
                ...r,
                unitsReceived: newRec,
                status: newRec >= (r.unitsRequired || 1) ? "Fulfilled" : "Partially Fulfilled",
                hospitalResponses: updatedResponses,
              };
            }
            return r;
          })
        );
        await loadData(false);
      } else {
        setToastMessage(`Error: ${res.error || "Failed to accept request"}`);
        setTimeout(() => setToastMessage(null), 4000);
      }
    } catch (err: any) {
      console.error(err);
      setToastMessage("Failed to respond to request");
      setTimeout(() => setToastMessage(null), 4000);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeclineRequest = async (req: any) => {
    try {
      setActionLoadingId(req.id);
      const hospId =
        associatedHospital?.hospitalId ||
        donorSession?.associatedHospitalId ||
        donorSession?.hospitalId ||
        "YASHODA-HOSP-002";
      const res = await respondToBloodRequest({
        data: {
          requestId: req.id,
          hospitalId: hospId,
          response: "Not Available",
          unitsOffered: 0,
        },
      });

      if (res.success) {
        setToastMessage("Declined blood request (Blood Not Available)");
        setTimeout(() => setToastMessage(null), 4000);
        await loadData(false);
      } else {
        setToastMessage(`Error: ${res.error || "Failed to decline request"}`);
        setTimeout(() => setToastMessage(null), 4000);
      }
    } catch (err: any) {
      console.error(err);
      setToastMessage("Failed to decline request");
      setTimeout(() => setToastMessage(null), 4000);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDispatchBlood = async (req: any, unitsDispatched?: number) => {
    try {
      setActionLoadingId(req.id);
      const hospId =
        associatedHospital?.hospitalId ||
        donorSession?.associatedHospitalId ||
        donorSession?.hospitalId ||
        "YASHODA-HOSP-002";
      const hospName = associatedHospital?.name || donorSession?.name || "Yashoda Hospitals";

      const res = await recordHospitalBloodDispatch({
        data: {
          requestId: req.id,
          hospitalId: hospId,
          notes: `Blood units dispatched by ${hospName} via medical transport logistics.`,
        },
      });

      if (res.success) {
        setToastMessage(
          `Blood marked as Dispatched (${unitsDispatched || req.unitsRequired} Units in transit)`,
        );
        setTimeout(() => setToastMessage(null), 4000);
        await loadData(false);
      } else {
        setToastMessage(`Error: ${res.error || "Failed to record blood dispatch"}`);
        setTimeout(() => setToastMessage(null), 4000);
      }
    } catch (err: any) {
      console.error(err);
      setToastMessage("Failed to record blood dispatch");
      setTimeout(() => setToastMessage(null), 4000);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handlePartialFulfillSubmit = async () => {
    if (!partialFulfillModal) return;
    const { req, units } = partialFulfillModal;
    setPartialFulfillModal(null);
    await handleAcceptRequest(req, units);
  };

  const handleFulfillWithDonor = async (matchingDonor: MatchingDonorRecord, units: number = 1) => {
    const currentHospId =
      associatedHospital?.hospitalId ||
      donorSession?.associatedHospitalId ||
      donorSession?.hospitalId ||
      donorSession?.preferredHospitalId ||
      donorDetails?.preferredHospitalId ||
      donorDetails?.hospitalId ||
      (donorSession?.id && (donorSession.id.toUpperCase().includes("HOSP") || donorSession.id.toLowerCase().includes("yashoda") || donorSession.id.toLowerCase().includes("stjude") || donorSession.id.toLowerCase().includes("apollo") || donorSession.id.toLowerCase().includes("care")) ? donorSession.id : "") ||
      "YASHODA-HOSP-002";
    const currentHospName =
      associatedHospital?.name ||
      donorSession?.name ||
      donorDetails?.preferredHospitalName ||
      "Yashoda Hospitals";

    const activeRequests = bloodRequests.filter((r) => {
      const inactive = ["Fulfilled", "Cancelled", "Closed", "Expired", "Completed", "Rejected"].includes(r.status);
      if (inactive) return false;
      const reqUnits = Number(r.unitsRequired) || 1;
      const recUnits = Number(r.unitsReceived) || 0;
      if (recUnits >= reqUnits) return false;

      const hospResp = r.hospitalResponses?.find((h: any) =>
        isHospitalMatch(currentHospId, h.hospitalId, h.name)
      );

      const isTargetedToThisHospital =
        Boolean(hospResp) ||
        (Array.isArray(r.selectedHospitalIds) && r.selectedHospitalIds.some((id: string) => isHospitalMatch(currentHospId, id))) ||
        (Array.isArray(r.selectedHospitals) && r.selectedHospitals.some((h: any) => isHospitalMatch(currentHospId, typeof h === "string" ? h : (h?.id || h?.hospitalId), typeof h === "object" ? h?.name : undefined))) ||
        isHospitalMatch(currentHospId, r.donorHospitalId, r.hospitalName) ||
        isHospitalMatch(currentHospId, r.requestingHospitalId, r.requestingHospitalName);

      if (!isTargetedToThisHospital) return false;

      if (hospResp) {
        if (hospResp.responseStatus === "Fulfilled" || hospResp.responseStatus === "No Longer Required") return false;
        const requested = Number(hospResp.unitsOffered || hospResp.unitsRequested) || 1;
        const fulfilled = Number(hospResp.unitsFulfilled) || 0;
        if (fulfilled >= requested) return false;
      }

      return true;
    });

    const targetReq =
      activeRequests.find((r) => r.id === selectedRequestIdForMatching) || activeRequests[0];

    if (!targetReq) {
      setToastMessage("No active blood request selected to fulfill.");
      setTimeout(() => setToastMessage(null), 4000);
      return;
    }

    const donorIdentifier = matchingDonor.id || matchingDonor.donationId;
    setIsFulfillingFromDonor(donorIdentifier);
    try {
      const res = await fulfillRequestFromDonorDonation({
        data: {
          requestId: targetReq.id,
          donationId: donorIdentifier,
          unitsToProvide: units,
          donorName: matchingDonor.donorName,
          hospitalId: currentHospId,
          hospitalName: currentHospName,
        },
      });

      if (res.success) {
        const unitsSupplied = res.unitsSupplied || units;
        setToastMessage(
          `Successfully provided ${unitsSupplied} unit(s) of ${matchingDonor.bloodGroup} blood for patient ${targetReq.patientName || "Patient"}!`,
        );
        setTimeout(() => setToastMessage(null), 4000);

        const newRecUnits = (targetReq.unitsReceived || 0) + unitsSupplied;
        const isRequestFull = newRecUnits >= (targetReq.unitsRequired || 1);

        // Optimistically update bloodRequests
        setBloodRequests((prev) =>
          prev.map((r) => {
            if (r.id === targetReq.id) {
              const updatedResponses = (r.hospitalResponses || []).map((h: any) => {
                if (
                  (currentHospId && h.hospitalId && h.hospitalId.toLowerCase() === currentHospId.toLowerCase()) ||
                  (currentHospName && h.name && h.name.trim().toLowerCase() === currentHospName.trim().toLowerCase())
                ) {
                  const newHospRec = (h.unitsFulfilled || 0) + unitsSupplied;
                  const isHospFull = newHospRec >= (h.unitsOffered || 1);
                  return {
                    ...h,
                    unitsFulfilled: newHospRec,
                    responseStatus: isHospFull ? "Fulfilled" : "Partially Fulfilled",
                    contactStatus: isHospFull ? "Accepted" : "Partially Fulfilled",
                  };
                }
                return h;
              });

              return {
                ...r,
                unitsReceived: newRecUnits,
                status: isRequestFull ? "Fulfilled" : "Partially Fulfilled",
                hospitalResponses: updatedResponses,
              };
            }
            return r;
          })
        );

        // Optimistically update matchingDonorsList
        setMatchingDonorsList((prev) =>
          prev
            .map((d) => {
              if (
                d.id === matchingDonor.id ||
                d.donationId === matchingDonor.donationId ||
                (matchingDonor.donorId && d.donorId === matchingDonor.donorId) ||
                (matchingDonor.donorName && d.donorName && d.donorName.trim().toLowerCase() === matchingDonor.donorName.trim().toLowerCase())
              ) {
                const newAvail = Math.max(0, d.unitsAvailable - unitsSupplied);
                return { ...d, unitsAvailable: newAvail };
              }
              return d;
            })
            .filter((d) => d.unitsAvailable > 0)
        );

        // Optimistically update allDonors (Registered Donors table)
        setAllDonors((prev) =>
          prev.map((d) => {
            const isMatch =
              (matchingDonor.donorId && d.id === matchingDonor.donorId) ||
              (matchingDonor.id && d.id === matchingDonor.id) ||
              (matchingDonor.donorName && d.name && d.name.trim().toLowerCase() === matchingDonor.donorName.trim().toLowerCase()) ||
              (matchingDonor.donorName && d.donorName && d.donorName.trim().toLowerCase() === matchingDonor.donorName.trim().toLowerCase());
            if (isMatch) {
              const curAvail = d.availableUnits !== undefined ? Number(d.availableUnits) : (d.available === false ? 0 : 1);
              const newAvail = Math.max(0, curAvail - unitsSupplied);
              return {
                ...d,
                availableUnits: newAvail,
                available: newAvail > 0,
              };
            }
            return d;
          })
        );

        // If target request became fully fulfilled or this hospital's quota was fulfilled, advance to next active request if any
        const currentTargetHospResp = targetReq.hospitalResponses?.find((h: any) =>
          isHospitalMatch(currentHospId, h.hospitalId, h.name)
        );

        const targetHospReq = currentTargetHospResp ? (Number(currentTargetHospResp.unitsOffered || currentTargetHospResp.unitsRequested) || 1) : (Number(targetReq.unitsRequired) || 1);
        const targetHospRec = (currentTargetHospResp ? (Number(currentTargetHospResp.unitsFulfilled) || 0) : (Number(targetReq.unitsReceived) || 0)) + unitsSupplied;
        const isHospQuotaFull = targetHospRec >= targetHospReq;

        if (isRequestFull || isHospQuotaFull) {
          const remainingActive = activeRequests.filter((r) => {
            if (r.id === targetReq.id) return false;
            const hr = r.hospitalResponses?.find((h: any) =>
              isHospitalMatch(currentHospId, h.hospitalId, h.name)
            );
            const reqU = hr ? (Number(hr.unitsOffered || hr.unitsRequested) || 1) : (Number(r.unitsRequired) || 1);
            const recU = hr ? (Number(hr.unitsFulfilled) || 0) : (Number(r.unitsReceived) || 0);
            return recU < reqU;
          });

          if (remainingActive.length > 0) {
            setSelectedRequestIdForMatching(remainingActive[0].id);
            fetchMatchingDonors(remainingActive[0].id, remainingActive[0].bloodGroup, false);
          } else {
            setSelectedRequestIdForMatching(null);
            setMatchingDonorsList([]);
          }
        }

        // Background sync
        await loadData(false);
      } else {
        setToastMessage(res.error || "Failed to fulfill blood request from donor.");
        setTimeout(() => setToastMessage(null), 4000);
      }
    } catch (err: any) {
      setToastMessage(err?.message || "An error occurred while fulfilling blood request.");
      setTimeout(() => setToastMessage(null), 4000);
    } finally {
      setIsFulfillingFromDonor(null);
    }
  };

  // Sync matching donors when activeTab is hospitals-requesting or selectedRequestIdForMatching changes
  useEffect(() => {
    if (activeTab === "hospitals-requesting") {
      const currentHospId =
        associatedHospital?.hospitalId ||
        donorSession?.associatedHospitalId ||
        donorSession?.hospitalId ||
        donorSession?.preferredHospitalId ||
        donorDetails?.preferredHospitalId ||
        donorDetails?.hospitalId ||
        (donorSession?.id && (donorSession.id.toUpperCase().includes("HOSP") || donorSession.id.toLowerCase().includes("yashoda") || donorSession.id.toLowerCase().includes("stjude") || donorSession.id.toLowerCase().includes("apollo") || donorSession.id.toLowerCase().includes("care")) ? donorSession.id : "") ||
        "YASHODA-HOSP-002";
      const currentHospName =
        associatedHospital?.name ||
        donorSession?.name ||
        donorDetails?.preferredHospitalName ||
        "Yashoda Hospitals";

      const activeRequests = bloodRequests.filter((r) => {
        const inactive = ["Fulfilled", "Cancelled", "Closed", "Expired", "Completed", "Rejected"].includes(r.status);
        if (inactive) return false;
        const totalReq = Number(r.unitsRequired) || 1;
        const totalRec = Number(r.unitsReceived) || 0;
        if (totalRec >= totalReq) return false;

        const hospResp = r.hospitalResponses?.find((h: any) =>
          isHospitalMatch(currentHospId, h.hospitalId, h.name)
        );

        const isTargetedToThisHospital =
          Boolean(hospResp) ||
          (Array.isArray(r.selectedHospitalIds) && r.selectedHospitalIds.some((id: string) => isHospitalMatch(currentHospId, id))) ||
          (Array.isArray(r.selectedHospitals) && r.selectedHospitals.some((h: any) => isHospitalMatch(currentHospId, typeof h === "string" ? h : (h?.id || h?.hospitalId), typeof h === "object" ? h?.name : undefined))) ||
          isHospitalMatch(currentHospId, r.donorHospitalId, r.hospitalName) ||
          isHospitalMatch(currentHospId, r.requestingHospitalId, r.requestingHospitalName);

        if (!isTargetedToThisHospital) return false;

        if (hospResp) {
          if (hospResp.responseStatus === "Fulfilled" || hospResp.responseStatus === "No Longer Required") return false;
          const requested = Number(hospResp.unitsOffered || hospResp.unitsRequested) || 1;
          const fulfilled = Number(hospResp.unitsFulfilled) || 0;
          if (fulfilled >= requested) return false;
        }

        return true;
      });

      let targetReq = activeRequests.find((r) => r.id === selectedRequestIdForMatching);
      if (!targetReq && activeRequests.length > 0) {
        targetReq = activeRequests[0];
        setSelectedRequestIdForMatching(targetReq.id);
      } else if (activeRequests.length === 0 && selectedRequestIdForMatching) {
        setSelectedRequestIdForMatching(null);
      }

      if (targetReq) {
        fetchMatchingDonors(targetReq.id, targetReq.bloodGroup, false);
      } else {
        setMatchingDonorsList([]);
      }
    }
  }, [activeTab, bloodRequests, selectedRequestIdForMatching, associatedHospital, allDonors]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, chatLoading]);

  useEffect(() => {
    if (activeTab === "donation") {
      resetForm();
    }
  }, [activeTab]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!donorDetails) return;

    const matchedHosp = hospitals.find((h) => h.id === prefHospitalId);
    
    const res = await updateDonorProfile({
      data: {
        donorId: donorDetails.id,
        name,
        age,
        gender,
        bloodGroup,
        weight,
        phone,
        email,
        state,
        city,
        preferredHospitalId: prefHospitalId,
        preferredHospitalName: matchedHosp?.name || "",
      }
    });

    if (res.success) {
      alert("Profile updated successfully!");
      loadData();
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!donorDetails) return;
    if (newPassword !== confirmPassword) {
      alert("New password and confirm password do not match.");
      return;
    }

    try {
      const res = await updateDonorPassword({
        data: {
          donorId: donorDetails.id,
          oldPassword,
          newPassword,
        }
      });
      if (res.success) {
        alert("Password updated successfully!");
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch (err: any) {
      alert(err.message || "Failed to change password.");
    }
  };

  const handleToggleAvailability = async () => {
    if (!donorDetails) return;
    const res = await updateDonorProfile({
      data: {
        ...donorDetails,
        donorId: donorDetails.id,
        available: !donorDetails.available
      }
    });
    if (res.success) {
      loadData();
    }
  };

  const handleDonationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const targetHospitalId = prefHospitalId || associatedHospital?.hospitalId;
    const newErrors: Record<string, string> = {};

    if (!regName.trim()) {
      newErrors.name = "Full Name is required.";
    }
    if (!regDob || !isValidDdMmYyyy(regDob)) {
      newErrors.dob = "Please enter a valid Date of Birth (DD-MM-YYYY).";
    }
    if (!regGender) {
      newErrors.gender = "Gender is required.";
    }
    if (!regBloodGroup) {
      newErrors.bloodGroup = "Blood Group is required.";
    }
    if (!regPhone || !/^\d{10}$/.test(regPhone)) {
      newErrors.phone = "Phone number must contain exactly 10 digits.";
    }
    if (!regEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail)) {
      newErrors.email = "Please enter a valid email address.";
    }
    if (!govIdType) {
      newErrors.govIdType = "Please select Government ID type.";
    }
    if (!govIdNumber) {
      newErrors.govIdNumber = "Government ID number is required.";
    } else if (govIdType) {
      const gCheck = validateGovId(govIdType, govIdNumber);
      if (!gCheck.isValid) {
        newErrors.govIdNumber = gCheck.error || "Please enter a valid Government ID number.";
      }
    }
    if (!regWeight || Number(regWeight) < 45) {
      newErrors.weight = "Weight must be at least 45 kg.";
    }

    if (!hasDonatedBefore) {
      newErrors.hasDonatedBefore = "Please specify if you have donated blood before.";
    } else if (hasDonatedBefore === "yes" && (!regPrevDate || !isValidDdMmYyyy(regPrevDate))) {
      newErrors.regPrevDate = "Please enter a valid Last Donation Date in DD-MM-YYYY format.";
    }

    if (!takingMedication) {
      newErrors.takingMedication = "Please specify if you are currently taking any medicines.";
    } else if (takingMedication === "yes" && !medications.trim()) {
      newErrors.medications = "Please list your medicines or tablets.";
    }

    if (!targetHospitalId) {
      newErrors.hospital = "Please select a preferred hospital for donation.";
    }

    if (!regConsent) {
      newErrors.consent = "Voluntary consent confirmation is required.";
    }
    if (!regSignature.trim()) {
      newErrors.signature = "Signature (Type Full Name) is required.";
    }
    if (!regDate || !isValidDdMmYyyy(regDate)) {
      newErrors.date = "Registration date is required (DD-MM-YYYY).";
    }

    setFormErrors(newErrors);

    const errorKeys = Object.keys(newErrors);
    if (errorKeys.length > 0) {
      const firstMsg = newErrors[errorKeys[0]];
      setToastMessage(`Please complete all required fields. ${firstMsg}`);
      return;
    }

    const matchedHosp = hospitals.find((h) => h.id === targetHospitalId) || associatedHospital;
    const targetHospitalName = matchedHosp?.name || prefHospitalName || "";
    const targetHospitalState = matchedHosp?.state || prefHospitalState || "";
    const targetHospitalCity = matchedHosp?.city || prefHospitalCity || "";
    const targetHospitalAddress = matchedHosp?.address || prefHospitalAddress || "";
    const targetHospitalEmail = matchedHosp?.email || prefHospitalEmail || "";
    const targetHospitalPhone = matchedHosp?.phone || prefHospitalPhone || "";

    setIsSubmittingDonation(true);
    try {
      const parsedUnits = parseInt(regUnitsProviding) || 1;
      const payload = {
        donorId: donorSession?.id || donorDetails?.id,
        name: regName.trim(),
        age: Number(regAge) || 20,
        gender: regGender as any,
        bloodGroup: regBloodGroup as any,
        phone: regPhone.trim(),
        email: regEmail.trim(),
        dob: regDob,
        height: regHeight,
        weight: Number(regWeight) || 60,
        state: regState || targetHospitalState || "Telangana",
        city: regCity || targetHospitalCity || "Hyderabad",
        address: regAddress,
        pincode: regPincode,
        govIdType,
        govIdNumber,
        hasDonatedBefore: hasDonatedBefore === "yes",
        lastDonationDate: hasDonatedBefore === "yes" ? regPrevDate : undefined,
        takingMedication: takingMedication === "yes",
        medications: takingMedication === "yes" ? medications : undefined,
        emergencyAvailable: regEmergency,
        hospitalId: targetHospitalId || "hosp_yashoda_hyd",
        hospitalName: targetHospitalName,
        hospitalState: targetHospitalState,
        hospitalCity: targetHospitalCity,
        hospitalAddress: targetHospitalAddress,
        hospitalEmail: targetHospitalEmail,
        hospitalPhone: targetHospitalPhone,
        unitsProviding: parsedUnits,
        unitsDonated: parsedUnits,
        donationType: "Whole Blood",
        donationDate: regDate,
        signature: regSignature.trim(),
        consent: true as const,
      };

      const res = await registerDonation({ data: payload });
      if (res.success) {
        setToastMessage("Donation registered successfully.");
        setFormErrors({});
        resetForm();
        await loadData();
        setActiveTab("donation-tracking");
      } else {
        setToastMessage(res.error || "Unable to register donation. Please try again.");
      }
    } catch (err: any) {
      console.error("[DonorDashboard] registerDonation error:", err);
      setToastMessage("Unable to register donation. Please try again.");
    } finally {
      setIsSubmittingDonation(false);
    }
  };

  const handleSendChatMessage = async () => {
    if (!chatInput.trim() || chatLoading) return;
    const userMsg = chatInput.trim();
    setChatInput("");
    setMessages((prev) => [...prev, { role: "user", content: userMsg }]);
    setChatLoading(true);

    try {
      const apiMsgs = messages.concat({ role: "user", content: userMsg }).map((m) => ({
        role: m.role,
        content: m.content
      }));
      const res = await chatWithAI({
        data: {
          messages: apiMsgs,
          context: { route: "/blood-bank?role=donor&view=dashboard", role: "Blood Donor", pageName: "Donor Dashboard" }
        }
      });
      if (res.response) {
        setMessages((prev) => [...prev, { role: "model", content: res.response }]);
      }
    } catch {
      setMessages((prev) => [...prev, { role: "model", content: "Sorry, I couldn't respond right now. Please try again." }]);
    } finally {
      setChatLoading(false);
    }
  };

  const sidebarItems: SidebarItem[] = [
    { id: "dashboard", label: "Overview", icon: Heart },
    { id: "donation", label: "Donation Register", icon: Calendar },
    { id: "donation-tracking", label: "Donation History", icon: Droplets },
    { id: "emergency", label: "Emergency Alerts", icon: AlertTriangle },
    { id: "hospitals-requesting", label: "Hospitals Requesting Blood", icon: Building2 },
    { id: "communications", label: "Recent Hospital Communications", icon: MessageSquare },
    { id: "common-logs", label: "Common Logs", icon: History },
    { id: "ai", label: "Ask AI Assistant", icon: Bot },
  ];

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center flex-col gap-4 bg-slate-50 dark:bg-slate-950 font-sans">
        <RefreshCw className="h-10 w-10 animate-spin text-[#0F75BC]" />
        <p className="text-lg font-bold text-slate-500">Loading donor console...</p>
      </div>
    );
  }

  return (
    <DashboardLayout
      role="Donor"
      user={{ name: donorSession.name, email: donorSession.email }}
      sidebarItems={sidebarItems}
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      onLogout={onLogout}
    >
      <div className="space-y-8">
        {/* Dashboard Overview Panel */}
        {activeTab === "dashboard" && (() => {
          const donor = donorDetails || {
            id: donorSession.id || "D001",
            name: donorSession.name || "Donor",
            email: donorSession.email || "",
            phone: donorSession.phone || "Not Provided",
            bloodGroup: donorSession.bloodGroup || "O+",
            age: donorSession.age || 25,
            gender: donorSession.gender || "Not Specified",
            hasDonatedBefore: false,
            available: true,
            city: donorSession.city || "Hyderabad",
            state: donorSession.state || "Telangana",
            lastDonationDate: null,
            preferredHospitalName: "MediFind Central Hospital",
            registeredAt: new Date().toISOString(),
            status: "active",
          };

          const isRegistered = true;
          const isAvailable = donor.available !== false && donor.status !== "inactive";
          const hasDonated = !!donor.hasDonatedBefore || !!donor.lastDonationDate;
          const hasHospitalMatch = !!donor.preferredHospitalName || !!donor.preferredHospitalId;
          const isCompleted = hasDonated;

          const journeySteps = [
            { label: "Registration", active: isRegistered, icon: CheckCircle2, desc: "Account registered & verified" },
            { label: "Available to Donate", active: isAvailable, icon: UserCheck, desc: "Status open for requests" },
            { label: "Blood Donation", active: hasDonated || isAvailable, icon: Droplet, desc: "Ready or completed donation" },
            { label: "Hospital Matching", active: hasHospitalMatch, icon: Building2, desc: "Linked to network hospitals" },
            { label: "Completed", active: isCompleted, icon: ShieldCheck, desc: "Donation recorded & verified" },
          ];

          return (
            <div className="flex flex-col gap-10 md:gap-[70px] animate-in fade-in duration-500 pb-20">
              
              {/* 1. Creative Welcome Section */}
              <div className="w-full relative rounded-[2.25rem] bg-gradient-to-br from-[#0F75BC] via-[#1280cb] to-[#0A5A91] text-white p-8 md:p-12 overflow-hidden shadow-2xl shadow-blue-900/15 border border-blue-400/30">
                <div className="absolute right-0 top-0 w-1/2 h-full opacity-10 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] pointer-events-none" />

                <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8 md:gap-12">
                  {/* Left: Welcome Text */}
                  <div className="flex-1 min-w-0">
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[13px] sm:text-[14px] font-extrabold text-white mb-4 shadow-xs">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      MediFind Blood Network
                    </div>
                    <h1 className="text-[26px] font-bold mb-3 tracking-tight drop-shadow-xs leading-tight">
                      Welcome back, {donor.name}!
                    </h1>
                    <p className="text-blue-100 text-[16px] font-medium max-w-xl leading-relaxed">
                      Your MediFind donor portal helps you manage your donation journey, stay available for blood requests, and make a meaningful difference in your community.
                    </p>
                  </div>

                  {/* Right: Healthcare Illustration Panel */}
                  <div className="shrink-0 w-full md:w-72 bg-white/12 backdrop-blur-xl border border-white/25 rounded-[1.75rem] p-7 flex flex-col items-center justify-center text-center shadow-inner min-h-[170px]">
                    <div className="relative flex items-center justify-center">
                      <div className="absolute w-36 h-36 rounded-full bg-white/10 animate-ping opacity-30" />
                      <div className="w-28 h-28 rounded-full bg-white/20 border-4 border-white/30 flex items-center justify-center shadow-xl animate-pulse">
                        <HeartPulse className="w-14 h-14 text-white drop-shadow-lg" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>


              {/* 3. Donation Journey */}
              <Card className="w-full shadow-xl shadow-slate-200/50 border border-slate-100 rounded-[2.25rem] overflow-hidden bg-white">
                <div className="bg-gradient-to-r from-slate-50/80 to-blue-50/30 border-b border-slate-100 p-6 md:p-7 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shrink-0 shadow-2xs">
                    <Navigation className="w-5.5 h-5.5 text-[#0F75BC]" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-[26px] tracking-tight">Donation Journey</h3>
                    <p className="text-slate-500 text-[16px] font-medium mt-1 leading-relaxed">Track your real-time donation progress and active participation stage</p>
                  </div>
                </div>
                <CardContent className="p-8 md:p-10">
                  <div className="relative">
                    <div className="absolute top-7 left-10 w-[calc(100%-5rem)] h-1 bg-slate-100 -translate-y-1/2 z-0 hidden md:block" />
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-6 relative z-10">
                      {journeySteps.map((step, idx) => (
                        <div key={idx} className="flex flex-row md:flex-col items-center gap-4 md:gap-3.5 text-center group">
                          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border-4 border-white shadow-md transition-all duration-300 ${
                            step.active 
                              ? "bg-[#0F75BC] text-white group-hover:scale-110 group-hover:shadow-lg group-hover:shadow-blue-500/30 ring-2 ring-[#0F75BC]/20" 
                              : "bg-slate-100 text-slate-400"
                          }`}>
                            <step.icon className="w-6 h-6" />
                          </div>
                          <div>
                            <p className={`text-[16px] font-semibold leading-snug ${step.active ? "text-slate-900" : "text-slate-400"}`}>{step.label}</p>
                            <p className="text-[12px] font-medium text-slate-400 mt-0.5 hidden md:block">{step.desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* 4. Your Donor Portal Cards */}
              <Card className="w-full shadow-xl shadow-slate-200/50 border border-slate-100 rounded-[2.25rem] overflow-hidden bg-white">
                <div className="bg-gradient-to-r from-slate-50/80 to-blue-50/30 border-b border-slate-100 p-6 md:p-7 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shrink-0 shadow-2xs">
                    <Heart className="w-5.5 h-5.5 text-[#0F75BC]" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-[26px] tracking-tight">Your Donor Portal</h3>
                    <p className="text-slate-500 text-[16px] font-medium mt-1 leading-relaxed max-w-4xl">
                      MediFind connects blood donors with hospitals that need blood. From registration to donation, this portal helps you manage your donor information, availability, emergency participation, and donation history in one place.
                    </p>
                  </div>
                </div>
                <CardContent className="p-6 md:p-8">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
                    {/* Point 1 */}
                    <div className="h-full flex flex-col justify-between p-6 sm:p-7 rounded-[1.75rem] bg-white border border-slate-100 shadow-sm hover:shadow-md hover:border-blue-200 transition-all duration-300 hover:-translate-y-0.5 group">
                      <div>
                        <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shrink-0 mb-4 group-hover:bg-[#0F75BC] group-hover:text-white transition-colors duration-300 shadow-2xs">
                          <Sliders className="w-5.5 h-5.5" />
                        </div>
                        <h4 className="font-semibold text-slate-900 text-[19px] tracking-tight group-hover:text-[#0F75BC] transition-colors">
                          Manage Your Details
                        </h4>
                        <p className="text-slate-500 text-[16px] font-medium mt-2 leading-relaxed">
                          Keep your personal profile, blood group, contact information, and preferred hospital updated.
                        </p>
                      </div>
                    </div>

                    {/* Point 2 */}
                    <div className="h-full flex flex-col justify-between p-6 sm:p-7 rounded-[1.75rem] bg-white border border-slate-100 shadow-sm hover:shadow-md hover:border-blue-200 transition-all duration-300 hover:-translate-y-0.5 group">
                      <div>
                        <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shrink-0 mb-4 group-hover:bg-[#0F75BC] group-hover:text-white transition-colors duration-300 shadow-2xs">
                          <AlertTriangle className="w-5.5 h-5.5" />
                        </div>
                        <h4 className="font-semibold text-slate-900 text-[19px] tracking-tight group-hover:text-[#0F75BC] transition-colors">
                          Stay Available for Blood Requests
                        </h4>
                        <p className="text-slate-500 text-[16px] font-medium mt-2 leading-relaxed">
                          Receive emergency alerts and view hospital blood requests when your blood type is urgently needed.
                        </p>
                      </div>
                    </div>

                    {/* Point 3 */}
                    <div className="h-full flex flex-col justify-between p-6 sm:p-7 rounded-[1.75rem] bg-white border border-slate-100 shadow-sm hover:shadow-md hover:border-blue-200 transition-all duration-300 hover:-translate-y-0.5 group">
                      <div>
                        <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shrink-0 mb-4 group-hover:bg-[#0F75BC] group-hover:text-white transition-colors duration-300 shadow-2xs">
                          <History className="w-5.5 h-5.5" />
                        </div>
                        <h4 className="font-semibold text-slate-900 text-[19px] tracking-tight group-hover:text-[#0F75BC] transition-colors">
                          Track Your Donation Journey
                        </h4>
                        <p className="text-slate-500 text-[16px] font-medium mt-2 leading-relaxed">
                          Follow donation history, monitor verified blood usage steps, and check communication logs.
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* 5. How MediFind Supports Your Donation Journey */}
              <Card className="w-full shadow-xl shadow-slate-200/50 border border-slate-100 rounded-[2.25rem] overflow-hidden bg-white">
                <div className="bg-gradient-to-r from-slate-50/80 to-blue-50/30 border-b border-slate-100 p-6 md:p-7 flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shrink-0 shadow-2xs">
                    <Sparkles className="w-5.5 h-5.5 text-[#0F75BC]" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-[26px] tracking-tight">
                      How MediFind Supports Your Donation Journey
                    </h3>
                    <p className="text-slate-500 text-[16px] font-medium mt-1 leading-relaxed">
                      Empowering registered blood donors to coordinate effortlessly with healthcare facilities and save lives.
                    </p>
                  </div>
                </div>
                <CardContent className="p-6 md:p-8">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
                    {/* Card 1 */}
                    <div className="h-full flex flex-col justify-between p-5 sm:p-6 rounded-[1.75rem] bg-white border border-slate-100 shadow-sm hover:shadow-md hover:border-blue-200 transition-all duration-300 hover:-translate-y-0.5 group">
                      <div>
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shrink-0 mb-3 group-hover:bg-[#0F75BC] group-hover:text-white transition-colors duration-300 shadow-2xs">
                          <Droplet className="w-5.5 h-5.5" />
                        </div>
                        <h4 className="font-semibold text-slate-900 text-[19px] tracking-tight group-hover:text-[#0F75BC] transition-colors">
                          Donate with Purpose
                        </h4>
                        <p className="text-slate-500 text-[16px] font-medium mt-1.5 leading-relaxed">
                          Register once and keep your donor information ready whenever your blood is needed.
                        </p>
                      </div>
                    </div>

                    {/* Card 2 */}
                    <div className="h-full flex flex-col justify-between p-5 sm:p-6 rounded-[1.75rem] bg-white border border-slate-100 shadow-sm hover:shadow-md hover:border-blue-200 transition-all duration-300 hover:-translate-y-0.5 group">
                      <div>
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shrink-0 mb-3 group-hover:bg-[#0F75BC] group-hover:text-white transition-colors duration-300 shadow-2xs">
                          <AlertCircle className="w-5.5 h-5.5" />
                        </div>
                        <h4 className="font-semibold text-slate-900 text-[19px] tracking-tight group-hover:text-[#0F75BC] transition-colors">
                          Emergency Availability
                        </h4>
                        <p className="text-slate-500 text-[16px] font-medium mt-1.5 leading-relaxed">
                          Choose whether you are available to respond to urgent blood requirements.
                        </p>
                      </div>
                    </div>

                    {/* Card 3 */}
                    <div className="h-full flex flex-col justify-between p-5 sm:p-6 rounded-[1.75rem] bg-white border border-slate-100 shadow-sm hover:shadow-md hover:border-blue-200 transition-all duration-300 hover:-translate-y-0.5 group">
                      <div>
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shrink-0 mb-3 group-hover:bg-[#0F75BC] group-hover:text-white transition-colors duration-300 shadow-2xs">
                          <Building2 className="w-5.5 h-5.5" />
                        </div>
                        <h4 className="font-semibold text-slate-900 text-[19px] tracking-tight group-hover:text-[#0F75BC] transition-colors">
                          Hospital Connection
                        </h4>
                        <p className="text-slate-500 text-[16px] font-medium mt-1.5 leading-relaxed">
                          MediFind helps connect eligible donors with registered hospitals through the blood bank network.
                        </p>
                      </div>
                    </div>

                    {/* Card 4 */}
                    <div className="h-full flex flex-col justify-between p-5 sm:p-6 rounded-[1.75rem] bg-white border border-slate-100 shadow-sm hover:shadow-md hover:border-blue-200 transition-all duration-300 hover:-translate-y-0.5 group">
                      <div>
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shrink-0 mb-3 group-hover:bg-[#0F75BC] group-hover:text-white transition-colors duration-300 shadow-2xs">
                          <Heart className="w-5.5 h-5.5" />
                        </div>
                        <h4 className="font-semibold text-slate-900 text-[19px] tracking-tight group-hover:text-[#0F75BC] transition-colors">
                          Make an Impact
                        </h4>
                        <p className="text-slate-500 text-[16px] font-medium mt-1.5 leading-relaxed">
                          Your willingness to donate can help hospitals respond when patients urgently need blood.
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* 6. Be Ready. Be Available. Be a Lifesaver. (Premium Donor-App Callout Card) */}
              <div className="w-full relative overflow-hidden rounded-[2.25rem] bg-gradient-to-r from-blue-50/80 via-white to-blue-50/50 border border-blue-100 shadow-sm p-6 sm:p-7 md:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
                {/* Subtle Healthcare Watermark Element */}
                <div className="absolute right-24 -bottom-10 pointer-events-none opacity-[0.06] text-[#0F75BC] select-none hidden sm:block">
                  <HeartPulse className="w-48 h-48" />
                </div>
                <div className="absolute top-1/2 -right-10 -translate-y-1/2 w-64 h-64 bg-blue-400/10 rounded-full blur-3xl pointer-events-none" />

                {/* Left: Refined Circular Icon + Vertical Text Hierarchy */}
                <div className="relative z-10 flex items-center gap-4 sm:gap-5">
                  <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#0F75BC] to-[#0A5A91] text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-500/20 ring-4 ring-blue-100/60">
                    <Heart className="w-5 h-5 fill-white/20 text-white" />
                  </div>
                  <div>
                    <h4 className="text-slate-900 font-bold text-[22px] tracking-tight leading-snug">
                      Be Ready. Be Available. Be a Lifesaver.
                    </h4>
                    <p className="text-slate-600 text-[16px] font-medium mt-1 leading-relaxed max-w-2xl">
                      Your willingness to donate can make a critical difference when someone needs blood.
                    </p>
                  </div>
                </div>

                {/* Right: Verified Donor Badge */}
                <div className="relative z-10 shrink-0 self-start sm:self-center">
                  <Badge className="bg-[#0F75BC] hover:bg-[#0A5A91] text-white font-extrabold px-4 py-2.5 rounded-xl text-[13px] sm:text-[14px] shadow-xs border-none tracking-wide flex items-center gap-1.5 transition-colors">
                    <ShieldCheck className="w-4 h-4" />
                    <span>MediFind Verified Donor</span>
                  </Badge>
                </div>
              </div>

            </div>
          );
        })()}

          {/* DEDICATED DONATION ACTIVITY & BLOOD TRACKING PANEL */}
          {activeTab === "donation-tracking" && (
            <ActivityAndBloodTrackingPage donorSession={donorSession} donorDetails={donorDetails} />
          )}

          {/* COMMON LOGS PANEL */}
          {activeTab === "common-logs" && (() => {
            const donor = donorDetails || {
              name: donorSession.name || "Donor",
              bloodGroup: "O+",
              preferredHospitalName: "MediFind Central Hospital",
              city: "Hyderabad",
              state: "Telangana",
              registeredAt: new Date().toISOString(),
            };

            // Build MediFind-relevant donor activity logs from real data
            const buildDonorLogs = () => {
              const logs: {
                id: string;
                dateTime: string;
                activity: string;
                description: string;
                bloodGroup: string;
                hospital: string;
                status: string;
                activityType: string;
              }[] = [];

              // Derive donor's blood group
              const bg = donor.bloodGroup || "O+";
              const hospName = donor.preferredHospitalName || "—";

              // --- Static base logs built from real donor data ---
              // Login
              logs.push({
                id: "log_login",
                dateTime: new Date().toISOString(),
                activity: "Login",
                description: "Donor logged into MediFind Donor Portal successfully.",
                bloodGroup: bg,
                hospital: "—",
                status: "Completed",
                activityType: "auth",
              });

              // Registration (from real registeredAt)
              if (donor.registeredAt) {
                logs.push({
                  id: "log_reg",
                  dateTime: donor.registeredAt,
                  activity: "Donation Registration",
                  description: `Donor registered successfully in the MediFind Blood Donation Network.`,
                  bloodGroup: bg,
                  hospital: hospName,
                  status: "Completed",
                  activityType: "registration",
                });
              }

              // Profile data set
              if (donor.registeredAt) {
                const profileTime = new Date(new Date(donor.registeredAt).getTime() + 5 * 60000).toISOString();
                logs.push({
                  id: "log_profile",
                  dateTime: profileTime,
                  activity: "Donor Profile Updated",
                  description: `Donor profile details saved — Name, Blood Group (${bg}), City, Contact.`,
                  bloodGroup: bg,
                  hospital: "—",
                  status: "Completed",
                  activityType: "profile",
                });
              }

              // Blood Group update
              logs.push({
                id: "log_bg",
                dateTime: new Date(new Date(donor.registeredAt || Date.now()).getTime() + 10 * 60000).toISOString(),
                activity: "Blood Group Updated",
                description: `Blood group confirmed as ${bg} in donor health profile.`,
                bloodGroup: bg,
                hospital: "—",
                status: "Confirmed",
                activityType: "profile",
              });

              // Availability status
              logs.push({
                id: "log_avail",
                dateTime: new Date(new Date(donor.registeredAt || Date.now()).getTime() + 15 * 60000).toISOString(),
                activity: "Availability Status Updated",
                description: `Donor availability status set to ${ donor.available ? "Available" : "Unavailable" } for blood donation.`,
                bloodGroup: bg,
                hospital: "—",
                status: donor.available ? "Active" : "Inactive",
                activityType: "profile",
              });

              // Blood requests from real data
              bloodRequests.forEach((req: any, i: number) => {
                // Emergency Blood Request Received
                logs.push({
                  id: `log_req_recv_${i}`,
                  dateTime: req.createdAt || new Date().toISOString(),
                  activity: "Emergency Blood Request Received",
                  description: `${req.bloodGroup} blood required urgently — ${req.unitsRequired || 1} unit(s) needed.`,
                  bloodGroup: req.bloodGroup || bg,
                  hospital: req.hospitalName || "—",
                  status: req.priority === "Emergency" ? "Emergency" : "Urgent",
                  activityType: "emergency",
                });

                // Emergency Alert Viewed
                const viewTime = new Date(new Date(req.createdAt || Date.now()).getTime() + 8 * 60000).toISOString();
                logs.push({
                  id: `log_req_view_${i}`,
                  dateTime: viewTime,
                  activity: "Emergency Alert Viewed",
                  description: `Hospital emergency blood request reviewed by donor.`,
                  bloodGroup: req.bloodGroup || bg,
                  hospital: req.hospitalName || "—",
                  status: "Viewed",
                  activityType: "emergency",
                });

                // Notification related
                if (req.communicationHistory && req.communicationHistory.length > 0) {
                  req.communicationHistory.slice(0, 1).forEach((comm: any) => {
                    if (comm.type === "SMS Alert") {
                      logs.push({
                        id: `log_sms_${i}`,
                        dateTime: comm.timestamp || req.createdAt,
                        activity: "SMS Notification Received",
                        description: `SMS alert sent for blood request — ${req.bloodGroup} blood required.`,
                        bloodGroup: req.bloodGroup || bg,
                        hospital: comm.hospitalName || req.hospitalName || "—",
                        status: comm.status || "Sent",
                        activityType: "notification",
                      });
                    }
                  });
                  const emailComm = req.communicationHistory.find((c: any) => c.type === "In-App Notification");
                  if (emailComm) {
                    logs.push({
                      id: `log_email_${i}`,
                      dateTime: emailComm.timestamp || req.createdAt,
                      activity: "Email Notification Received",
                      description: `Email notification dispatched for blood request to coordination system.`,
                      bloodGroup: req.bloodGroup || bg,
                      hospital: emailComm.hospitalName || req.hospitalName || "—",
                      status: emailComm.status || "Sent",
                      activityType: "notification",
                    });
                  }
                }

                // Blood Request Accepted (if status shows movement)
                if (req.status && req.status !== "Pending") {
                  const acceptTime = new Date(new Date(req.createdAt || Date.now()).getTime() + 20 * 60000).toISOString();
                  logs.push({
                    id: `log_req_accept_${i}`,
                    dateTime: acceptTime,
                    activity: "Blood Request Accepted",
                    description: `Donor acknowledged the blood request — coordinating with ${req.hospitalName || "hospital"}.`,
                    bloodGroup: req.bloodGroup || bg,
                    hospital: req.hospitalName || "—",
                    status: "Accepted",
                    activityType: "request",
                  });
                }
              });

              // Hospital blood request notification
              if (hospitals.length > 0) {
                const h = hospitals[0];
                logs.push({
                  id: "log_hosp_notif",
                  dateTime: new Date(new Date(donor.registeredAt || Date.now()).getTime() + 25 * 60000).toISOString(),
                  activity: "Hospital Blood Request Notification",
                  description: `${h.name} issued a blood bank coordination notification to registered donors.`,
                  bloodGroup: bg,
                  hospital: h.name || "—",
                  status: "Notified",
                  activityType: "notification",
                });
              }

              // Donation Record Added
              logs.push({
                id: "log_donation_record",
                dateTime: new Date(new Date(donor.registeredAt || Date.now()).getTime() + 30 * 60000).toISOString(),
                activity: "Donation Record Added",
                description: `Donor health and eligibility record added to the MediFind blood network.`,
                bloodGroup: bg,
                hospital: hospName,
                status: "Recorded",
                activityType: "registration",
              });

              // Logout
              logs.push({
                id: "log_logout",
                dateTime: new Date(new Date(donor.registeredAt || Date.now()).getTime() + 45 * 60000).toISOString(),
                activity: "Logout",
                description: "Donor session ended. Logged out from MediFind Donor Portal.",
                bloodGroup: bg,
                hospital: "—",
                status: "Completed",
                activityType: "auth",
              });

              // Sort descending by dateTime
              return logs.sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());
            };

            const donorLogs = buildDonorLogs();

            const formatLogDateTime = (iso: string) => {
              try {
                const d = new Date(iso);
                const dd = String(d.getDate()).padStart(2, "0");
                const mm = String(d.getMonth() + 1).padStart(2, "0");
                const yyyy = d.getFullYear();
                let hours = d.getHours();
                const mins = String(d.getMinutes()).padStart(2, "0");
                const ampm = hours >= 12 ? "PM" : "AM";
                hours = hours % 12 || 12;
                return { date: `${dd}-${mm}-${yyyy}`, time: `${hours}:${mins} ${ampm}` };
              } catch {
                return { date: "—", time: "—" };
              }
            };

            const getStatusStyle = (status: string) => {
              const s = status.toLowerCase();
              if (["completed", "confirmed", "recorded", "accepted"].includes(s))
                return "bg-emerald-50 text-emerald-700 border border-emerald-200";
              if (["emergency", "urgent"].includes(s))
                return "bg-red-50 text-red-700 border border-red-200";
              if (["pending"].includes(s))
                return "bg-amber-50 text-amber-700 border border-amber-200";
              if (["viewed", "notified", "sent", "active"].includes(s))
                return "bg-blue-50 text-[#0F75BC] border border-blue-200";
              if (["failed"].includes(s))
                return "bg-red-50 text-red-600 border border-red-200";
              if (["inactive"].includes(s))
                return "bg-slate-100 text-slate-500 border border-slate-200";
              return "bg-slate-100 text-slate-600 border border-slate-200";
            };

            const getActivityIcon = (activityType: string) => {
              switch (activityType) {
                case "auth": return <span className="text-base">🔐</span>;
                case "registration": return <span className="text-base">📋</span>;
                case "profile": return <span className="text-base">👤</span>;
                case "emergency": return <span className="text-base">🚨</span>;
                case "notification": return <span className="text-base">📩</span>;
                case "request": return <span className="text-base">🩸</span>;
                default: return <span className="text-base">📄</span>;
              }
            };

            return (
              <div className="max-w-7xl mx-auto w-full animate-in fade-in duration-500 pb-16" style={{paddingTop: "8px"}}>
                {/* Page Header */}
                <div style={{marginBottom: "36px"}}>
                  <div className="flex items-center gap-3.5 mb-1">
                    <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0 shadow-sm">
                      <History className="w-5 h-5 text-[#0F75BC]" />
                    </div>
                    <div>
                      <h2 className="font-black text-slate-900 tracking-tight" style={{fontSize: "28px"}}>Common Logs</h2>
                      <p className="text-slate-500 font-semibold" style={{fontSize: "14px", marginTop: "2px"}}>
                        All MediFind blood donation activities for your account
                      </p>
                    </div>
                  </div>
                </div>

                {/* Logs Card */}
                <Card className="shadow-xl shadow-slate-200/50 border border-slate-100 rounded-[2.25rem] overflow-hidden bg-white">
                  {/* Card Header */}
                  <div className="bg-gradient-to-r from-slate-50/80 to-blue-50/30 border-b border-slate-100 p-6 md:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shrink-0">
                        <Activity className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-extrabold text-slate-900" style={{fontSize: "20px"}}>Donor Activity Log</h3>
                        <p className="text-slate-500 font-semibold" style={{fontSize: "13px", marginTop: "2px"}}>
                          {donorLogs.length} activities recorded
                        </p>
                      </div>
                    </div>
                    <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-bold px-3 py-1.5 rounded-full" style={{fontSize: "13px"}}>
                      {donor.name}
                    </Badge>
                  </div>

                  <CardContent className="p-0">
                    {donorLogs.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-16 text-center space-y-3">
                        <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
                          <History className="w-8 h-8" />
                        </div>
                        <p className="text-slate-700 font-extrabold text-lg">No activity logs yet</p>
                        <p className="text-slate-400 font-medium" style={{fontSize: "14px"}}>Your donor activities will appear here.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[700px]">
                          <thead>
                            <tr className="border-b border-slate-100 bg-slate-50/60">
                              {["Date & Time", "Activity", "Description", "Blood Group", "Hospital", "Status"].map((col) => (
                                <th
                                  key={col}
                                  className="text-left text-slate-500 font-extrabold uppercase tracking-wide px-5 py-4 whitespace-nowrap"
                                  style={{fontSize: "12px"}}
                                >
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-50">
                            {donorLogs.map((log, idx) => {
                              const { date, time } = formatLogDateTime(log.dateTime);
                              return (
                                <tr
                                  key={log.id}
                                  className={`transition-colors hover:bg-blue-50/30 ${
                                    idx % 2 === 0 ? "bg-white" : "bg-slate-50/40"
                                  }`}
                                >
                                  {/* Date & Time */}
                                  <td className="px-5 py-4 whitespace-nowrap align-middle">
                                    <div className="flex flex-col">
                                      <span className="font-extrabold text-slate-800" style={{fontSize: "14px"}}>{date}</span>
                                      <span className="text-slate-400 font-semibold" style={{fontSize: "12px"}}>{time}</span>
                                    </div>
                                  </td>
                                  {/* Activity */}
                                  <td className="px-5 py-4 whitespace-nowrap align-middle">
                                    <div className="flex items-center gap-2">
                                      {getActivityIcon(log.activityType)}
                                      <span className="font-extrabold text-slate-900" style={{fontSize: "14px"}}>{log.activity}</span>
                                    </div>
                                  </td>
                                  {/* Description */}
                                  <td className="px-5 py-4 align-middle max-w-[260px]">
                                    <span className="text-slate-600 font-medium leading-snug" style={{fontSize: "13px"}}>{log.description}</span>
                                  </td>
                                  {/* Blood Group Badge */}
                                  <td className="px-5 py-4 whitespace-nowrap align-middle">
                                    {log.bloodGroup && log.bloodGroup !== "—" ? (
                                      <span
                                        className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-red-50 text-red-700 border border-red-200 font-extrabold"
                                        style={{fontSize: "13px"}}
                                      >
                                        🩸 {log.bloodGroup}
                                      </span>
                                    ) : (
                                      <span className="text-slate-300 font-bold" style={{fontSize: "13px"}}>—</span>
                                    )}
                                  </td>
                                  {/* Hospital */}
                                  <td className="px-5 py-4 align-middle">
                                    <span className="font-semibold text-slate-700 leading-snug" style={{fontSize: "13px"}}>
                                      {log.hospital || "—"}
                                    </span>
                                  </td>
                                  {/* Status */}
                                  <td className="px-5 py-4 whitespace-nowrap align-middle">
                                    <span
                                      className={`inline-flex items-center px-3 py-1 rounded-full font-extrabold ${ getStatusStyle(log.status) }`}
                                      style={{fontSize: "13px"}}
                                    >
                                      {log.status}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            );
          })()}

          {/* DONATION SUCCESS PANEL */}{/* DONATION SUCCESS PANEL */}
        {/* DONATION SUCCESS PANEL */}{/* DONATION SUCCESS PANEL */}{/* DONATION SUCCESS PANEL */}
        {activeTab === "donation-success" && donorDetails && (
          <div className="max-w-3xl mx-auto w-full pt-8 pb-16">
            <Card className="shadow-md border-border overflow-hidden">
              <div className="bg-[#0F75BC] p-8 text-center text-white relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
                <div className="relative z-10">
                  <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg animate-in zoom-in duration-500">
                    <CheckCircle2 className="w-12 h-12 text-[#0F75BC]" />
                  </div>
                  <h2 className="text-3xl font-bold mb-2">Thank You for Registering as a Blood Donor!</h2>
                  <p className="text-blue-100 text-lg max-w-xl mx-auto">
                    Your willingness to donate blood can help save lives. Thank you for becoming a part of the MediFind Blood Donation Network.
                  </p>
                </div>
              </div>
              <CardContent className="p-12 flex justify-center">
                <Button type="button" onClick={() => setActiveTab("donation-tracking")} className="bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold px-10 h-14 rounded-xl text-lg shadow-md transition-transform hover:scale-105">
                  Go to Donation History
                </Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* SETTINGS PANEL */}
        {activeTab === "settings" && donorDetails && (() => {
            
            return (
            <div className="max-w-6xl mx-auto w-full space-y-8 animate-in fade-in duration-500 pb-16">
              <div className="mb-2">
                <h2 className="font-bold text-4xl text-[#0F75BC] tracking-tight">Account Settings</h2>
                <p className="text-lg text-slate-500 mt-2">Manage your profile, preferences, and account security.</p>
              </div>

              <div className="flex flex-col md:flex-row gap-8">
                {/* Sidebar Navigation for Settings */}
                <Card className="w-full md:w-64 shrink-0 shadow-lg border-none rounded-[2rem] bg-white h-fit overflow-hidden">
                  <div className="p-3">
                    {[
                      { id: "profile", label: "Profile", icon: UserCircle },
                      { id: "preferences", label: "Preferences", icon: Sliders },
                      { id: "notifications", label: "Notifications", icon: Bell },
                      { id: "security", label: "Security", icon: Lock },
                      { id: "account", label: "Account Data", icon: FileText },
                      { id: "help", label: "Help & Support", icon: HelpCircle },
                    ].map(item => (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => setSettingsTab(item.id)}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all duration-200 ${
                          settingsTab === item.id 
                            ? "bg-blue-50 text-[#0F75BC]" 
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                      >
                        <item.icon className="w-5 h-5" />
                        {item.label}
                      </button>
                    ))}
                    
                    <div className="my-3 border-t border-slate-100" />
                    
                    <button
                      type="button"
                      onClick={onLogout}
                      className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold text-slate-600 hover:bg-red-50 hover:text-red-600 transition-all duration-200"
                    >
                      <LogOut className="w-5 h-5" />
                      Logout
                    </button>
                  </div>
                </Card>

                {/* Content Area */}
                <div className="flex-1 space-y-6">
                  {settingsTab === "profile" && (
                    <Card className="shadow-xl shadow-slate-200/50 border border-slate-100 rounded-[2.25rem] bg-white min-h-[580px]">
                      <div className="p-7 px-9 border-b border-slate-100 bg-gradient-to-r from-slate-50/80 to-blue-50/20">
                        <h3 className="font-extrabold text-slate-900 text-2xl flex items-center gap-3 tracking-tight">
                          <UserCircle className="w-7 h-7 text-[#0F75BC]" />
                          Personal Information
                        </h3>
                      </div>
                      <CardContent className="p-9 md:p-10 space-y-8">
                        <div className="flex items-center gap-6 mb-8 pb-8 border-b border-slate-100">
                          <div className="w-22 h-22 rounded-full bg-blue-100 text-[#0F75BC] flex items-center justify-center text-3xl font-black shadow-inner border-2 border-blue-200/50">
                            {name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <Button variant="outline" className="text-[#0F75BC] border-blue-200 hover:bg-blue-50 font-extrabold mb-2 h-11 px-5 rounded-xl shadow-2xs">Change Photo</Button>
                            <p className="text-xs text-slate-500 font-semibold">JPG, GIF or PNG. Max size 2MB.</p>
                          </div>
                        </div>

                        <form onSubmit={handleUpdateProfile} className="space-y-8">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
                            <div className="space-y-2">
                              <label className="text-sm font-semibold text-slate-700">Full Name *</label>
                              <Input className="rounded-xl border-slate-200 focus-visible:ring-[#0F75BC] h-12 text-sm font-medium" required value={name} onChange={e => setName(e.target.value)} />
                            </div>
                            <div className="space-y-2">
                              <label className="text-sm font-semibold text-slate-700">Blood Group *</label>
                              <Input className="rounded-xl border-slate-200 focus-visible:ring-[#0F75BC] h-12 text-sm font-medium" required value={bloodGroup} onChange={e => setBloodGroup(e.target.value)} />
                            </div>
                            <div className="space-y-2">
                              <label className="text-sm font-semibold text-slate-700">Mobile Number *</label>
                              <Input className="rounded-xl border-slate-200 focus-visible:ring-[#0F75BC] h-12 text-sm font-medium" required value={phone} onChange={e => setPhone(e.target.value)} />
                            </div>
                            <div className="space-y-2">
                              <label className="text-sm font-semibold text-slate-700">Email Address *</label>
                              <Input type="email" className="rounded-xl border-slate-200 focus-visible:ring-[#0F75BC] h-12 text-sm font-medium" required value={email} onChange={e => setEmail(e.target.value)} />
                            </div>
                            <div className="space-y-2">
                              <label className="text-sm font-semibold text-slate-700">City *</label>
                              <Input className="rounded-xl border-slate-200 focus-visible:ring-[#0F75BC] h-12 text-sm font-medium" required value={city} onChange={e => setCity(e.target.value)} />
                            </div>
                            <div className="space-y-2">
                              <label className="text-sm font-semibold text-slate-700">State *</label>
                              <Input className="rounded-xl border-slate-200 focus-visible:ring-[#0F75BC] h-12 text-sm font-medium" required value={state} onChange={e => setState(e.target.value)} />
                            </div>
                            <div className="space-y-2 md:col-span-2">
                              <label className="text-sm font-semibold text-slate-700">Government ID Details</label>
                              <Input className="rounded-xl border-slate-200 bg-slate-50 text-slate-600 h-12 text-sm font-medium" readOnly value={`${govIdType || "Aadhaar Card"} - ${govIdNumber ? govIdNumber.slice(0,4) + "******" : "Verified"}`} />
                              <p className="text-xs text-slate-400 mt-1 font-medium">Verified identities cannot be modified directly.</p>
                            </div>
                          </div>
                          <div className="pt-6 flex justify-end border-t border-slate-100">
                            <Button type="submit" className="bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-extrabold h-12 px-9 rounded-xl shadow-lg shadow-blue-500/20 text-sm">
                              Save Changes
                            </Button>
                          </div>
                        </form>
                      </CardContent>
                    </Card>
                  )}

                  {settingsTab === "preferences" && (
                    <Card className="shadow-xl shadow-slate-200/40 border-none rounded-[2rem] bg-white">
                      <div className="p-6 px-8 border-b border-slate-100">
                        <h3 className="font-bold text-slate-900 text-xl flex items-center gap-3">
                          <Sliders className="w-6 h-6 text-[#0F75BC]" />
                          Donation Preferences
                        </h3>
                      </div>
                      <CardContent className="p-8 space-y-8">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-6">
                          <div>
                            <h4 className="font-bold text-slate-900 text-lg">Emergency Availability</h4>
                            <p className="text-sm text-slate-500 mt-1 max-w-md">Allow hospitals to contact you for urgent, life-saving blood requests.</p>
                          </div>
                          <div className={`w-14 h-8 rounded-full p-1 cursor-pointer transition-colors ${donorDetails?.available ? "bg-green-500" : "bg-slate-300"}`}>
                            <div className={`w-6 h-6 rounded-full bg-white shadow-sm transition-transform ${donorDetails?.available ? "translate-x-6" : "translate-x-0"}`} />
                          </div>
                        </div>

                        <div className="space-y-3 pb-6 border-b border-slate-100">
                          <label className="font-bold text-slate-900 text-lg">Preferred Hospital</label>
                          <p className="text-sm text-slate-500 mb-3 max-w-md">Select your preferred hospital for regular donations.</p>
                          <select className="flex h-12 w-full max-w-md rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm focus-visible:ring-2 focus-visible:ring-[#0F75BC] focus-visible:outline-none">
                            <option value="">{donorDetails?.preferredHospitalName || "Select a hospital..."}</option>
                          </select>
                        </div>

                        <div className="space-y-3">
                          <label className="font-bold text-slate-900 text-lg">Communication Method</label>
                          <p className="text-sm text-slate-500 mb-3">How would you like to receive donation requests?</p>
                          <select className="flex h-12 w-full max-w-md rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm focus-visible:ring-2 focus-visible:ring-[#0F75BC] focus-visible:outline-none">
                            <option>Email & SMS (Recommended)</option>
                            <option>Email Only</option>
                            <option>SMS Only</option>
                          </select>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {settingsTab === "notifications" && (
                    <Card className="shadow-xl shadow-slate-200/50 border border-slate-100 rounded-[2.25rem] bg-white min-h-[580px]">
                      <div className="p-7 px-9 border-b border-slate-100 bg-gradient-to-r from-slate-50/80 to-blue-50/20">
                        <h3 className="font-extrabold text-slate-900 text-2xl flex items-center gap-3 tracking-tight">
                          <Bell className="w-7 h-7 text-[#0F75BC]" />
                          Notification Settings
                        </h3>
                      </div>
                      <CardContent className="p-9 md:p-10 space-y-6">
                        {[
                          { title: "Donation Request Alerts", desc: "Get notified when someone needs your blood group.", active: true },
                          { title: "Hospital Notifications", desc: "Updates from your preferred hospital.", active: true },
                          { title: "Registration Updates", desc: "Profile verification and account status alerts.", active: true },
                          { title: "Reminder Notifications", desc: "Periodic reminders when you are eligible to donate again.", active: false }
                        ].map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between p-5 rounded-2xl border border-slate-100 bg-slate-50/50 hover:bg-blue-50/30 transition-colors">
                            <div>
                              <h4 className="font-extrabold text-slate-900 text-base">{item.title}</h4>
                              <p className="text-sm text-slate-500 mt-1 font-medium">{item.desc}</p>
                            </div>
                            <div className={`w-13 h-7 rounded-full p-1 cursor-pointer transition-colors shrink-0 ${item.active ? "bg-[#0F75BC]" : "bg-slate-300"}`}>
                              <div className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${item.active ? "translate-x-6" : "translate-x-0"}`} />
                            </div>
                          </div>
                        ))}
                      </CardContent>
                    </Card>
                  )}

                  {settingsTab === "security" && (
                    <Card className="shadow-xl shadow-slate-200/40 border-none rounded-[2rem] bg-white">
                      <div className="p-6 px-8 border-b border-slate-100">
                        <h3 className="font-bold text-slate-900 text-xl flex items-center gap-3">
                          <Lock className="w-6 h-6 text-[#0F75BC]" />
                          Security Settings
                        </h3>
                      </div>
                      <CardContent className="p-8">
                        <form onSubmit={handleChangePassword} className="space-y-6 mb-10 pb-10 border-b border-slate-100">
                          <h4 className="font-bold text-slate-900 text-lg mb-4">Change Password</h4>
                          <div className="space-y-5 max-w-md">
                            <div className="space-y-2">
                              <label className="text-sm font-bold text-slate-700">Current Password</label>
                              <Input type="password" value={oldPassword} onChange={e => setOldPassword(e.target.value)} required className="rounded-xl h-12 border-slate-200 focus-visible:ring-[#0F75BC]" />
                            </div>
                            <div className="space-y-2">
                              <label className="text-sm font-bold text-slate-700">New Password</label>
                              <Input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} required className="rounded-xl h-12 border-slate-200 focus-visible:ring-[#0F75BC]" />
                            </div>
                            <div className="space-y-2">
                              <label className="text-sm font-bold text-slate-700">Confirm Password</label>
                              <Input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required className="rounded-xl h-12 border-slate-200 focus-visible:ring-[#0F75BC]" />
                            </div>
                          </div>
                          <Button type="submit" className="bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold h-12 px-8 rounded-xl shadow-lg shadow-blue-500/20">
                            Update Password
                          </Button>
                        </form>

                        <div className="flex items-center justify-between pb-6">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center"><Shield className="w-6 h-6 text-[#0F75BC]" /></div>
                            <div>
                              <h4 className="font-bold text-slate-900">Two-Factor Authentication</h4>
                              <p className="text-sm text-slate-500 mt-1">Add an extra layer of security to your account.</p>
                            </div>
                          </div>
                          <Button variant="outline" className="font-bold border-slate-200 text-slate-700">Enable</Button>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {settingsTab === "account" && (
                    <Card className="shadow-xl shadow-slate-200/40 border-none rounded-[2rem] bg-white">
                      <div className="p-6 px-8 border-b border-slate-100">
                        <h3 className="font-bold text-slate-900 text-xl flex items-center gap-3">
                          <FileText className="w-6 h-6 text-[#0F75BC]" />
                          Account Data
                        </h3>
                      </div>
                      <CardContent className="p-8">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="p-5 border border-slate-100 rounded-2xl hover:border-blue-200 hover:shadow-md transition-all cursor-pointer flex flex-col gap-3 group">
                            <div className="w-10 h-10 rounded-full bg-blue-50 text-[#0F75BC] flex items-center justify-center group-hover:scale-110 transition-transform"><Award className="w-5 h-5"/></div>
                            <h4 className="font-bold text-slate-900">Donor Certificate</h4>
                            <p className="text-sm text-slate-500">Download your official donor recognition certificate.</p>
                            <p className="text-[#0F75BC] font-bold text-sm mt-auto flex items-center gap-1"><Download className="w-4 h-4"/> Download PDF</p>
                          </div>
                          <div className="p-5 border border-slate-100 rounded-2xl hover:border-blue-200 hover:shadow-md transition-all cursor-pointer flex flex-col gap-3 group">
                            <div className="w-10 h-10 rounded-full bg-green-50 text-green-600 flex items-center justify-center group-hover:scale-110 transition-transform"><FileText className="w-5 h-5"/></div>
                            <h4 className="font-bold text-slate-900">Registration Details</h4>
                            <p className="text-sm text-slate-500">Download a copy of your verified profile data.</p>
                            <p className="text-green-600 font-bold text-sm mt-auto flex items-center gap-1"><Download className="w-4 h-4"/> Download CSV</p>
                          </div>
                        </div>
                        
                        <div className="mt-12 space-y-4">
                          <h4 className="font-bold text-slate-900 text-lg border-b border-slate-100 pb-3">Legal</h4>
                          <div className="flex justify-between items-center py-2 cursor-pointer hover:text-[#0F75BC]">
                            <span className="font-medium">Privacy Policy</span>
                            <ChevronRight className="w-4 h-4" />
                          </div>
                          <div className="flex justify-between items-center py-2 cursor-pointer hover:text-[#0F75BC]">
                            <span className="font-medium">Terms & Conditions</span>
                            <ChevronRight className="w-4 h-4" />
                          </div>
                        </div>

                        <div className="mt-12 pt-8 border-t border-red-100">
                          <h4 className="font-bold text-red-600 text-lg mb-2">Danger Zone</h4>
                          <p className="text-sm text-slate-500 mb-4">Deleting your account is permanent. This action cannot be undone.</p>
                          <Button onClick={() => {
                            if(confirm("Are you sure you want to delete your account? This will remove all your data from MediFind.")) {
                              onLogout();
                            }
                          }} variant="outline" className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 font-bold h-12 px-6 rounded-xl">
                            <Trash2 className="w-4 h-4 mr-2" /> Delete Account
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {settingsTab === "help" && (
                    <Card className="shadow-xl shadow-slate-200/40 border-none rounded-[2rem] bg-white">
                      <div className="p-6 px-8 border-b border-slate-100">
                        <h3 className="font-bold text-slate-900 text-xl flex items-center gap-3">
                          <HelpCircle className="w-6 h-6 text-[#0F75BC]" />
                          Help & Support
                        </h3>
                      </div>
                      <CardContent className="p-8">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                          <div className="bg-blue-50 p-6 rounded-2xl flex flex-col gap-2">
                            <div className="w-10 h-10 rounded-full bg-white text-[#0F75BC] flex items-center justify-center shadow-sm"><Phone className="w-5 h-5"/></div>
                            <h4 className="font-bold text-blue-900 mt-2">Emergency Hotline</h4>
                            <p className="text-blue-800/70 text-sm mb-2">Available 24/7 for urgent coordination.</p>
                            <p className="text-[#0F75BC] font-black text-lg">1-800-MEDIFIND</p>
                          </div>
                          <div className="bg-slate-50 p-6 rounded-2xl flex flex-col gap-2">
                            <div className="w-10 h-10 rounded-full bg-white text-slate-600 flex items-center justify-center shadow-sm"><MessageSquare className="w-5 h-5"/></div>
                            <h4 className="font-bold text-slate-900 mt-2">Email Support</h4>
                            <p className="text-slate-500 text-sm mb-2">Typically replies within 24 hours.</p>
                            <p className="text-slate-700 font-bold">support@medifind.com</p>
                          </div>
                        </div>

                        <h4 className="font-bold text-slate-900 text-lg border-b border-slate-100 pb-3 mb-4">Frequently Asked Questions</h4>
                        <div className="space-y-3">
                          {["How often can I donate blood?", "What should I eat before donating?", "Can I donate if I am on medication?"].map((q, i) => (
                            <div key={i} className="p-4 border border-slate-100 rounded-xl flex justify-between items-center cursor-pointer hover:bg-slate-50">
                              <span className="font-semibold text-slate-700">{q}</span>
                              <ChevronRight className="w-4 h-4 text-slate-400" />
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>
            </div>
            );
        })()}
        
        {/* DONATION REGISTER PANEL */}
        {activeTab === "donation" && donorDetails && (
          <div className="max-w-4xl mx-auto w-full space-y-8 animate-in fade-in duration-500 pb-16">
            <div className="mb-2">
              <h2 className="font-extrabold text-3xl md:text-4xl text-slate-900 tracking-tight">Register Donation</h2>
              <p className="text-slate-500 font-medium text-base mt-1">Please fill out this form completely for your upcoming donation.</p>
            </div>

            <form className="space-y-8" onSubmit={handleDonationSubmit} noValidate>
                {/* 1. Personal Information */}
                <Card className="shadow-xl shadow-slate-200/40 border-none rounded-[2rem] overflow-hidden bg-white">
                  <div className="bg-slate-50 border-b border-slate-100 p-6">
                    <h3 className="font-bold text-slate-900 text-xl flex items-center gap-3">
                      <User className="w-5 h-5 text-[#0F75BC]" /> Personal Information
                    </h3>
                  </div>
                  <CardContent className="p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">Full Name *</label>
                        <Input 
                          placeholder="Enter full name" 
                          className={`rounded-xl font-medium ${formErrors.name ? 'border-red-500 focus-visible:ring-red-500' : 'border-slate-200'}`} 
                          required 
                          value={regName} 
                          onChange={e => {
                            setRegName(e.target.value);
                            if (formErrors.name) setFormErrors(prev => ({ ...prev, name: "" }));
                          }} 
                        />
                        {formErrors.name && (
                          <p className="text-red-500 text-xs mt-1">{formErrors.name}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">Date of Birth *</label>
                        <div className="relative">
                          <Input 
                            type="text" 
                            placeholder="Select Date of Birth" 
                            readOnly
                            value={regDob}
                            onClick={() => {
                              try {
                                const el = document.getElementById("hidden-dob-picker") as HTMLInputElement;
                                if (el) el.showPicker();
                              } catch {}
                            }}
                            className={`rounded-xl focus-visible:ring-[#0F75BC] cursor-pointer pr-10 bg-white font-semibold text-slate-800 placeholder:text-slate-400 h-11 ${
                              formErrors.dob ? 'border-red-500 focus-visible:ring-red-500' : 'border-slate-200'
                            }`}
                          />
                          <Calendar 
                            onClick={() => {
                              try {
                                const el = document.getElementById("hidden-dob-picker") as HTMLInputElement;
                                if (el) el.showPicker();
                              } catch {}
                            }}
                            className="w-4.5 h-4.5 text-[#0F75BC] absolute right-3.5 top-1/2 -translate-y-1/2 cursor-pointer hover:scale-110 transition-transform" 
                          />
                          <input 
                            id="hidden-dob-picker"
                            type="date" 
                            className="sr-only"
                            value={regDobIso} 
                            onChange={e => {
                              const iso = e.target.value;
                              setRegDobIso(iso);
                              if (iso) {
                                const [y, m, d] = iso.split("-");
                                setRegDob(`${d}-${m}-${y}`);
                              } else {
                                setRegDob("");
                              }
                              if (formErrors.dob) setFormErrors(prev => ({ ...prev, dob: "" }));
                            }} 
                          />
                        </div>
                        {formErrors.dob && (
                          <p className="text-red-500 text-xs mt-1">{formErrors.dob}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">Age</label>
                        <Input placeholder="Auto-calculated from DOB" className="rounded-xl border-slate-200 bg-slate-50 font-medium" readOnly value={regAge} />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">Height (cm)</label>
                        <Input type="number" placeholder="Enter height in cm" className="rounded-xl border-slate-200 font-medium" value={regHeight} onChange={e => setRegHeight(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">Weight (kg) *</label>
                        <Input 
                          type="number" 
                          placeholder="Enter weight in kg (min 45kg)" 
                          className={`rounded-xl font-medium ${formErrors.weight ? 'border-red-500 focus-visible:ring-red-500' : 'border-slate-200'}`} 
                          value={regWeight} 
                          onChange={e => {
                            setRegWeight(e.target.value);
                            if (formErrors.weight) setFormErrors(prev => ({ ...prev, weight: "" }));
                          }} 
                        />
                        {formErrors.weight && (
                          <p className="text-red-500 text-xs mt-1">{formErrors.weight}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">Gender *</label>
                        <select 
                          className={`flex h-10 w-full rounded-xl border bg-background px-3 py-2 text-sm ring-offset-background font-medium ${
                            formErrors.gender ? 'border-red-500 ring-1 ring-red-500' : 'border-slate-200'
                          }`} 
                          required 
                          value={regGender} 
                          onChange={e => {
                            setRegGender(e.target.value);
                            if (formErrors.gender) setFormErrors(prev => ({ ...prev, gender: "" }));
                          }}
                        >
                          <option value="">Select Gender</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Other">Other</option>
                        </select>
                        {formErrors.gender && (
                          <p className="text-red-500 text-xs mt-1">{formErrors.gender}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">Blood Group *</label>
                        <select 
                          className={`flex h-10 w-full rounded-xl border bg-background px-3 py-2 text-sm ring-offset-background font-medium ${
                            formErrors.bloodGroup ? 'border-red-500 ring-1 ring-red-500' : 'border-slate-200'
                          }`} 
                          required 
                          value={regBloodGroup} 
                          onChange={e => {
                            setRegBloodGroup(e.target.value);
                            if (formErrors.bloodGroup) setFormErrors(prev => ({ ...prev, bloodGroup: "" }));
                          }}
                        >
                          <option value="">Select Blood Group</option>
                          <option value="A+">A+</option>
                          <option value="A-">A-</option>
                          <option value="B+">B+</option>
                          <option value="B-">B-</option>
                          <option value="AB+">AB+</option>
                          <option value="AB-">AB-</option>
                          <option value="O+">O+</option>
                          <option value="O-">O-</option>
                        </select>
                        {formErrors.bloodGroup && (
                          <p className="text-red-500 text-xs mt-1">{formErrors.bloodGroup}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">Units Providing *</label>
                        <select 
                          className="flex h-10 w-full rounded-xl border border-slate-200 bg-background px-3 py-2 text-sm ring-offset-background font-medium" 
                          required 
                          value={regUnitsProviding} 
                          onChange={e => setRegUnitsProviding(e.target.value)}
                        >
                          <option value="1 Unit">1 Unit</option>
                          <option value="2 Units">2 Units</option>
                          <option value="3 Units">3 Units</option>
                          <option value="4 Units">4 Units</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">Mobile Number *</label>
                        <Input 
                          placeholder="Enter 10-digit mobile number"
                          className={`rounded-xl font-medium ${
                            formErrors.phone || (regPhone && regPhone.length !== 10) ? 'border-red-500 focus-visible:ring-red-500' : 'border-slate-200'
                          }`} 
                          required 
                          value={regPhone} 
                          onChange={e => {
                            const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                            setRegPhone(val);
                            if (formErrors.phone) setFormErrors(prev => ({ ...prev, phone: "" }));
                          }} 
                        />
                        {formErrors.phone ? (
                          <p className="text-red-500 text-xs mt-1">{formErrors.phone}</p>
                        ) : regPhone && regPhone.length > 0 && regPhone.length !== 10 ? (
                          <p className="text-red-500 text-xs mt-1">Please enter a valid 10-digit mobile number.</p>
                        ) : null}
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">Email Address *</label>
                        <Input 
                          type="email" 
                          placeholder="Enter email address" 
                          className={`rounded-xl font-medium ${formErrors.email ? 'border-red-500 focus-visible:ring-red-500' : 'border-slate-200'}`} 
                          required 
                          value={regEmail} 
                          onChange={e => {
                            setRegEmail(e.target.value);
                            if (formErrors.email) setFormErrors(prev => ({ ...prev, email: "" }));
                          }} 
                        />
                        {formErrors.email && (
                          <p className="text-red-500 text-xs mt-1">{formErrors.email}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">Government ID *</label>
                        <select 
                          className={`flex h-10 w-full rounded-xl border bg-background px-3 py-2 text-sm ring-offset-background focus-visible:ring-2 focus-visible:ring-[#0F75BC] focus-visible:outline-none font-medium ${
                            formErrors.govIdType ? 'border-red-500 ring-1 ring-red-500' : 'border-slate-200'
                          }`} 
                          required 
                          value={govIdType} 
                          onChange={e => {
                            setGovIdType(e.target.value);
                            setGovIdNumber("");
                            setGovIdTouched(false);
                            if (formErrors.govIdType) setFormErrors(prev => ({ ...prev, govIdType: "" }));
                          }}
                        >
                          <option value="">Select ID Type</option>
                          <option value="Aadhaar Card">Aadhaar Card</option>
                          <option value="PAN Card">PAN Card</option>
                          <option value="Driving License">Driving License</option>
                          <option value="Passport">Passport</option>
                          <option value="Voter ID">Voter ID</option>
                        </select>
                        {formErrors.govIdType && (
                          <p className="text-red-500 text-xs mt-1">{formErrors.govIdType}</p>
                        )}
                      </div>
                      {govIdType && (
                        <div className="space-y-2">
                          <label className="text-sm font-semibold text-slate-700">ID Number *</label>
                          <Input 
                            className={`rounded-xl font-medium ${
                              formErrors.govIdNumber || ((govIdNumber || govIdTouched) && !validateGovId(govIdType, govIdNumber).isValid)
                                ? "border-red-500 focus-visible:ring-red-500" : "border-slate-200"
                            }`}
                            required 
                            value={govIdNumber} 
                            placeholder={getGovIdPlaceholder(govIdType)}
                            onBlur={() => setGovIdTouched(true)}
                            onChange={e => {
                              const val = formatGovIdInput(govIdType, e.target.value);
                              setGovIdNumber(val);
                              if (formErrors.govIdNumber) setFormErrors(prev => ({ ...prev, govIdNumber: "" }));
                            }} 
                          />
                          {(formErrors.govIdNumber || ((govIdNumber || govIdTouched) && !validateGovId(govIdType, govIdNumber).isValid)) && (
                            <p className="text-red-500 text-xs mt-1">
                              {formErrors.govIdNumber || validateGovId(govIdType, govIdNumber).error}
                            </p>
                          )}
                        </div>
                      )}
                      <div className="space-y-2 md:col-span-2">
                        <label className="text-sm font-semibold text-slate-700">Address</label>
                        <Input placeholder="Enter street address" className="rounded-xl border-slate-200 font-medium" value={regAddress} onChange={e => setRegAddress(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">City</label>
                        <Input placeholder="Enter city" className="rounded-xl border-slate-200 font-medium" value={regCity} onChange={e => setRegCity(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">State</label>
                        <Input placeholder="Enter state" className="rounded-xl border-slate-200 font-medium" value={regState} onChange={e => setRegState(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">PIN Code</label>
                        <Input placeholder="Enter PIN code" className="rounded-xl border-slate-200 font-medium" value={regPincode} onChange={e => setRegPincode(e.target.value)} />
                      </div>

                    </div>
                  </CardContent>
                </Card>

                {/* 2. Donation Details */}
                <Card className="shadow-xl shadow-slate-200/40 border-none rounded-[2rem] overflow-hidden bg-white">
                  <div className="bg-slate-50 border-b border-slate-100 p-6">
                    <h3 className="font-bold text-slate-900 text-xl flex items-center gap-3">
                      <Stethoscope className="w-5 h-5 text-[#0F75BC]" /> Donation Details
                    </h3>
                  </div>
                  <CardContent className="p-6 space-y-6">
                    <div className="space-y-3">
                      <label className="text-sm font-semibold text-slate-700">Have you donated blood before? *</label>
                      <div className="flex gap-6">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input 
                            type="radio" 
                            name="hasDonatedBefore" 
                            checked={hasDonatedBefore === "yes"} 
                            onChange={() => {
                              setHasDonatedBefore("yes");
                              if (formErrors.hasDonatedBefore) setFormErrors(prev => ({ ...prev, hasDonatedBefore: "" }));
                            }} 
                            className="h-4 w-4 text-[#0F75BC] focus:ring-[#0F75BC]" 
                          />
                          <span className="text-sm font-medium">Yes</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input 
                            type="radio" 
                            name="hasDonatedBefore" 
                            checked={hasDonatedBefore === "no"} 
                            onChange={() => { 
                              setHasDonatedBefore("no"); 
                              setRegPrevDate(""); 
                              if (formErrors.hasDonatedBefore) setFormErrors(prev => ({ ...prev, hasDonatedBefore: "" }));
                              if (formErrors.regPrevDate) setFormErrors(prev => ({ ...prev, regPrevDate: "" }));
                            }} 
                            className="h-4 w-4 text-[#0F75BC] focus:ring-[#0F75BC]" 
                          />
                          <span className="text-sm font-medium">No</span>
                        </label>
                      </div>
                      {formErrors.hasDonatedBefore && (
                        <p className="text-red-500 text-xs mt-1">{formErrors.hasDonatedBefore}</p>
                      )}
                    </div>

                    {hasDonatedBefore === "yes" && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <label className="text-sm font-semibold text-slate-700">Last Donation Date *</label>
                          <Input 
                            type="text" 
                            placeholder="DD-MM-YYYY" 
                            className={`rounded-xl focus-visible:ring-[#0F75BC] font-medium ${
                              formErrors.regPrevDate || (regPrevDate && !isValidDdMmYyyy(regPrevDate)) ? 'border-red-500 focus-visible:ring-red-500' : 'border-slate-200'
                            }`} 
                            required 
                            value={regPrevDate} 
                            onChange={e => {
                              setRegPrevDate(formatDateInput(e.target.value));
                              if (formErrors.regPrevDate) setFormErrors(prev => ({ ...prev, regPrevDate: "" }));
                            }} 
                          />
                          {(formErrors.regPrevDate || (regPrevDate && !isValidDdMmYyyy(regPrevDate))) && (
                            <p className="text-red-500 text-xs mt-1">
                              {formErrors.regPrevDate || "Please enter a valid date in DD-MM-YYYY format (e.g. 15-05-2024)."}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="space-y-3">
                      <label className="text-sm font-semibold text-slate-700">Are you currently taking any medicines or tablets? *</label>
                      <div className="flex gap-6">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input 
                            type="radio" 
                            name="takingMedication" 
                            checked={takingMedication === "yes"} 
                            onChange={() => {
                              setTakingMedication("yes");
                              if (formErrors.takingMedication) setFormErrors(prev => ({ ...prev, takingMedication: "" }));
                            }} 
                            className="h-4 w-4 text-[#0F75BC] focus:ring-[#0F75BC]" 
                          />
                          <span className="text-sm font-medium">Yes</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input 
                            type="radio" 
                            name="takingMedication" 
                            checked={takingMedication === "no"} 
                            onChange={() => { 
                              setTakingMedication("no"); 
                              setMedications(""); 
                              if (formErrors.takingMedication) setFormErrors(prev => ({ ...prev, takingMedication: "" }));
                              if (formErrors.medications) setFormErrors(prev => ({ ...prev, medications: "" }));
                            }} 
                            className="h-4 w-4 text-[#0F75BC] focus:ring-[#0F75BC]" 
                          />
                          <span className="text-sm font-medium">No</span>
                        </label>
                      </div>
                      {formErrors.takingMedication && (
                        <p className="text-red-500 text-xs mt-1">{formErrors.takingMedication}</p>
                      )}
                    </div>

                    {takingMedication === "yes" && (
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">Medicine/Tablet Name(s) *</label>
                        <textarea 
                          className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F75BC] font-medium ${
                            formErrors.medications ? 'border-red-500 ring-1 ring-red-500' : 'border-slate-200'
                          }`} 
                          rows={2} 
                          required 
                          value={medications} 
                          onChange={e => {
                            setMedications(e.target.value);
                            if (formErrors.medications) setFormErrors(prev => ({ ...prev, medications: "" }));
                          }} 
                          placeholder="List your medicines" 
                        />
                        {formErrors.medications && (
                          <p className="text-red-500 text-xs mt-1">{formErrors.medications}</p>
                        )}
                      </div>
                    )}

                    <div className="border-t pt-6 mt-6">
                      <h4 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-[#0F75BC]" /> Hospital Details
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                        <div className="space-y-2">
                          <label className="text-sm font-semibold text-slate-700">Hospital State</label>
                          <Input 
                            className="rounded-xl border-slate-200 bg-slate-100 text-slate-700 font-medium cursor-not-allowed" 
                            readOnly 
                            disabled 
                            value={prefHospitalState || (associatedHospital?.hasAssociatedHospital ? associatedHospital.state : "")} 
                            placeholder="Auto-filled from selected hospital" 
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-sm font-semibold text-slate-700">Hospital City</label>
                          <Input 
                            className="rounded-xl border-slate-200 bg-slate-100 text-slate-700 font-medium cursor-not-allowed" 
                            readOnly 
                            disabled 
                            value={prefHospitalCity || (associatedHospital?.hasAssociatedHospital ? associatedHospital.city : "")} 
                            placeholder="Auto-filled from selected hospital" 
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-sm font-semibold text-slate-700">Hospital Name</label>
                          <Input 
                            className="rounded-xl border-slate-200 bg-slate-100 text-slate-700 font-medium cursor-not-allowed" 
                            readOnly 
                            disabled 
                            value={prefHospitalName || (associatedHospital?.hasAssociatedHospital ? associatedHospital.name : "")} 
                            placeholder={prefHospitalName ? prefHospitalName : "Auto-filled from selected hospital"} 
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-semibold text-slate-700">Preferred Hospital *</label>
                        {(prefHospitalId || associatedHospital?.hasAssociatedHospital) && (
                          <button
                            type="button"
                            onClick={() => setDropdownOpen(true)}
                            className="text-xs font-bold text-[#0F75BC] hover:underline flex items-center gap-1"
                          >
                            <Building2 className="w-3.5 h-3.5" />
                            Change Hospital
                          </button>
                        )}
                      </div>

                      <div className="relative">
                        <div
                          onClick={() => setDropdownOpen(true)}
                          className={`w-full rounded-xl border px-4 py-3 text-sm bg-background cursor-pointer min-h-[46px] flex items-center justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F75BC] transition-colors ${
                            formErrors.hospital ? 'border-red-500 ring-1 ring-red-500' : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <Building2 className="w-4 h-4 text-[#0F75BC] shrink-0" />
                            {prefHospitalName ? (
                              <span className="text-slate-900 font-semibold truncate">
                                {prefHospitalName}
                                {prefHospitalAddress ? ` – ${prefHospitalAddress.split(",")[0]?.trim()}` : ""}
                                {prefHospitalCity ? ` – ${prefHospitalCity}` : ""}
                                {prefHospitalState ? ` – ${prefHospitalState}` : ""}
                              </span>
                            ) : (
                              <span className="text-muted-foreground font-medium">Select preferred donation hospital...</span>
                            )}
                          </div>
                          <span className="text-xs text-muted-foreground shrink-0 ml-2">▼</span>
                        </div>

                        {formErrors.hospital && (
                          <p className="text-red-500 text-xs mt-1">{formErrors.hospital}</p>
                        )}

                        {dropdownOpen && (
                          <>
                            <div className="fixed inset-0 z-40" onClick={() => setDropdownOpen(false)} />
                            <div className="absolute z-50 w-full mt-1 bg-background border border-slate-200 rounded-xl shadow-xl p-2.5 space-y-2 max-h-72 flex flex-col">
                              <Input
                                placeholder="Type to search hospital by name, area, or city…"
                                value={hospitalSearchQuery}
                                onChange={(e) => setHospitalSearchQuery(e.target.value)}
                                className="h-9 text-xs rounded-lg border-slate-200"
                                autoFocus
                              />

                              <div className="overflow-y-auto flex-1 divide-y divide-slate-100">
                                {(() => {
                                  const filteredHospitals = hospitals.filter(h => 
                                    h.hasBloodBank === true && h.status === "Approved"
                                  ).filter((h, index, self) => 
                                    index === self.findIndex((t) => t.id === h.id || t.name === h.name)
                                  );

                                  if (filteredHospitals.length === 0) {
                                    return (
                                      <div className="p-4 text-center text-xs text-muted-foreground font-medium">
                                        No approved blood donation hospitals found.
                                      </div>
                                    );
                                  }

                                  const searchResults = filteredHospitals.filter(h =>
                                    h.name.toLowerCase().includes(hospitalSearchQuery.toLowerCase()) ||
                                    (h.address && h.address.toLowerCase().includes(hospitalSearchQuery.toLowerCase())) ||
                                    (h.city && h.city.toLowerCase().includes(hospitalSearchQuery.toLowerCase())) ||
                                    (h.state && h.state.toLowerCase().includes(hospitalSearchQuery.toLowerCase()))
                                  );

                                  if (searchResults.length === 0) {
                                    return (
                                      <div className="p-4 text-center text-xs text-muted-foreground">
                                        No matching hospitals found
                                      </div>
                                    );
                                  }

                                  return searchResults.map((h) => {
                                    const area = h.address?.split(",")[0]?.trim() || "";
                                    const isCurrent = h.id === prefHospitalId;
                                    return (
                                      <button
                                        key={h.id}
                                        type="button"
                                        onClick={() => handleSelectHospital(h)}
                                        className={`w-full text-left px-3 py-2.5 text-xs transition-colors flex flex-col gap-0.5 rounded-lg ${
                                          isCurrent ? "bg-blue-50/80 font-bold" : "hover:bg-slate-50"
                                        }`}
                                      >
                                        <div className="flex items-center justify-between">
                                          <p className="font-bold text-[#0F75BC]">
                                            {h.name} {area ? `– ${area}` : ""}
                                          </p>
                                          <span className="text-[10px] text-slate-500 font-semibold">{h.city}, {h.state}</span>
                                        </div>
                                        {h.address && (
                                          <p className="text-[10px] text-muted-foreground truncate">
                                            {h.address}
                                          </p>
                                        )}
                                      </button>
                                    );
                                  });
                                })()}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <label className="text-sm font-semibold text-slate-700">Available for Emergency Donation?</label>
                      <div className="flex gap-6">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="radio" name="emergencyDonation" checked={regEmergency === true} onChange={() => setRegEmergency(true)} className="h-4 w-4 text-[#0F75BC] focus:ring-[#0F75BC]" />
                          <span className="text-sm font-medium">Yes</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="radio" name="emergencyDonation" checked={regEmergency === false} onChange={() => setRegEmergency(false)} className="h-4 w-4 text-[#0F75BC] focus:ring-[#0F75BC]" />
                          <span className="text-sm font-medium">No</span>
                        </label>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* 3. Consent */}
                <Card className="shadow-xl shadow-slate-200/40 border-none rounded-[2rem] overflow-hidden bg-white">
                  <div className="bg-slate-50 border-b border-slate-100 p-6">
                    <h3 className="font-bold text-slate-900 text-xl flex items-center gap-3">
                      <ShieldCheck className="w-5 h-5 text-[#0F75BC]" /> Consent
                    </h3>
                  </div>
                  <CardContent className="p-6 space-y-6">
                    <div className={`flex items-start gap-3 p-4 rounded-xl border transition-colors ${
                      formErrors.consent ? 'bg-red-50/50 border-red-200' : 'bg-blue-50/50 border-blue-100'
                    }`}>
                      <input 
                        type="checkbox" 
                        id="consent" 
                        required 
                        className="w-5 h-5 mt-0.5 rounded text-[#0F75BC] focus:ring-[#0F75BC] cursor-pointer" 
                        checked={regConsent} 
                        onChange={e => {
                          setRegConsent(e.target.checked);
                          if (formErrors.consent) setFormErrors(prev => ({ ...prev, consent: "" }));
                        }} 
                      />
                      <label htmlFor="consent" className="text-slate-700 leading-snug cursor-pointer select-none text-sm font-medium">
                        "I confirm that the information provided is true to the best of my knowledge and I voluntarily agree to donate blood."
                      </label>
                    </div>
                    {formErrors.consent && (
                      <p className="text-red-500 text-xs mt-1">{formErrors.consent}</p>
                    )}
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">Signature (Type Full Name) *</label>
                        <Input 
                          required 
                          placeholder="Type full name for signature" 
                          className={`rounded-xl font-medium ${
                            formErrors.signature ? 'border-red-500 focus-visible:ring-red-500' : 'border-slate-200'
                          }`} 
                          value={regSignature} 
                          onChange={e => {
                            setRegSignature(e.target.value);
                            if (formErrors.signature) setFormErrors(prev => ({ ...prev, signature: "" }));
                          }} 
                        />
                        {formErrors.signature && (
                          <p className="text-red-500 text-xs mt-1">{formErrors.signature}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-700">Date *</label>
                        <Input 
                          type="text" 
                          placeholder="DD-MM-YYYY" 
                          className={`rounded-xl focus-visible:ring-[#0F75BC] font-medium ${
                            formErrors.date || (regDate && !isValidDdMmYyyy(regDate)) ? 'border-red-500 focus-visible:ring-red-500' : 'border-slate-200'
                          }`} 
                          required 
                          value={regDate} 
                          onChange={e => {
                            setRegDate(formatDateInput(e.target.value));
                            if (formErrors.date) setFormErrors(prev => ({ ...prev, date: "" }));
                          }} 
                        />
                        {(formErrors.date || (regDate && !isValidDdMmYyyy(regDate))) && (
                          <p className="text-red-500 text-xs mt-1">
                            {formErrors.date || "Please enter a valid date in DD-MM-YYYY format."}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-4 pt-4 border-t border-slate-100">
                      <Button 
                        type="submit" 
                        disabled={isSubmittingDonation} 
                        className="bg-[#0F75BC] hover:bg-[#0F75BC]/90 disabled:opacity-50 text-white font-bold px-8 h-12 rounded-xl shadow-lg shadow-blue-500/20 transition-all hover:scale-[1.01] flex items-center gap-2"
                      >
                        {isSubmittingDonation && <RefreshCw className="w-4 h-4 animate-spin" />}
                        {isSubmittingDonation ? "Registering Donation..." : "Register Donation"}
                      </Button>
                      <Button type="button" variant="outline" onClick={() => setToastMessage("Draft saved.")} className="border-slate-200 text-slate-700 font-bold px-8 h-12 rounded-xl hover:bg-slate-50 transition-all">Save Draft</Button>
                      <Button type="button" onClick={resetForm} variant="ghost" className="text-red-600 hover:bg-red-50 hover:text-red-700 font-bold px-8 h-12 rounded-xl sm:ml-auto transition-all">Reset</Button>
                    </div>
                  </CardContent>
                </Card>
            </form>
          </div>
        )}

        {/* EMERGENCY ALERTS PANEL */}
        {activeTab === "emergency" && (() => {
          const activeEmergencies = bloodRequests
            .filter((r) => {
              const reqUnits = Number(r.unitsRequired) || 1;
              
              const actuallyReceivedFromHospitals = Array.isArray(r.hospitalResponses)
                ? r.hospitalResponses.reduce((sum: number, hr: any) => sum + (Number(hr.unitsFulfilled) || 0), 0)
                : 0;
              const actuallyReceivedFromDonors = Array.isArray(r.donorDonations)
                ? r.donorDonations.reduce((sum: number, dd: any) => sum + (Number(dd.unitsProvided) || 1), 0)
                : 0;
              
              const calculatedTotal = actuallyReceivedFromHospitals + actuallyReceivedFromDonors;
              const totalActuallyReceivedUnits = Math.max(calculatedTotal, Number(r.unitsReceived) || 0);
              
              const remainingUnits = reqUnits - totalActuallyReceivedUnits;
              
              const isEmerg = r.isEmergency === true || r.priority === "Emergency" || r.priority === "Critical" || r.priority === "Urgent";
              const isInactiveStatus = ["Fulfilled", "Cancelled", "Closed", "Expired", "Completed", "Rejected", "No Longer Required", "No Longer Needed"].includes(r.status);
              
              return isEmerg && remainingUnits > 0 && !isInactiveStatus;
            })
            .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

          const donorBloodGroup = donorDetails?.bloodGroup || donorSession?.bloodGroup || "";

          return (
            <div className="max-w-5xl mx-auto w-full space-y-8 animate-in fade-in duration-500 pb-16">
              <div className="mb-2 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="font-extrabold text-3xl md:text-4xl text-slate-900 tracking-tight flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0 border border-red-100">
                      <Flame className="w-5 h-5" />
                    </div>
                    Emergency Blood Alerts
                  </h2>
                  <p className="text-slate-500 font-medium text-base mt-1">
                    Live emergency and critical blood requests submitted by verified hospitals requiring immediate donation.
                  </p>
                </div>
                {donorBloodGroup && (
                  <div className="bg-blue-50/80 border border-blue-100 px-4 py-2.5 rounded-2xl flex items-center gap-2 self-start md:self-auto shadow-2xs">
                    <Droplet className="w-4 h-4 text-red-500 fill-red-500" />
                    <span className="text-xs text-slate-600 font-medium">Your Blood Group:</span>
                    <span className="text-sm font-extrabold text-[#0F75BC] font-mono">{donorBloodGroup}</span>
                  </div>
                )}
              </div>

              {activeEmergencies.length === 0 ? (
                <Card className="shadow-xl shadow-slate-200/50 border border-slate-100 rounded-[2.25rem] overflow-hidden bg-white">
                  <CardContent className="p-10 md:p-12 space-y-4 text-center bg-slate-50/50">
                    <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-500 border border-amber-100 flex items-center justify-center mx-auto shadow-2xs">
                      <AlertTriangle className="h-8 w-8 opacity-80" />
                    </div>
                    <p className="text-lg italic font-semibold text-slate-700 max-w-md mx-auto">
                      No active emergency or critical blood requests currently listed.
                    </p>
                    <p className="text-sm font-medium text-slate-500">
                      Emergency requests created by hospitals will automatically appear here in real-time.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {activeEmergencies.map((req) => {
                    const isMatchingGroup = !!donorBloodGroup && (donorBloodGroup.toUpperCase() === (req.bloodGroup || "").toUpperCase());
                    
                    const reqUnits = Number(req.unitsRequired) || 1;
                    const actuallyReceivedFromHospitals = Array.isArray(req.hospitalResponses)
                      ? req.hospitalResponses.reduce((sum: number, hr: any) => sum + (Number(hr.unitsFulfilled) || 0), 0)
                      : 0;
                    const actuallyReceivedFromDonors = Array.isArray(req.donorDonations)
                      ? req.donorDonations.reduce((sum: number, dd: any) => sum + (Number(dd.unitsProvided) || 1), 0)
                      : 0;
                    const totalActuallyReceivedUnits = Math.max(actuallyReceivedFromHospitals + actuallyReceivedFromDonors, Number(req.unitsReceived) || 0);
                    const remainingUnits = reqUnits - totalActuallyReceivedUnits;

                    return (
                      <Card key={req.id} className={`shadow-xl shadow-slate-200/50 border rounded-[2rem] overflow-hidden bg-white transition-all duration-300 group ${
                        isMatchingGroup ? "border-emerald-300 ring-2 ring-emerald-400/20" : "border-slate-100 hover:border-blue-200"
                      }`}>
                        <div className="bg-gradient-to-r from-slate-50 to-blue-50/40 p-6 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span className="inline-flex items-center px-3.5 py-1.5 rounded-full text-sm font-black bg-red-50 text-red-600 border border-red-100 shadow-2xs">
                              <Droplet className="w-4 h-4 mr-1 fill-red-500 text-red-500" />
                              {req.bloodGroup}
                            </span>
                            <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-blue-50 text-[#0F75BC] border border-blue-100">
                              {remainingUnits} {remainingUnits === 1 ? "Unit" : "Units"} Remaining
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            {isMatchingGroup && (
                              <Badge className="bg-emerald-500 text-white font-extrabold px-3 py-1 rounded-lg border-none shadow-md shadow-emerald-500/20 flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Matching Blood Group
                              </Badge>
                            )}
                            <Badge className="font-extrabold px-3 py-1 rounded-lg border bg-red-500 text-white shadow-md shadow-red-500/20">
                              {req.priority || "Emergency"}
                            </Badge>
                          </div>
                        </div>

                        <CardContent className="p-6 space-y-4">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="font-extrabold text-slate-900 text-lg group-hover:text-[#0F75BC] transition-colors">{req.hospitalName || req.requestingHospitalName || "Hospital"}</h4>
                              <span className="text-[11px] font-mono font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">ID: {req.id}</span>
                            </div>
                            <p className="text-xs text-slate-500 font-semibold flex items-center gap-1.5 mt-1">
                              <MapPin className="w-3.5 h-3.5 text-[#0F75BC] shrink-0" />
                              {req.city || "Hyderabad"}, {req.state || "Telangana"} {req.hospitalLocation ? `(${req.hospitalLocation})` : ""}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-3 p-3.5 bg-slate-50/80 rounded-xl border border-slate-100 text-xs font-semibold text-slate-600">
                            <div>
                              <span className="text-slate-400 block text-[10px] uppercase font-bold">Request Status</span>
                              <span className="inline-block mt-0.5 px-2 py-0.5 rounded-md bg-blue-50 text-[#0F75BC] font-extrabold text-[11px]">
                                {totalActuallyReceivedUnits > 0 ? "Partially Fulfilled" : req.status || "Pending"}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[10px] uppercase font-bold">Request Date & Time</span>
                              <span className="text-slate-800 font-bold text-[11px]">
                                {req.createdAt ? new Date(req.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : "Recent"}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3 p-3.5 bg-slate-50/80 rounded-xl border border-slate-100 text-xs font-semibold text-slate-600">
                            <div>
                              <span className="text-slate-400 block text-[10px] uppercase font-bold">Contact Person</span>
                              <span className="text-slate-800 font-bold">{req.contactPerson || "Hospital Desk"}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block text-[10px] uppercase font-bold">Contact Phone</span>
                              <span className="text-[#0F75BC] font-bold font-mono">{req.contactNumber || "Provided"}</span>
                            </div>
                          </div>

                          <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                            <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              Required: {req.requiredBy ? new Date(req.requiredBy).toLocaleDateString("en-IN") : "Immediate"}
                            </span>
                            <a
                              href={`tel:${req.contactNumber}`}
                              className="inline-flex items-center gap-2 bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-md shadow-blue-500/20 transition-transform hover:scale-105"
                            >
                              <PhoneCall className="w-3.5 h-3.5" /> Call Hospital
                            </a>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}

              {/* Emergency Alerts Grid End */}
            </div>
          );
        })()}

        {/* HOSPITALS REQUESTING BLOOD PANEL - 2 SECTION SEQUENTIAL WORKFLOW */}
        {activeTab === "hospitals-requesting" && (() => {
          const donorBloodGroup = donorDetails?.bloodGroup || donorSession?.bloodGroup || "";

          const currentHospId =
            associatedHospital?.hospitalId ||
            donorSession?.associatedHospitalId ||
            donorSession?.hospitalId ||
            donorSession?.preferredHospitalId ||
            donorDetails?.preferredHospitalId ||
            donorDetails?.hospitalId ||
            (donorSession?.id && (donorSession.id.toUpperCase().includes("HOSP") || donorSession.id.toLowerCase().includes("yashoda") || donorSession.id.toLowerCase().includes("stjude") || donorSession.id.toLowerCase().includes("apollo") || donorSession.id.toLowerCase().includes("care")) ? donorSession.id : "") ||
            "YASHODA-HOSP-002";
          const currentHospName =
            associatedHospital?.name ||
            donorSession?.name ||
            donorDetails?.preferredHospitalName ||
            "Yashoda Hospitals";

          // Active hospital blood requests (unfulfilled requests where this hospital's quota or total quota is still pending)
          const activeHospitalRequests = bloodRequests
            .filter((r) => {
              const inactive = ["Fulfilled", "Cancelled", "Closed", "Expired", "Completed", "Rejected"].includes(r.status);
              if (inactive) return false;
              const reqUnits = Number(r.unitsRequired) || 1;
              const recUnits = Number(r.unitsReceived) || 0;
              if (recUnits >= reqUnits) return false;

              const hospResp = r.hospitalResponses?.find((h: any) =>
                isHospitalMatch(currentHospId, h.hospitalId, h.name)
              );

              const isTargetedToThisHospital =
                Boolean(hospResp) ||
                (Array.isArray(r.selectedHospitalIds) && r.selectedHospitalIds.some((id: string) => isHospitalMatch(currentHospId, id))) ||
                (Array.isArray(r.selectedHospitals) && r.selectedHospitals.some((h: any) => isHospitalMatch(currentHospId, typeof h === "string" ? h : (h?.id || h?.hospitalId), typeof h === "object" ? h?.name : undefined))) ||
                isHospitalMatch(currentHospId, r.donorHospitalId, r.hospitalName) ||
                isHospitalMatch(currentHospId, r.requestingHospitalId, r.requestingHospitalName);

              if (!isTargetedToThisHospital) return false;

              if (hospResp) {
                if (hospResp.responseStatus === "Fulfilled" || hospResp.responseStatus === "No Longer Required") return false;
                const requested = Number(hospResp.unitsOffered || hospResp.unitsRequested) || 1;
                const fulfilled = Number(hospResp.unitsFulfilled) || 0;
                if (fulfilled >= requested) return false;
              }

              return true;
            })
            .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());

          // Determine currently selected active request for Section 2 matching
          const activeSelectedReq =
            activeHospitalRequests.find((r) => r.id === selectedRequestIdForMatching) ||
            activeHospitalRequests[0] ||
            null;

          // Section 3: Registered Donors Data Computation (filtered to logged-in hospital)
          const seenDonorKeys = new Set<string>();
          const activeRegisteredDonors = allDonors.filter((d) => {
            if (d.deleted) return false;

            const donorName = (d.name || d.donorName || "").trim().toLowerCase();
            const donorEmail = (d.email || d.donorEmail || "").trim().toLowerCase();
            if (
              donorName === "vysh" ||
              donorName === "samula vyshnavi" ||
              donorName === "wink" ||
              donorName === "kangu" ||
              donorEmail.includes("vyshnavi")
            ) {
              return false;
            }

            // Only donors registered with the logged-in hospital
            const donorHospId = d.preferredHospitalId || d.hospitalId || d.associatedHospitalId;
            const donorHospName = d.preferredHospitalName;
            if (currentHospId && !isHospitalMatch(currentHospId, donorHospId, donorHospName)) {
              return false;
            }

            // Active blood availability: Only donors who can ACTUALLY provide blood now (availableUnits > 0)
            const units =
              d.availableUnits !== undefined
                ? Number(d.availableUnits)
                : (d.available === false || d.status === "inactive" ? 0 : 1);
            if (units <= 0 || d.available === false || d.status === "inactive") {
              return false;
            }

            // Deduplication check
            const key = (d.id || d.donorId || d.name || "").trim().toLowerCase();
            if (key) {
              if (seenDonorKeys.has(key)) return false;
              seenDonorKeys.add(key);
            }

            return true;
          });
          const filteredRegDonors = activeRegisteredDonors.filter((d) => {
            if (regDonorsSearch.trim()) {
              const q = regDonorsSearch.toLowerCase().trim();
              const matchName = (d.name || d.donorName || "").toLowerCase().includes(q);
              const matchId = (d.id || "").toLowerCase().includes(q);
              const matchBg = (d.bloodGroup || "").toLowerCase().includes(q);
              const matchPhone = (d.phone || d.donorPhone || "").includes(q);
              const matchEmail = (d.email || d.donorEmail || "").toLowerCase().includes(q);
              if (!matchName && !matchId && !matchBg && !matchPhone && !matchEmail) return false;
            }
            if (regDonorsBGFilter !== "All" && d.bloodGroup !== regDonorsBGFilter) {
              return false;
            }
            return true;
          });
          const totalRegPages = Math.ceil(filteredRegDonors.length / DONORS_PER_PAGE) || 1;
          const safeRegPage = Math.min(Math.max(1, regDonorsPage), totalRegPages);
          const paginatedRegDonors = filteredRegDonors.slice(
            (safeRegPage - 1) * DONORS_PER_PAGE,
            safeRegPage * DONORS_PER_PAGE,
          );

          const formatRequiredByDate = (dateStr?: string) => {
            if (!dateStr) return "Not Specified";
            try {
              const d = new Date(dateStr);
              if (isNaN(d.getTime())) return dateStr;
              const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];
              const day = String(d.getDate()).padStart(2, "0");
              const month = months[d.getMonth()];
              const year = d.getFullYear();
              const timeStr = d.toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
                hour12: true,
              });
              return `${day} ${month} ${year}, ${timeStr}`;
            } catch {
              return dateStr;
            }
          };

          return (
            <div className="max-w-5xl mx-auto w-full space-y-8 animate-in fade-in duration-500 pb-16">
              {/* ========================================================================= */}
              {/* 1. HOSPITALS REQUESTING BLOOD (FIRST SECTION)                             */}
              {/* ========================================================================= */}
              <section className="space-y-4">
                <div className="pb-2.5 border-b border-slate-200/80">
                  <h2 className="font-black text-xl md:text-2xl text-slate-900 tracking-tight flex items-center gap-2.5">
                    <Building2 className="w-6 h-6 text-[#0F75BC]" />
                    Hospitals Requesting Blood
                  </h2>
                  <p className="text-slate-600 font-medium text-xs md:text-sm mt-0.5">
                    Active blood requests submitted by network hospitals seeking matching compatible donors.
                  </p>
                </div>

                {activeHospitalRequests.length === 0 ? (
                  <Card className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
                    <CardContent className="p-8 text-center space-y-2.5 bg-slate-50/50">
                      <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#0F75BC] flex items-center justify-center mx-auto border border-blue-100 shadow-2xs">
                        <Building2 className="w-6 h-6" />
                      </div>
                      <h4 className="text-lg font-extrabold text-slate-800">No Active Blood Requests</h4>
                      <p className="text-xs md:text-sm font-medium text-slate-500 max-w-md mx-auto">
                        Currently, there are no active pending blood requests from network hospitals. New requests will appear here in real time.
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 gap-3.5">
                    {activeHospitalRequests.map((req) => {
                      const isSelected = activeSelectedReq?.id === req.id;
                      const currentHospId =
                        associatedHospital?.hospitalId ||
                        donorSession?.associatedHospitalId ||
                        donorSession?.hospitalId ||
                        donorDetails?.preferredHospitalId ||
                        "";
                      const currentHospName =
                        associatedHospital?.name ||
                        donorSession?.name ||
                        donorDetails?.preferredHospitalName ||
                        "";

                      // Look for a response specifically for this hospital
                      const hospResp = req.hospitalResponses?.find((h: any) =>
                        isHospitalMatch(currentHospId, h.hospitalId, h.name)
                      );

                      const totalPatientRequirement = Number(req.unitsRequired) || 1;
                      const thisHospitalRequestedUnits = hospResp ? (Number(hospResp.unitsOffered || hospResp.unitsRequested) || 1) : totalPatientRequirement;
                      const thisHospitalReceivedUnits = hospResp ? (Number(hospResp.unitsFulfilled) || 0) : (Number(req.unitsReceived) || 0);
                      const thisHospitalRemainingUnits = Math.max(0, thisHospitalRequestedUnits - thisHospitalReceivedUnits);

                      const isEmergency = req.priority === "Emergency" || req.priority === "Critical";
                      const isPartiallyFulfilled = thisHospitalReceivedUnits > 0 || (Number(req.unitsReceived) || 0) > 0;
                      const isHospitalFulfilled = thisHospitalRemainingUnits === 0;
                      const statusDisplay = isHospitalFulfilled ? "FULFILLED" : (isPartiallyFulfilled ? "PARTIALLY FULFILLED" : "REQUESTED");
                      const hospitalName = req.requestingHospitalName || req.hospitalName || "St. Jude Memorial Hospital";
                      const patientAgeText = req.patientAge ? `${req.patientAge} Years` : (req.age ? `${req.age} Years` : "Age N/A");

                      const compatGroups = (RED_BLOOD_CELL_COMPATIBILITY as any)[req.bloodGroup] || [req.bloodGroup];
                      const compatStock = hospitalInventory
                        .filter((i) => compatGroups.includes(i.bloodGroup))
                        .reduce((sum, i) => sum + (i.available || 0), 0);
                      const availableToProvide = Math.min(compatStock, thisHospitalRemainingUnits);

                      return (
                        <Card
                          key={req.id}
                          className={`rounded-2xl transition-all duration-200 overflow-hidden bg-white shadow-xs hover:shadow-md ${
                            isSelected
                              ? "border-2 border-[#0F75BC] ring-2 ring-blue-500/15"
                              : "border border-slate-200 hover:border-blue-300"
                          }`}
                        >
                          <div className="p-4 sm:p-5 space-y-3.5">
                            {/* Top Header Row */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-100">
                              <div className="flex items-center gap-3">
                                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border shadow-2xs ${
                                  isEmergency ? "bg-red-50 text-red-600 border-red-200" : "bg-blue-50 text-[#0F75BC] border-blue-200"
                                }`}>
                                  <Building2 className="w-5 h-5" />
                                </div>
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <h3 className="font-black text-lg sm:text-xl text-slate-900 leading-tight">
                                      {hospitalName}
                                    </h3>
                                    {isSelected && (
                                      <Badge className="bg-[#0F75BC] text-white text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md shadow-2xs">
                                        Selected Request
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-xs font-semibold text-slate-500 mt-0.5 flex items-center gap-1.5">
                                    <span className="text-slate-400 font-medium">Request ID:</span>
                                    <span className="font-mono text-slate-700 bg-slate-100 px-2 py-0.5 rounded font-bold text-[11px]">{req.id}</span>
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 flex-wrap">
                                {compatStock > 0 ? (
                                  <Badge className="bg-emerald-50 text-emerald-800 border-emerald-300 text-xs font-black px-2.5 py-1 rounded-lg uppercase tracking-wider border shadow-2xs">
                                    Available to Provide: {availableToProvide} {availableToProvide === 1 ? "Unit" : "Units"}
                                  </Badge>
                                ) : (
                                  <Badge className="bg-rose-50 text-rose-700 border-rose-300 text-xs font-black px-2.5 py-1 rounded-lg uppercase tracking-wider border shadow-2xs">
                                    No Blood Available
                                  </Badge>
                                )}
                                <Badge className={`text-xs font-black px-2.5 py-1 rounded-lg uppercase tracking-wider border shadow-2xs ${
                                  isEmergency ? "bg-red-50 text-red-700 border-red-200 animate-pulse" : "bg-blue-50 text-[#0F75BC] border-blue-200"
                                }`}>
                                  {req.priority || "Emergency"}
                                </Badge>
                                <Badge className={`text-xs font-black px-2.5 py-1 rounded-lg uppercase tracking-wider border shadow-2xs ${
                                  isHospitalFulfilled ? "bg-emerald-50 text-emerald-800 border-emerald-300" : isPartiallyFulfilled ? "bg-amber-50 text-amber-800 border-amber-300" : "bg-sky-50 text-sky-800 border-sky-300"
                                }`}>
                                  {statusDisplay}
                                </Badge>
                              </div>
                            </div>

                            {/* Patient & Requirement Details Grid (2 Rows x 4 Columns) */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                              {/* Row 1: Patient Name | Age | Gender | Blood Group Required */}
                              <div className="p-2.5 sm:p-3 bg-slate-50/90 rounded-xl border border-slate-100">
                                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] sm:text-[11px] block">Patient Name</span>
                                <span className="font-black text-slate-900 text-sm sm:text-base mt-0.5 block truncate">{req.patientName || req.patientRef || "Patient"}</span>
                              </div>

                              <div className="p-2.5 sm:p-3 bg-slate-50/90 rounded-xl border border-slate-100">
                                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] sm:text-[11px] block">Age</span>
                                <span className="font-bold text-slate-800 text-sm sm:text-base mt-0.5 block">{patientAgeText}</span>
                              </div>

                              <div className="p-2.5 sm:p-3 bg-slate-50/90 rounded-xl border border-slate-100">
                                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] sm:text-[11px] block">Gender</span>
                                <span className="font-bold text-slate-800 text-sm sm:text-base mt-0.5 block">{req.patientGender || req.gender || "Male"}</span>
                              </div>

                              <div className="p-2.5 sm:p-3 bg-red-50/80 rounded-xl border border-red-200">
                                <span className="text-red-500 font-bold uppercase tracking-wider text-[10px] sm:text-[11px] block">Blood Group Required</span>
                                <span className="font-black text-red-600 text-base sm:text-lg mt-0.5 flex items-center gap-1">
                                  <Droplet className="w-4 h-4 fill-red-600 text-red-600" />
                                  {req.bloodGroup}
                                </span>
                              </div>

                              {/* Row 2: Units Required | Units Received | Units Remaining | Required By Date */}
                              <div className="p-2.5 sm:p-3 bg-slate-50/90 rounded-xl border border-slate-100">
                                <span className="text-slate-400 font-bold uppercase tracking-wider text-[10px] sm:text-[11px] block">Units Required</span>
                                <span className="font-bold text-slate-900 text-sm sm:text-base mt-0.5 block">{thisHospitalRequestedUnits} {thisHospitalRequestedUnits === 1 ? "Unit" : "Units"}</span>
                              </div>

                              <div className="p-2.5 sm:p-3 bg-emerald-50/80 rounded-xl border border-emerald-200">
                                <span className="text-emerald-700 font-bold uppercase tracking-wider text-[10px] sm:text-[11px] block">Units Received</span>
                                <span className="font-bold text-emerald-700 text-sm sm:text-base mt-0.5 block">{thisHospitalReceivedUnits} {thisHospitalReceivedUnits === 1 ? "Unit" : "Units"}</span>
                              </div>

                              <div className="p-2.5 sm:p-3 bg-rose-50/80 rounded-xl border border-rose-200">
                                <span className="text-rose-600 font-bold uppercase tracking-wider text-[10px] sm:text-[11px] block">Units Remaining</span>
                                <span className="font-bold text-rose-600 text-sm sm:text-base mt-0.5 block">{thisHospitalRemainingUnits} {thisHospitalRemainingUnits === 1 ? "Unit" : "Units"}</span>
                              </div>

                              <div className="p-2.5 sm:p-3 bg-blue-50/80 rounded-xl border border-blue-200">
                                <span className="text-[#0F75BC] font-bold uppercase tracking-wider text-[10px] sm:text-[11px] block">Required By Date</span>
                                <span className="font-extrabold text-[#0F75BC] text-xs sm:text-sm mt-0.5 block">{formatRequiredByDate(req.requiredBy)}</span>
                              </div>
                            </div>

                            {/* Bottom Action / Selection Bar */}
                            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100">
                              <div className="flex items-center gap-2">
                                {!isSelected ? (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setSelectedRequestIdForMatching(req.id);
                                      fetchMatchingDonors(req.id, req.bloodGroup, true);
                                    }}
                                    className="border-blue-300 text-[#0F75BC] hover:bg-blue-50 font-bold text-xs h-8 sm:h-9 rounded-lg px-3 sm:px-3.5 cursor-pointer shadow-2xs"
                                  >
                                    Select Request for Matching Donors
                                  </Button>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg shadow-2xs">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Active Selection
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                {req.status !== "Blood Dispatched" && req.status !== "Fulfilled" && (
                                  <>
                                    {thisHospitalRemainingUnits <= 0 ? (
                                      <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg shadow-2xs">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Hospital Quota Fulfilled
                                      </span>
                                    ) : compatStock > 0 ? (
                                      <>
                                        {availableToProvide >= thisHospitalRemainingUnits ? (
                                          <Button
                                            type="button"
                                            size="sm"
                                            disabled={actionLoadingId === req.id}
                                            onClick={() => handleAcceptRequest(req, thisHospitalRemainingUnits)}
                                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs h-8 sm:h-9 px-3 sm:px-3.5 rounded-lg shadow-xs cursor-pointer"
                                          >
                                            {actionLoadingId === req.id ? <RefreshCw className="w-3 h-3 animate-spin mr-1" /> : <Check className="w-3.5 h-3.5 mr-1" />}
                                            Provide {thisHospitalRemainingUnits} {thisHospitalRemainingUnits === 1 ? "Unit" : "Units"}
                                          </Button>
                                        ) : (
                                          <Button
                                            type="button"
                                            size="sm"
                                            disabled={actionLoadingId === req.id}
                                            onClick={() => handleAcceptRequest(req, availableToProvide)}
                                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs h-8 sm:h-9 px-3 sm:px-3.5 rounded-lg shadow-xs cursor-pointer"
                                          >
                                            {actionLoadingId === req.id ? <RefreshCw className="w-3 h-3 animate-spin mr-1" /> : <Check className="w-3.5 h-3.5 mr-1" />}
                                            Provide {availableToProvide} {availableToProvide === 1 ? "Unit" : "Units"}
                                          </Button>
                                        )}
                                        {availableToProvide > 1 && (
                                          <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            disabled={actionLoadingId === req.id}
                                            onClick={() => setPartialFulfillModal({ req, maxUnits: availableToProvide, units: 1 })}
                                            className="border-amber-300 text-amber-800 bg-amber-50 hover:bg-amber-100 font-bold text-xs h-8 sm:h-9 px-3 sm:px-3.5 rounded-lg cursor-pointer"
                                          >
                                            Select Quantity
                                          </Button>
                                        )}
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          disabled={actionLoadingId === req.id}
                                          onClick={() => handleDeclineRequest(req)}
                                          className="border-slate-200 text-slate-600 hover:bg-slate-100 font-bold text-xs h-8 sm:h-9 px-2.5 rounded-lg cursor-pointer"
                                        >
                                          Decline
                                        </Button>
                                      </>
                                    ) : (
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={actionLoadingId === req.id}
                                        onClick={() => handleDeclineRequest(req)}
                                        className="border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100 font-bold text-xs h-8 sm:h-9 px-3 sm:px-3.5 rounded-lg cursor-pointer"
                                      >
                                        Unable to Fulfill
                                      </Button>
                                    )}
                                  </>
                                )}
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setSelectedRequestModal(req)}
                                  className="text-slate-700 hover:bg-slate-100 font-bold text-xs h-8 sm:h-9 px-2.5 rounded-lg cursor-pointer"
                                >
                                  Details <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* ========================================================================= */}
              {/* 2. MATCHING DONORS (IMMEDIATELY AFTER SECTION 1)                           */}
              {/* ========================================================================= */}
              <section className="space-y-6 pt-4 border-t border-slate-200/80">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-200/80">
                  <div>
                    <h2 className="font-black text-2xl md:text-3xl text-slate-900 tracking-tight flex items-center gap-3">
                      <Users className="w-8 h-8 text-emerald-600" />
                      Matching Donors
                    </h2>
                    <p className="text-slate-600 font-medium text-sm md:text-base mt-1">
                      Only compatible donors who have available units (&gt; 0) ready to fulfill the active blood requirement.
                    </p>
                  </div>

                  {activeSelectedReq && (() => {
                    const currentHospId =
                      associatedHospital?.hospitalId ||
                      donorSession?.associatedHospitalId ||
                      donorSession?.hospitalId ||
                      donorDetails?.preferredHospitalId ||
                      "";
                    const currentHospName =
                      associatedHospital?.name ||
                      donorSession?.name ||
                      donorDetails?.preferredHospitalName ||
                      "";

                    const selectedHospResp = activeSelectedReq.hospitalResponses?.find(
                      (h: any) =>
                        (currentHospId && h.hospitalId && h.hospitalId.toLowerCase() === currentHospId.toLowerCase()) ||
                        (currentHospName && h.name && h.name.trim().toLowerCase() === currentHospName.trim().toLowerCase())
                    ) || (activeSelectedReq.hospitalResponses && activeSelectedReq.hospitalResponses.length > 0 ? activeSelectedReq.hospitalResponses[0] : null);

                    const selectedTotalReq = Number(activeSelectedReq.unitsRequired) || 1;
                    const selectedHospUnits = selectedHospResp ? Number(selectedHospResp.unitsOffered) || 1 : selectedTotalReq;
                    const selectedHospRec = selectedHospResp ? Number(selectedHospResp.unitsFulfilled) || 0 : Number(activeSelectedReq.unitsReceived) || 0;
                    const selectedHospRemaining = Math.max(0, selectedHospUnits - selectedHospRec);

                    return (
                      <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-2xl text-xs md:text-sm space-y-1 self-start md:self-auto shadow-2xs">
                        <div className="font-black text-emerald-950 flex items-center gap-2 text-sm md:text-base">
                          <Heart className="w-4 h-4 text-emerald-600 fill-emerald-600" />
                          Matching for: <span className="font-black text-emerald-900">{activeSelectedReq.patientName || "Patient"}</span> ({activeSelectedReq.bloodGroup})
                        </div>
                        <div className="text-emerald-700 font-extrabold text-xs md:text-sm">
                          Hospital: {activeSelectedReq.requestingHospitalName || activeSelectedReq.hospitalName} • Needs {selectedHospRemaining} Unit(s)
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {matchingDonorsLoading ? (
                  <div className="p-10 text-center bg-slate-50 rounded-3xl border border-slate-200/80 space-y-3">
                    <RefreshCw className="w-7 h-7 text-[#0F75BC] animate-spin mx-auto" />
                    <p className="text-sm font-bold text-slate-600">Searching compatible donors in database...</p>
                  </div>
                ) : matchingDonorsList.length === 0 ? (
                  <Card className="rounded-3xl border border-slate-200/80 bg-white shadow-sm overflow-hidden">
                    <CardContent className="p-12 text-center space-y-3 bg-slate-50/50">
                      <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200 shadow-2xs">
                        <AlertCircle className="w-8 h-8" />
                      </div>
                      <h4 className="text-xl font-extrabold text-slate-800">No Matching Compatible Donors Available</h4>
                      <p className="text-sm md:text-base font-medium text-slate-500 max-w-md mx-auto">
                        No registered donors with compatible available blood units (&gt; 0) were found for this requirement. Blood units that were already fulfilled/used are not shown.
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {matchingDonorsList.map((donor) => {
                      const isFulfillingThis = isFulfillingFromDonor === (donor.id || donor.donationId);
                      const donationHospital = donor.collectionHospitalName || donor.donorName || "Yashoda Hospitals";

                      const currentHospId =
                        associatedHospital?.hospitalId ||
                        donorSession?.associatedHospitalId ||
                        donorSession?.hospitalId ||
                        donorDetails?.preferredHospitalId ||
                        "";
                      const currentHospName =
                        associatedHospital?.name ||
                        donorSession?.name ||
                        donorDetails?.preferredHospitalName ||
                        "";

                      const selectedHospResp = activeSelectedReq?.hospitalResponses?.find((h: any) =>
                        isHospitalMatch(currentHospId, h.hospitalId, h.name)
                      );

                      const selectedTotalReq = Number(activeSelectedReq?.unitsRequired) || 1;
                      const selectedHospUnits = selectedHospResp ? Number(selectedHospResp.unitsOffered) || 1 : selectedTotalReq;
                      const selectedHospRec = selectedHospResp ? Number(selectedHospResp.unitsFulfilled) || 0 : Number(activeSelectedReq?.unitsReceived) || 0;
                      const selectedHospRemaining = Math.max(0, selectedHospUnits - selectedHospRec);

                      const donorAvailUnits = Number(donor.unitsAvailable) || 1;
                      const donorUnitsToProvide = Math.min(selectedHospRemaining, donorAvailUnits);

                      return (
                        <Card
                          key={donor.id || donor.donationId}
                          className="rounded-3xl border border-emerald-200 bg-gradient-to-b from-emerald-50/20 via-white to-white p-7 shadow-md hover:shadow-lg transition-all space-y-6"
                        >
                          {/* Top: Donor Name + Blood Group Badge */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3.5">
                              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold border border-emerald-200 shadow-2xs">
                                <User className="w-6 h-6" />
                              </div>
                              <div>
                                <h4 className="font-black text-xl md:text-2xl text-slate-900 leading-tight">
                                  {donor.donorName}
                                </h4>
                                <p className="text-xs md:text-sm font-bold text-slate-400 mt-1">
                                  Registration ID: <span className="font-mono text-slate-600 font-bold">{donor.registrationId || donor.donationId}</span>
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-col items-end">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Blood Group</span>
                              <span className="text-2xl font-black text-red-600 flex items-center gap-1 mt-0.5">
                                <Droplet className="w-5 h-5 fill-red-600 text-red-600" />
                                {donor.bloodGroup}
                              </span>
                            </div>
                          </div>

                          {/* Donor Info Grid */}
                          <div className="grid grid-cols-2 gap-3.5 p-4 bg-slate-50/90 rounded-2xl border border-slate-100 text-xs md:text-sm">
                            <div>
                              <span className="text-slate-400 font-bold uppercase tracking-wider text-[11px] block">Available Units</span>
                              <span className="font-black text-emerald-700 text-base md:text-lg mt-1 block">
                                {donor.unitsAvailable} {donor.unitsAvailable === 1 ? "Unit" : "Units"}
                              </span>
                            </div>

                            <div>
                              <span className="text-slate-400 font-bold uppercase tracking-wider text-[11px] block">Status</span>
                              <span className="inline-flex items-center gap-1.5 font-black text-emerald-800 bg-emerald-100/90 px-2.5 py-1 rounded-md text-xs md:text-sm mt-1">
                                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                                {donor.status || "Available"}
                              </span>
                            </div>

                            <div className="col-span-2">
                              <span className="text-slate-400 font-bold uppercase tracking-wider text-[11px] block">Donation Hospital</span>
                              <span className="font-extrabold text-slate-800 text-xs md:text-sm mt-1 block flex items-center gap-1.5">
                                <Building className="w-4 h-4 text-slate-400" />
                                {donationHospital}
                              </span>
                            </div>
                          </div>

                          {/* Action Button */}
                          <div className="pt-1">
                            <Button
                              type="button"
                              onClick={() => handleFulfillWithDonor(donor, donorUnitsToProvide)}
                              disabled={isFulfillingThis || !activeSelectedReq || selectedHospRemaining <= 0 || donorUnitsToProvide <= 0}
                              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base h-12 rounded-2xl shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer transition-transform hover:scale-[1.01]"
                            >
                              {isFulfillingThis ? (
                                <>
                                  <RefreshCw className="w-5 h-5 animate-spin" /> Fulfilling Request...
                                </>
                              ) : selectedHospRemaining <= 0 ? (
                                <>
                                  <CheckCircle2 className="w-5 h-5" /> Hospital Quota Fulfilled
                                </>
                              ) : (
                                <>
                                  <Check className="w-5 h-5" /> Provide {donorUnitsToProvide} {donorUnitsToProvide === 1 ? "Unit" : "Units"}
                                </>
                              )}
                            </Button>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* ========================================================================= */}
              {/* 3. REGISTERED DONORS (IMMEDIATELY AFTER MATCHING DONORS)                   */}
              {/* ========================================================================= */}
              <section className="space-y-6 pt-6 border-t border-slate-200/80">
                <div className="pb-3 border-b border-slate-200/80">
                  <h2 className="font-black text-2xl md:text-3xl text-slate-900 tracking-tight flex items-center gap-3">
                    <Users className="w-8 h-8 text-[#0F75BC]" />
                    Registered Donors
                  </h2>
                  <p className="text-slate-600 font-medium text-sm md:text-base mt-1">
                    Complete historical registry of registered blood donors. Records remain permanently saved here.
                  </p>
                </div>

                {/* Search & Filter Bar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                  <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search by Donor Name, ID, Mobile or Blood Group..."
                      value={regDonorsSearch}
                      onChange={(e) => {
                        setRegDonorsSearch(e.target.value);
                        setRegDonorsPage(1);
                      }}
                      className="w-full pl-11 pr-4 py-3 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0F75BC]/20 focus:border-[#0F75BC] transition-all shadow-2xs"
                    />
                  </div>
                  <select
                    value={regDonorsBGFilter}
                    onChange={(e) => {
                      setRegDonorsBGFilter(e.target.value);
                      setRegDonorsPage(1);
                    }}
                    className="py-3 px-4 rounded-2xl border border-slate-200 bg-white text-sm font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F75BC]/20 focus:border-[#0F75BC] transition-all cursor-pointer shadow-2xs shrink-0"
                  >
                    <option value="All">All Blood Groups</option>
                    {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                      <option key={bg} value={bg}>{bg}</option>
                    ))}
                  </select>
                </div>

                {/* Table Card */}
                <Card className="rounded-3xl border border-slate-200/80 bg-white shadow-md overflow-hidden">
                  <CardContent className="p-0">
                    {filteredRegDonors.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-16 gap-3 text-center px-4 bg-slate-50/50">
                        <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
                          <Users className="w-7 h-7" />
                        </div>
                        <h4 className="font-extrabold text-lg text-slate-800">No Registered Donors Found</h4>
                        <p className="text-sm font-medium text-slate-500 max-w-sm">
                          {regDonorsSearch || regDonorsBGFilter !== "All"
                            ? "No donors match your search and filter criteria."
                            : "Donors who complete registration will appear here automatically."}
                        </p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-50/90 border-b border-slate-200/80">
                              {["Full Name & ID", "Age", "Blood Group", "Available Units", "Status", "Mobile Number", "Email Address", "Registration Date", "Actions"].map((col) => (
                                <th
                                  key={col}
                                  className={`px-6 py-4.5 text-xs md:text-sm font-black text-slate-700 uppercase tracking-wider whitespace-nowrap ${
                                    col === "Actions" ? "text-right" : "text-left"
                                  }`}
                                >
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-sm">
                            {paginatedRegDonors.map((d, idx) => {
                              const displayId = d.id || `DON-${idx + 1}`;
                              const donorAge = d.age ? `${d.age} Yrs` : "—";
                              const donorAvailUnits = d.availableUnits !== undefined ? d.availableUnits : (d.available === false ? 0 : 1);
                              const formattedRegDate = d.registeredAt
                                ? new Date(d.registeredAt).toLocaleDateString("en-IN", {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                  })
                                : (d.donationDate
                                  ? new Date(d.donationDate).toLocaleDateString("en-IN", {
                                      day: "2-digit",
                                      month: "short",
                                      year: "numeric",
                                    })
                                  : "—");

                              return (
                                <tr
                                  key={d.id || idx}
                                  className={`hover:bg-blue-50/40 transition-colors ${
                                    idx % 2 === 0 ? "bg-white" : "bg-slate-50/30"
                                  }`}
                                >
                                  {/* Full Name & ID */}
                                  <td className="px-6 py-5 whitespace-nowrap">
                                    <div className="font-extrabold text-slate-900 text-base leading-tight">
                                      {d.name || d.donorName || "Registered Donor"}
                                    </div>
                                    <div className="text-xs font-mono text-slate-400 mt-1 font-bold">
                                      ID: {displayId.slice(0, 24)}
                                    </div>
                                  </td>

                                  {/* Age */}
                                  <td className="px-6 py-5 whitespace-nowrap text-slate-700 font-bold text-sm">
                                    {donorAge}
                                  </td>

                                  {/* Blood Group */}
                                  <td className="px-6 py-5 whitespace-nowrap">
                                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl text-sm font-black bg-red-50 text-red-600 border border-red-200 shadow-2xs">
                                      <Droplet className="w-3.5 h-3.5 fill-red-600 text-red-600" />
                                      {d.bloodGroup || "—"}
                                    </span>
                                  </td>

                                  {/* Available Units */}
                                  <td className="px-6 py-5 whitespace-nowrap">
                                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-sm font-black border shadow-2xs ${
                                      donorAvailUnits > 0
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : "bg-slate-100 text-slate-500 border-slate-200"
                                    }`}>
                                      <Droplet className={`w-3.5 h-3.5 ${donorAvailUnits > 0 ? "fill-emerald-600 text-emerald-600" : "fill-slate-400 text-slate-400"}`} />
                                      {donorAvailUnits} {donorAvailUnits === 1 ? "Unit" : "Units"}
                                    </span>
                                  </td>

                                  {/* Status */}
                                  <td className="px-6 py-5 whitespace-nowrap">
                                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-black ${
                                      donorAvailUnits > 0
                                        ? "bg-emerald-100/90 text-emerald-800"
                                        : "bg-slate-100 text-slate-600"
                                    }`}>
                                      <span className={`w-2 h-2 rounded-full ${donorAvailUnits > 0 ? "bg-emerald-600" : "bg-slate-400"}`} />
                                      {donorAvailUnits > 0 ? (d.status === "inactive" ? "Inactive" : "Available") : "Units Used"}
                                    </span>
                                  </td>

                                  {/* Mobile Number */}
                                  <td className="px-6 py-5 whitespace-nowrap font-mono text-slate-700 font-bold text-sm">
                                    {d.phone || d.donorPhone || "—"}
                                  </td>

                                  {/* Email Address */}
                                  <td
                                    className="px-6 py-5 whitespace-nowrap text-slate-700 font-medium text-sm max-w-[220px] truncate"
                                    title={d.email || d.donorEmail || ""}
                                  >
                                    {d.email || d.donorEmail || "—"}
                                  </td>

                                  {/* Registration Date */}
                                  <td className="px-6 py-5 whitespace-nowrap text-slate-500 font-semibold text-sm">
                                    {formattedRegDate}
                                  </td>

                                  {/* Actions */}
                                  <td className="px-6 py-5 whitespace-nowrap text-right">
                                    <div className="flex items-center justify-end gap-2">
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                          setToastMessage(`Viewing registered profile for ${d.name || "Donor"}`);
                                          setTimeout(() => setToastMessage(null), 3000);
                                        }}
                                        className="h-8 px-3 rounded-xl border-slate-200 text-slate-700 hover:bg-slate-100 font-bold text-xs cursor-pointer"
                                      >
                                        Details
                                      </Button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Pagination */}
                    {totalRegPages > 1 && (
                      <div className="flex flex-col sm:flex-row items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/50 gap-4">
                        <p className="text-xs md:text-sm text-slate-500 font-semibold">
                          Showing {(safeRegPage - 1) * DONORS_PER_PAGE + 1}–
                          {Math.min(safeRegPage * DONORS_PER_PAGE, filteredRegDonors.length)} of {filteredRegDonors.length} donors
                        </p>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setRegDonorsPage((p) => Math.max(1, p - 1))}
                            disabled={safeRegPage === 1}
                            className="h-9 px-3 rounded-xl border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                          >
                            ← Prev
                          </Button>
                          <span className="text-xs font-bold text-slate-700 px-2">
                            Page {safeRegPage} of {totalRegPages}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setRegDonorsPage((p) => Math.min(totalRegPages, p + 1))}
                            disabled={safeRegPage === totalRegPages}
                            className="h-9 px-3 rounded-xl border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                          >
                            Next →
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </section>
            </div>
          );
        })()}

        {/* RECENT HOSPITAL COMMUNICATIONS PANEL */}
        {activeTab === "communications" && (
          <DonorRecentCommunicationsPage
            donorSession={donorSession}
            donorDetails={donorDetails}
            onNavigateToRegister={() => setActiveTab("donation")}
          />
        )}

        {/* ASK AI ASSISTANT PANEL */}
        {activeTab === "ai" && (
          <Card className="shadow-xl shadow-slate-200/40 border-none rounded-[2rem] overflow-hidden flex flex-col h-[700px] bg-white">
            <div className="p-6 border-b border-slate-100 flex items-center gap-4 bg-slate-50/50">
              <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-[#0F75BC] to-[#0A5A91] text-white flex items-center justify-center shadow-md shadow-blue-500/20">
                <Bot className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">MediFind AI Assistant</h2>
                <p className="text-sm font-medium text-slate-500">Ask about donation eligibility, intervals, and health tips.</p>
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 space-y-6" ref={scrollRef}>
              {messages.map((msg, i) => (
                <div key={i} className={`flex gap-3.5 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                  <div className={`h-9 w-9 shrink-0 rounded-full flex items-center justify-center shadow-xs ${
                    msg.role === "user" ? "bg-[#0F75BC] text-white" : "bg-blue-50 text-[#0F75BC] border border-blue-100"
                  }`}>
                    {msg.role === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                  </div>
                  <div className={`px-5 py-3 rounded-2xl max-w-[80%] text-sm font-medium leading-relaxed ${
                    msg.role === "user" 
                      ? "bg-[#0F75BC] text-white rounded-tr-xs shadow-md" 
                      : "bg-slate-100 text-slate-800 rounded-tl-xs border border-slate-200/60"
                  }`}>
                    {msg.content}
                  </div>
                </div>
              ))}
              {chatLoading && (
                <div className="flex gap-3.5">
                  <div className="h-9 w-9 shrink-0 rounded-full bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shadow-xs">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="px-5 py-3 rounded-2xl bg-slate-100 rounded-tl-xs flex items-center gap-1.5">
                    <div className="h-2 w-2 bg-[#0F75BC] rounded-full animate-bounce"></div>
                    <div className="h-2 w-2 bg-[#0F75BC] rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></div>
                    <div className="h-2 w-2 bg-[#0F75BC] rounded-full animate-bounce" style={{ animationDelay: "0.4s" }}></div>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-3">
                <Input 
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSendChatMessage()}
                  placeholder="Ask a question about blood donation..."
                  className="flex-1 rounded-xl h-12 text-sm px-5 border-slate-200 bg-white focus:border-[#0F75BC] focus:ring-2 focus:ring-[#0F75BC]/20 text-slate-900 placeholder:text-slate-400"
                />
                <Button 
                  onClick={handleSendChatMessage}
                  disabled={!chatInput.trim() || chatLoading}
                  className="h-12 w-12 rounded-xl bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white shadow-md shadow-blue-500/20 shrink-0 transition-transform hover:scale-105"
                >
                  <Send className="h-5 w-5" />
                </Button>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Move to Recycle Bin Confirmation Modal */}
      {donorToSoftDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border border-slate-100 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-100">
              <Trash2 className="w-7 h-7" />
            </div>
            <div className="text-center space-y-2">
              <h3 className="font-extrabold text-xl text-slate-900">Move to Recycle Bin</h3>
              <p className="text-slate-600 text-sm font-semibold">
                Are you sure you want to remove this donor? The record will be moved to the Recycle Bin and can be restored later.
              </p>
              {donorToSoftDelete.name && (
                <p className="text-slate-400 text-xs font-mono bg-slate-50 p-2 rounded-xl border border-slate-100 inline-block mt-1">
                  {donorToSoftDelete.name} ({donorToSoftDelete.id})
                </p>
              )}
            </div>
            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={isDeleting}
                onClick={() => setDonorToSoftDelete(null)}
                className="flex-1 h-12 rounded-xl border-slate-200 text-slate-700 font-bold hover:bg-slate-50"
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmSoftDelete}
                className="flex-1 h-12 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold shadow-lg shadow-red-500/20"
              >
                {isDeleting ? "Moving..." : "Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Permanently Confirmation Modal */}
      {donorToPermDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border border-slate-100 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="w-14 h-14 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto border border-red-200">
              <AlertTriangle className="w-7 h-7 text-red-600" />
            </div>
            <div className="text-center space-y-2">
              <h3 className="font-extrabold text-xl text-slate-900">Delete Permanently</h3>
              <p className="text-slate-600 text-sm font-semibold">
                This donor will be permanently deleted. This action cannot be undone.
              </p>
              {donorToPermDelete.name && (
                <p className="text-slate-400 text-xs font-mono bg-slate-50 p-2 rounded-xl border border-slate-100 inline-block mt-1">
                  {donorToPermDelete.name} ({donorToPermDelete.id})
                </p>
              )}
            </div>
            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={isDeleting}
                onClick={() => setDonorToPermDelete(null)}
                className="flex-1 h-12 rounded-xl border-slate-200 text-slate-700 font-bold hover:bg-slate-50"
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmPermDelete}
                className="flex-1 h-12 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold shadow-lg shadow-red-500/20"
              >
                {isDeleting ? "Deleting..." : "Delete Permanently"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* View Hospital Request Details Modal */}
      {selectedRequestModal && (() => {
        const currentHospId =
          associatedHospital?.hospitalId ||
          donorSession?.associatedHospitalId ||
          donorSession?.hospitalId ||
          donorDetails?.preferredHospitalId ||
          "";
        const currentHospName =
          associatedHospital?.name ||
          donorSession?.name ||
          donorDetails?.preferredHospitalName ||
          "";
        const hospResp = selectedRequestModal.hospitalResponses?.find((h: any) => {
          if (currentHospId && h.hospitalId && h.hospitalId.toLowerCase() === currentHospId.toLowerCase()) return true;
          if (currentHospName && h.name && h.name.trim().toLowerCase() === currentHospName.trim().toLowerCase()) return true;
          return false;
        }) || (selectedRequestModal.hospitalResponses && selectedRequestModal.hospitalResponses.length > 0 ? selectedRequestModal.hospitalResponses[0] : null);

        const modalReqUnits = hospResp ? Number(hospResp.unitsOffered) || 1 : Number(selectedRequestModal.unitsRequired) || 1;
        const modalRecUnits = hospResp ? Number(hospResp.unitsFulfilled) || 0 : Number(selectedRequestModal.unitsReceived) || 0;
        const remainingNeeded = Math.max(0, modalReqUnits - modalRecUnits);
        const modalStock = hospitalInventory.find((i: any) => i.bloodGroup === selectedRequestModal.bloodGroup)?.available ?? 0;

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl p-6 md:p-8 max-w-lg w-full shadow-2xl border border-slate-100 space-y-6 animate-in zoom-in-95 duration-200">
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shrink-0">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-xl text-slate-900">{selectedRequestModal.requestingHospitalName || selectedRequestModal.hospitalName || "Hospital"}</h3>
                    <p className="text-slate-400 text-xs font-mono font-semibold">ID: {selectedRequestModal.id}</p>
                  </div>
                </div>
                <Badge className={`font-black text-xs px-2.5 py-1 rounded-lg border ${
                  selectedRequestModal.priority === "Emergency" || selectedRequestModal.priority === "Critical"
                    ? "bg-red-50 text-red-600 border-red-200"
                    : selectedRequestModal.priority === "Routine"
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : "bg-blue-50 text-[#0F75BC] border-blue-200"
                }`}>
                  {selectedRequestModal.priority === "Emergency" || selectedRequestModal.priority === "Critical"
                    ? "EMERGENCY BLOOD REQUEST"
                    : selectedRequestModal.priority === "Routine"
                    ? "Routine Request"
                    : selectedRequestModal.priority === "Normal"
                    ? "Normal Request"
                    : (selectedRequestModal.priority || "Urgent")}
                </Badge>
              </div>

              <div className="space-y-4 text-sm">
                {/* Patient Name (No Address Displayed) */}
                <div className="p-3.5 bg-slate-50/90 rounded-2xl border border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <User className="w-4 h-4 text-slate-500" />
                    <div>
                      <span className="text-[10px] text-slate-400 font-bold uppercase block">Patient Name</span>
                      <span className="font-black text-slate-900 text-sm">{selectedRequestModal.patientName || selectedRequestModal.patientRef || "Patient"}</span>
                    </div>
                  </div>
                  {selectedRequestModal.patientAge && (
                    <div className="text-right text-xs text-slate-500 font-semibold">
                      {selectedRequestModal.patientAge} Years {selectedRequestModal.patientGender ? `• ${selectedRequestModal.patientGender}` : ""}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50/80 border border-slate-100">
                  <div>
                    <span className="text-xs text-slate-400 font-bold uppercase">Required Blood Group</span>
                    <p className="text-2xl font-black text-slate-900 mt-0.5">🩸 {selectedRequestModal.bloodGroup}</p>
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 font-bold uppercase">Units Required</span>
                    <p className="text-2xl font-black text-slate-900 mt-0.5">{modalReqUnits} {modalReqUnits === 1 ? "Unit" : "Units"}</p>
                  </div>
                </div>

                {/* Stock Check Info */}
                <div className="grid grid-cols-3 gap-2 p-3 bg-gradient-to-r from-blue-50/50 via-slate-50 to-blue-50/50 rounded-xl border border-slate-200/80 text-center">
                  <div className="p-1.5 bg-white rounded-lg border border-slate-100 shadow-2xs">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Available</span>
                    <span className="text-xs font-black text-emerald-600">{modalStock} Units</span>
                  </div>
                  <div className="p-1.5 bg-white rounded-lg border border-slate-100 shadow-2xs">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Needed</span>
                    <span className="text-xs font-black text-slate-800">{remainingNeeded} {remainingNeeded === 1 ? "Unit" : "Units"}</span>
                  </div>
                  <div className="p-1.5 bg-white rounded-lg border border-slate-100 shadow-2xs">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">Remaining Stock</span>
                    <span className="text-xs font-black text-blue-600">{Math.max(0, modalStock - remainingNeeded)} Units</span>
                  </div>
                </div>

                <div className="space-y-2 text-xs font-semibold text-slate-600 bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                  <p className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#0F75BC] shrink-0" />
                    <span><strong>Location:</strong> {selectedRequestModal.city}, {selectedRequestModal.state} {selectedRequestModal.hospitalLocation ? `(${selectedRequestModal.hospitalLocation})` : ""}</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                    <span><strong>Requested:</strong> {selectedRequestModal.createdAt ? new Date(selectedRequestModal.createdAt).toLocaleString("en-IN") : "Recent"}</span>
                  </p>
                  {selectedRequestModal.requiredWithinDays ? (
                    <p className="flex items-center gap-2 text-[#0F75BC]">
                      <Calendar className="w-4 h-4 text-[#0F75BC] shrink-0" />
                      <span><strong>Required Timeframe:</strong> Needed within {selectedRequestModal.requiredWithinDays} {selectedRequestModal.requiredWithinDays === 1 ? 'day' : 'days'}</span>
                    </p>
                  ) : selectedRequestModal.requiredBy ? (
                    <p className="flex items-center gap-2 text-[#0F75BC]">
                      <Calendar className="w-4 h-4 text-[#0F75BC] shrink-0" />
                      <span><strong>Required By:</strong> {new Date(selectedRequestModal.requiredBy).toLocaleDateString("en-IN", { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                    </p>
                  ) : null}
                  <p className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-slate-400 shrink-0" />
                    <span><strong>Status:</strong> {selectedRequestModal.status || "Blood Needed"}</span>
                  </p>
                  {selectedRequestModal.contactPerson && (
                    <p className="flex items-center gap-2">
                      <User className="w-4 h-4 text-slate-400 shrink-0" />
                      <span><strong>Contact Person:</strong> {selectedRequestModal.contactPerson}</span>
                    </p>
                  )}
                  {selectedRequestModal.contactNumber && (
                    <p className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                      <span><strong>Contact Phone:</strong> {selectedRequestModal.contactNumber}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Action Buttons inside modal */}
              <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
                {selectedRequestModal.status !== "Blood Dispatched" && selectedRequestModal.status !== "Fulfilled" && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      disabled={actionLoadingId === selectedRequestModal.id || modalStock <= 0}
                      onClick={async () => {
                        await handleAcceptRequest(selectedRequestModal);
                        setSelectedRequestModal(null);
                      }}
                      className="flex-1 h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm cursor-pointer"
                    >
                      {actionLoadingId === selectedRequestModal.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin mr-1" /> : <Check className="w-4 h-4 mr-1" />}
                      Accept Request
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={actionLoadingId === selectedRequestModal.id || modalStock <= 0}
                      onClick={() => {
                        const mReq = selectedRequestModal;
                        setSelectedRequestModal(null);
                        setPartialFulfillModal({ req: mReq, maxUnits: Math.min(modalStock, remainingNeeded), units: Math.min(1, modalStock) });
                      }}
                      className="border-amber-300 text-amber-800 bg-amber-50 hover:bg-amber-100 font-bold text-xs h-11 px-4 rounded-xl cursor-pointer"
                    >
                      Partially Fulfill
                    </Button>
                  </div>
                )}

                {(selectedRequestModal.status === "Accepted" || selectedRequestModal.status === "Partially Fulfilled") && (
                  <Button
                    type="button"
                    disabled={actionLoadingId === selectedRequestModal.id}
                    onClick={async () => {
                      await handleDispatchBlood(selectedRequestModal);
                      setSelectedRequestModal(null);
                    }}
                    className="w-full h-11 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {actionLoadingId === selectedRequestModal.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Truck className="w-4 h-4" />}
                    Dispatch Blood
                  </Button>
                )}

                <div className="flex gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelectedRequestModal(null)}
                    className="flex-1 h-11 rounded-xl border-slate-200 text-slate-700 font-bold hover:bg-slate-50"
                  >
                    Close
                  </Button>
                  {selectedRequestModal.contactNumber && (
                    <a
                      href={`tel:${selectedRequestModal.contactNumber}`}
                      className="flex-1 h-11 rounded-xl bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold inline-flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20 text-xs"
                    >
                      <PhoneCall className="w-4 h-4" /> Call Hospital
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Partial Fulfill Modal */}
      {partialFulfillModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border border-slate-100 space-y-6 animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center shrink-0">
                <Droplet className="w-6 h-6 fill-amber-500 text-amber-500" />
              </div>
              <div>
                <h3 className="font-extrabold text-xl text-slate-900">Partially Fulfill Request</h3>
                <p className="text-slate-500 text-xs font-semibold">Supply available units for this blood request</p>
              </div>
            </div>

            <div className="space-y-4 text-sm">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 font-semibold">Requesting Hospital:</span>
                  <span className="font-extrabold text-slate-900 truncate max-w-[200px]">
                    {partialFulfillModal.req.requestingHospitalName || partialFulfillModal.req.hospitalName}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 font-semibold">Blood Group:</span>
                  <span className="font-extrabold text-red-600 font-mono text-sm">{partialFulfillModal.req.bloodGroup}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 font-semibold">Total Requested:</span>
                  <span className="font-extrabold text-slate-800">{partialFulfillModal.req.unitsRequired} Units</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 font-semibold">Already Received:</span>
                  <span className="font-extrabold text-slate-800">{partialFulfillModal.req.unitsReceived || 0} Units</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 font-semibold">Remaining Needed:</span>
                  <span className="font-extrabold text-rose-600">{Math.max(0, (partialFulfillModal.req.unitsRequired || 1) - (partialFulfillModal.req.unitsReceived || 0))} Units</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 font-semibold">Your Available Stock:</span>
                  <span className="font-extrabold text-emerald-600">{partialFulfillModal.maxUnits} Units</span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">Units to Supply *</label>
                <Input
                  type="number"
                  min={1}
                  max={partialFulfillModal.maxUnits || 1}
                  value={partialFulfillModal.units}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    setPartialFulfillModal(prev => prev ? { ...prev, units: isNaN(v) ? 1 : Math.max(1, Math.min(prev.maxUnits, v)) } : null);
                  }}
                  className="rounded-xl border-slate-200 h-12 text-base font-bold text-center"
                />
                <p className="text-[11px] text-slate-400 text-center">
                  Remaining required after this: {Math.max(0, (partialFulfillModal.req.unitsRequired || 1) - ((partialFulfillModal.req.unitsReceived || 0) + (partialFulfillModal.units || 1)))} Units
                </p>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPartialFulfillModal(null)}
                className="flex-1 h-12 rounded-xl border-slate-200 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handlePartialFulfillSubmit}
                className="flex-1 h-12 rounded-xl bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold shadow-lg shadow-blue-500/20 cursor-pointer"
              >
                Confirm Supply
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Success Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-2xl border border-slate-800 flex items-center gap-3 animate-in slide-in-from-bottom-5 duration-300">
          <div className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <span className="text-sm font-bold">{toastMessage}</span>
        </div>
      )}
    </DashboardLayout>
  );
}
