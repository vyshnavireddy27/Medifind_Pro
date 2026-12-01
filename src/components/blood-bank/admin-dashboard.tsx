import { useState, useEffect, useMemo } from "react";
import {
  Shield, Users, Building2, Droplets, AlertTriangle, CheckCircle2,
  Settings, MessageSquare, BarChart3, Mail, Activity, RefreshCw, Edit, Ban, Check, X,
  Star, Trash2, Eye, Calendar, UserCheck, Search, MapPin, Sparkles, Phone, Clock,
  ArrowUpRight, HeartPulse, Package, ShieldCheck, CheckCircle, Send, Globe, Filter, ExternalLink,
  ArrowRight, UserPlus, Layers, FileText, AlertCircle, TrendingUp, History, GitCommit,
  Heart, ChevronRight, RotateCcw, Download, Lock, CheckCheck, HelpCircle, ArrowDownRight,
  ChevronDown
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  getAdminComprehensiveData,
  getAdminAuditLogs,
  approveHospitalAdmin,
  rejectHospitalAdmin,
  suspendHospitalAdmin,
  reactivateHospitalAdmin,
  suspendDonorAdmin,
  reactivateDonorAdmin,
  updateBloodRequestAdminStatus,
  adjustBloodInventoryAdmin,
  getBloodUnitTraceability,
  getAdminAccountsList,
  createAdminAccountAction,
  deleteAdminAccountAction,
  respondToAdminFeedback,
  updateAISettings,
  updateHospitalAdminInfo,
  updateDonorAdminInfo,
  type AdminAuditLog,
  type BloodTraceabilityResult,
  type BloodGroup,
  type RequestStatus,
} from "@/lib/blood-bank.functions";
import { DashboardLayout, type SidebarItem } from "./dashboard-layout";
import { AdminCoordinationMap } from "./admin-coordination-map";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";

type AdminDashboardProps = {
  adminSession: any;
  onLogout: () => void;
};

export function AdminDashboard({ adminSession, onLogout }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Core Data States
  const [stats, setStats] = useState<any>({});
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [donors, setDonors] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [fulfillments, setFulfillments] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [donations, setDonations] = useState<any[]>([]);
  const [commLogs, setCommLogs] = useState<any[]>([]);
  const [feedback, setFeedback] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [demandMatrix, setDemandMatrix] = useState<any[]>([]);
  const [userAccounts, setUserAccounts] = useState<{ admins: any[]; hospitals: any[]; donors: any[] }>({
    admins: [],
    hospitals: [],
    donors: [],
  });

  // AI Settings
  const [aiEnabled, setAiEnabled] = useState(true);
  const [aiPrompt, setAiPrompt] = useState("");

  // Subtab Navigation States
  const [hospitalSubtab, setHospitalSubtab] = useState<"all" | "pending" | "verified" | "suspended">("all");
  const [donorSubtab, setDonorSubtab] = useState<"active" | "all" | "history">("active");
  const [patientSubtab, setPatientSubtab] = useState<"records" | "active" | "fulfilled">("records");
  const [requestSubtab, setRequestSubtab] = useState<"active" | "emergency" | "partially_fulfilled" | "fulfilled" | "cancelled" | "all">("active");
  const [inventorySubtab, setInventorySubtab] = useState<"stock" | "movement" | "transactions">("stock");
  const [fulfillmentSubtab, setFulfillmentSubtab] = useState<"all" | "active" | "completed">("all");
  const [commSubtab, setCommSubtab] = useState<"all" | "hospital" | "donor">("all");
  const [analyticsSubtab, setAnalyticsSubtab] = useState<"overview" | "demand" | "inventory" | "fulfillment">("overview");

  // Filter States
  const [globalSearch, setGlobalSearch] = useState("");
  const [hospitalSearch, setHospitalSearch] = useState("");
  const [donorSearch, setDonorSearch] = useState("");
  const [donorBloodGroupFilter, setDonorBloodGroupFilter] = useState("All");
  const [patientSearch, setPatientSearch] = useState("");
  const [patientBloodGroupFilter, setPatientBloodGroupFilter] = useState("All");
  const [patientStatusFilter, setPatientStatusFilter] = useState("All");
  const [requestSearch, setRequestSearch] = useState("");
  const [requestHospitalFilter, setRequestHospitalFilter] = useState("All");
  const [requestBloodGroupFilter, setRequestBloodGroupFilter] = useState("All");
  const [requestEmergencyFilter, setRequestEmergencyFilter] = useState("All");
  const [fulfillmentSearch, setFulfillmentSearch] = useState("");
  const [fulfillmentBloodGroupFilter, setFulfillmentBloodGroupFilter] = useState("All");
  const [transactionSearch, setTransactionSearch] = useState("");
  const [transactionTypeFilter, setTransactionTypeFilter] = useState("All");
  const [analyticsDateRange, setAnalyticsDateRange] = useState("Last 30 Days");
  const [commSearch, setCommSearch] = useState("");
  const [auditSearch, setAuditSearch] = useState("");
  const [auditTargetFilter, setAuditTargetFilter] = useState("All");
  const [expandedRequestId, setExpandedRequestId] = useState<string | null>(null);

  // Traceability State
  const [traceIdentifier, setTraceIdentifier] = useState("");
  const [traceResult, setTraceResult] = useState<BloodTraceabilityResult | null>(null);
  const [traceLoading, setTraceLoading] = useState(false);

  // Modals & Selected Records
  const [selectedHospital, setSelectedHospital] = useState<any | null>(null);
  const [editingHospital, setEditingHospital] = useState<any | null>(null);
  const [rejectingHospital, setRejectingHospital] = useState<any | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [suspendingHospital, setSuspendingHospital] = useState<any | null>(null);

  const [selectedDonor, setSelectedDonor] = useState<any | null>(null);
  const [editingDonor, setEditingDonor] = useState<any | null>(null);
  const [suspendingDonor, setSuspendingDonor] = useState<any | null>(null);

  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<any | null>(null);
  const [selectedFulfillment, setSelectedFulfillment] = useState<any | null>(null);
  const [statusChangeRequest, setStatusChangeRequest] = useState<any | null>(null);
  const [newRequestStatus, setNewRequestStatus] = useState<string>("Active");

  const [adjustingStock, setAdjustingStock] = useState<any | null>(null);
  const [newStockAvailable, setNewStockAvailable] = useState<number>(0);
  const [newStockReserved, setNewStockReserved] = useState<number>(0);
  const [stockAdjustmentReason, setStockAdjustmentReason] = useState("");

  const [selectedFeedback, setSelectedFeedback] = useState<any | null>(null);
  const [feedbackResponseText, setFeedbackResponseText] = useState("");
  const [feedbackStatusUpdate, setFeedbackStatusUpdate] = useState<"new" | "reviewed" | "planned" | "resolved">("reviewed");

  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminUsername, setNewAdminUsername] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");

  const [deletingAdmin, setDeletingAdmin] = useState<any | null>(null);

  // Load comprehensive data
  const loadData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const [compRes, accountsRes, auditRes] = await Promise.all([
        getAdminComprehensiveData(),
        getAdminAccountsList(),
        getAdminAuditLogs(),
      ]);

      if (compRes) {
        setStats(compRes.stats || {});
        setHospitals(compRes.hospitals || []);
        setDonors(compRes.donors || []);
        setPatients(compRes.patients || []);
        setRequests(compRes.requests || []);
        setFulfillments(compRes.fulfillments || []);
        setTransactions(compRes.transactions || []);
        setInventory(compRes.inventory || []);
        setDonations(compRes.donations || []);
        setCommLogs(compRes.commLogs || []);
        setFeedback(compRes.feedback || []);
        setDemandMatrix(compRes.demandMatrix || []);
        setAiEnabled(compRes.aiSettings?.enabled ?? true);
        setAiPrompt(compRes.aiSettings?.systemPrompt ?? "");
      }

      if (accountsRes) {
        setUserAccounts(accountsRes);
      }

      if (auditRes) {
        setAuditLogs(auditRes);
      }
    } catch (err) {
      console.error("[AdminDashboard] loadData error:", err);
      toast.error("Failed to load live database records.");
    } finally {
      setLoading(false);
      if (isManual) {
        setRefreshing(false);
        toast.success("All data refreshed from database.");
      }
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Quick Action Handlers
  const handleApproveHospital = async (hospitalId: string) => {
    try {
      const res = await approveHospitalAdmin({
        data: { hospitalId, adminName: adminSession?.name || "Root Admin" },
      });
      if (res.success) {
        toast.success(res.message);
        loadData();
      } else {
        toast.error((res as any).error || "Approval failed");
      }
    } catch {
      toast.error("Error approving hospital");
    }
  };

  const handleConfirmRejectHospital = async () => {
    if (!rejectingHospital) return;
    try {
      const res = await rejectHospitalAdmin({
        data: {
          hospitalId: rejectingHospital.id,
          reason: rejectionReason || "Hospital application criteria not met",
          adminName: adminSession?.name || "Root Admin",
        },
      });
      if (res.success) {
        toast.success("Hospital application marked as Rejected");
        setRejectingHospital(null);
        setRejectionReason("");
        loadData();
      }
    } catch {
      toast.error("Error rejecting hospital");
    }
  };

  const handleConfirmSuspendHospital = async () => {
    if (!suspendingHospital) return;
    try {
      const res = await suspendHospitalAdmin({
        data: {
          hospitalId: suspendingHospital.id,
          adminName: adminSession?.name || "Root Admin",
        },
      });
      if (res.success) {
        toast.success(res.message);
        setSuspendingHospital(null);
        loadData();
      }
    } catch {
      toast.error("Error suspending hospital");
    }
  };

  const handleReactivateHospital = async (hospitalId: string) => {
    try {
      const res = await reactivateHospitalAdmin({
        data: {
          hospitalId,
          adminName: adminSession?.name || "Root Admin",
        },
      });
      if (res.success) {
        toast.success(res.message);
        loadData();
      }
    } catch {
      toast.error("Error reactivating hospital");
    }
  };

  const handleEditHospitalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHospital) return;
    try {
      const res = await updateHospitalAdminInfo({ data: editingHospital });
      if (res.success) {
        toast.success("Hospital information updated.");
        setEditingHospital(null);
        loadData();
      }
    } catch {
      toast.error("Error updating hospital info");
    }
  };

  const handleConfirmSuspendDonor = async () => {
    if (!suspendingDonor) return;
    try {
      const res = await suspendDonorAdmin({
        data: {
          donorId: suspendingDonor.id,
          adminName: adminSession?.name || "Root Admin",
        },
      });
      if (res.success) {
        toast.success(res.message);
        setSuspendingDonor(null);
        loadData();
      }
    } catch {
      toast.error("Error suspending donor");
    }
  };

  const handleReactivateDonor = async (donorId: string) => {
    try {
      const res = await reactivateDonorAdmin({
        data: {
          donorId,
          adminName: adminSession?.name || "Root Admin",
        },
      });
      if (res.success) {
        toast.success(res.message);
        loadData();
      }
    } catch {
      toast.error("Error reactivating donor");
    }
  };

  const handleEditDonorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDonor) return;
    try {
      const res = await updateDonorAdminInfo({ data: editingDonor });
      if (res.success) {
        toast.success("Donor profile updated.");
        setEditingDonor(null);
        loadData();
      }
    } catch {
      toast.error("Error updating donor profile");
    }
  };

  const handleUpdateRequestStatusSubmit = async () => {
    if (!statusChangeRequest) return;
    try {
      const isEmerg = statusChangeRequest.priority === "Emergency" || statusChangeRequest.isEmergency;
      const res = await updateBloodRequestAdminStatus({
        data: {
          requestId: statusChangeRequest.id,
          status: newRequestStatus as any,
          adminName: adminSession?.name || "Root Admin",
        },
      });
      if (res.success) {
        toast.success(`Request #${statusChangeRequest.id} status updated to ${newRequestStatus}.`);
        setStatusChangeRequest(null);
        loadData();
      }
    } catch {
      toast.error("Error updating request status");
    }
  };

  const handleAdjustStockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingStock) return;
    try {
      const res = await adjustBloodInventoryAdmin({
        data: {
          hospitalId: adjustingStock.hospitalId,
          hospitalName: adjustingStock.hospitalName,
          bloodGroup: adjustingStock.bloodGroup,
          available: Number(newStockAvailable),
          reserved: Number(newStockReserved),
          reason: stockAdjustmentReason,
          adminName: adminSession?.name || "Root Admin",
        },
      });
      if (res.success) {
        toast.success(`Stock for ${adjustingStock.hospitalName} (${adjustingStock.bloodGroup}) updated.`);
        setAdjustingStock(null);
        setStockAdjustmentReason("");
        loadData();
      }
    } catch {
      toast.error("Error adjusting inventory stock");
    }
  };

  const handleExecuteTrace = async (idToTrace?: string) => {
    const term = idToTrace || traceIdentifier;
    if (!term.trim()) {
      toast.error("Please enter a Blood Unit ID, Donation ID, Request ID, or Patient Name.");
      return;
    }
    setTraceLoading(true);
    try {
      const res = await getBloodUnitTraceability({ data: { identifier: term } });
      setTraceResult(res);
      if (!res.found) {
        toast.info("No matching records found for traceability query.");
      }
    } catch (err) {
      console.error("Trace error:", err);
      toast.error("Traceability lookup failed.");
    } finally {
      setTraceLoading(false);
    }
  };

  const handleFeedbackResponseSubmit = async () => {
    if (!selectedFeedback) return;
    try {
      const res = await respondToAdminFeedback({
        data: {
          id: selectedFeedback.id,
          status: feedbackStatusUpdate,
          adminResponse: feedbackResponseText,
          adminName: adminSession?.name || "Root Admin",
        },
      });
      if (res.success) {
        toast.success("Feedback response recorded.");
        setSelectedFeedback(null);
        setFeedbackResponseText("");
        loadData();
      }
    } catch {
      toast.error("Error responding to feedback");
    }
  };

  const handleCreateAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminName || !newAdminUsername || !newAdminEmail || !newAdminPassword) {
      toast.error("Please fill in all fields.");
      return;
    }
    try {
      const res = await createAdminAccountAction({
        data: {
          name: newAdminName,
          username: newAdminUsername,
          email: newAdminEmail,
          password: newAdminPassword,
          creatorAdminName: adminSession?.name || "Root Admin",
        },
      });
      if (res.success) {
        toast.success(`Admin account for "${newAdminName}" created.`);
        setCreatingAdmin(false);
        setNewAdminName("");
        setNewAdminUsername("");
        setNewAdminEmail("");
        setNewAdminPassword("");
        loadData();
      } else {
        toast.error(res.error || "Failed to create admin");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to create admin account");
    }
  };

  const handleDeleteAdminSubmit = async () => {
    if (!deletingAdmin) return;
    try {
      const res = await deleteAdminAccountAction({
        data: {
          adminId: deletingAdmin.id,
          executorAdminName: adminSession?.name || "Root Admin",
        },
      });
      if (res.success) {
        toast.success("Admin account deleted.");
        setDeletingAdmin(null);
        loadData();
      } else {
        toast.error(res.error || "Failed to delete admin");
      }
    } catch {
      toast.error("Error deleting admin account");
    }
  };

  const handleSaveAISettings = async () => {
    try {
      const res = await updateAISettings({ data: { enabled: aiEnabled, systemPrompt: aiPrompt } });
      if (res.success) {
        toast.success("AI Assistant configuration saved.");
      }
    } catch {
      toast.error("Failed to save AI configuration");
    }
  };

  // Sidebar Configuration
  const unreadFeedbackCount = feedback.filter((f) => f.status === "new").length;
  const pendingHospCount = hospitals.filter((h) => h.status === "Pending").length;
  const activeEmergCount = requests.filter(
    (r) => (r.priority === "Emergency" || r.priority === "Critical" || r.isEmergency) && r.status !== "Fulfilled" && r.status !== "Cancelled",
  ).length;

  const sidebarItems: SidebarItem[] = [
    { id: "overview", label: "Overview", icon: Activity },
    { id: "hospitals", label: "Hospitals", icon: Building2, badge: pendingHospCount },
    { id: "donors", label: "Donors", icon: Users },
    { id: "patients", label: "Patients", icon: HeartPulse },
    { id: "requests", label: "Blood Requests", icon: Droplets, badge: activeEmergCount },
    { id: "inventory", label: "Blood Inventory", icon: Package },
    { id: "fulfillment", label: "Fulfillment", icon: CheckCheck },
    { id: "emergency", label: "Emergency", icon: AlertTriangle, badge: activeEmergCount },
    { id: "traceability", label: "Traceability", icon: GitCommit },
    { id: "communications", label: "Communications", icon: Mail },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "feedback", label: "Feedback", icon: MessageSquare, badge: unreadFeedbackCount },
    { id: "audit_logs", label: "Audit Logs", icon: History },
    { id: "settings", label: "Admin Settings", icon: Settings },
  ];

  // Helper Badge Renderers
  const getBloodGroupBadge = (bg: string) => (
    <Badge className="bg-red-50 text-red-700 border border-red-200 font-extrabold text-xs px-2.5 py-0.5 rounded-lg shadow-2xs">
      🩸 {bg}
    </Badge>
  );

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Verified":
      case "Approved":
      case "Completed":
      case "Fulfilled":
      case "active":
      case "Available":
        return (
          <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-xs px-2.5 py-0.5 rounded-full shadow-2xs flex items-center gap-1">
            <Check className="w-3 h-3 text-emerald-600" />
            {status === "active" ? "Active" : status}
          </Badge>
        );
      case "Pending":
      case "Partially Fulfilled":
      case "Reviewing":
      case "planned":
        return (
          <Badge className="bg-amber-50 text-amber-700 border border-amber-200 font-bold text-xs px-2.5 py-0.5 rounded-full shadow-2xs flex items-center gap-1">
            <Clock className="w-3 h-3 text-amber-600" />
            {status}
          </Badge>
        );
      case "Not Fulfilled":
        return (
          <Badge className="bg-orange-50 text-orange-700 border border-orange-200 font-bold text-xs px-2.5 py-0.5 rounded-full shadow-2xs flex items-center gap-1">
            <AlertCircle className="w-3 h-3 text-orange-600" />
            Not Fulfilled
          </Badge>
        );
      case "No Longer Needed":
      case "No Longer Required":
        return (
          <Badge className="bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs px-2.5 py-0.5 rounded-full shadow-2xs flex items-center gap-1">
            <Ban className="w-3 h-3 text-slate-500" />
            No Longer Needed
          </Badge>
        );
      case "Suspended":
      case "Rejected":
      case "Cancelled":
      case "inactive":
      case "Unavailable":
        return (
          <Badge className="bg-red-50 text-red-700 border border-red-200 font-bold text-xs px-2.5 py-0.5 rounded-full shadow-2xs flex items-center gap-1">
            <Ban className="w-3 h-3 text-red-600" />
            {status}
          </Badge>
        );
      default:
        return (
          <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-bold text-xs px-2.5 py-0.5 rounded-full shadow-2xs">
            {status}
          </Badge>
        );
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center flex-col gap-4 bg-slate-50">
        <div className="w-12 h-12 rounded-full border-4 border-[#0F75BC] border-t-transparent animate-spin" />
        <p className="text-base text-slate-700 font-extrabold tracking-tight">Loading MediFind Master Administration Console...</p>
      </div>
    );
  }

  return (
    <DashboardLayout
      role="Admin"
      user={{ name: adminSession?.name || "Root Admin", email: adminSession?.email || "admin@medifind.com" }}
      sidebarItems={sidebarItems}
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      onLogout={onLogout}
    >
      <div className="space-y-8 animate-in fade-in duration-300 pb-20 max-w-7xl mx-auto">
        {/* Top Control Bar with Quick Refresh */}
        <div className="flex items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-[#0F75BC] shadow-2xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                {sidebarItems.find((s) => s.id === activeTab)?.label || "Administration"}
              </h2>
              <p className="text-xs text-slate-500 font-semibold">
                MediFind Live Central Network Control Layer
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              disabled={refreshing}
              onClick={() => loadData(true)}
              className="h-9 px-3.5 text-xs font-bold rounded-xl border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-[#0F75BC] gap-1.5 cursor-pointer shadow-2xs"
              title="Reload live database records"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-[#0F75BC]" : ""}`} />
              <span>{refreshing ? "Syncing..." : "Sync Live DB"}</span>
            </Button>
            <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-extrabold text-xs px-3 py-1 rounded-full shadow-2xs hidden sm:inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              LIVE REAL-TIME
            </Badge>
          </div>
        </div>

        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {/* 1. OVERVIEW DASHBOARD TAB */}
        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {activeTab === "overview" && (
          <div className="space-y-8">
            {/* Hero Banner */}
            <div className="relative rounded-[2.25rem] bg-gradient-to-br from-[#0F75BC] via-[#1282cb] to-[#0A5A91] text-white p-8 md:p-10 overflow-hidden shadow-xl border border-blue-400/20">
              <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="flex-1 min-w-0">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-white/15 backdrop-blur-md rounded-full text-white font-bold text-xs mb-3 border border-white/20">
                    <Shield className="w-3.5 h-3.5" />
                    <span>MediFind Network Administration Console</span>
                  </div>
                  <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight drop-shadow-xs">
                    Blood Bank Network Control Center
                  </h1>
                  <p className="text-blue-100 text-sm md:text-base font-medium max-w-2xl mt-2 leading-relaxed">
                    Real-time monitoring and administrative governance for hospitals, registered donors, blood stock inventory, emergency allocations, and transfusion fulfillments.
                  </p>
                </div>

                <div className="flex items-center gap-3 self-stretch md:self-auto">
                  <Button
                    onClick={() => {
                      setActiveTab("traceability");
                    }}
                    className="bg-white text-[#0F75BC] hover:bg-blue-50 font-extrabold text-xs h-11 px-5 rounded-xl shadow-md gap-2 cursor-pointer transition-transform active:scale-95"
                  >
                    <GitCommit className="w-4 h-4" />
                    <span>Trace Blood Unit</span>
                  </Button>
                  <Button
                    onClick={() => {
                      setActiveTab("requests");
                      setRequestSubtab("emergency");
                    }}
                    className="bg-red-500 hover:bg-red-600 text-white font-extrabold text-xs h-11 px-5 rounded-xl shadow-md gap-2 cursor-pointer transition-transform active:scale-95"
                  >
                    <AlertTriangle className="w-4 h-4" />
                    <span>Emergency Queue</span>
                  </Button>
                </div>
              </div>
            </div>

            {/* 13 Live Statistics Cards */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                  <Activity className="w-5 h-5 text-[#0F75BC]" />
                  <span>Real-Time Network Statistics</span>
                </h3>
                <span className="text-xs font-semibold text-slate-500">Click any card to inspect management section</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-4">
                {/* 1. Total Hospitals */}
                <Card
                  onClick={() => {
                    setActiveTab("hospitals");
                    setHospitalSubtab("all");
                  }}
                  className="shadow-sm border-slate-200/80 rounded-2xl bg-white hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group"
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Hospitals</span>
                      <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0F75BC] flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Building2 className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-2xl font-extrabold text-slate-900">{stats.totalHospitals ?? hospitals.length}</h4>
                      <p className="text-[11px] font-semibold text-slate-400 mt-0.5">Network health facilities</p>
                    </div>
                  </CardContent>
                </Card>

                {/* 2. Verified Hospitals */}
                <Card
                  onClick={() => {
                    setActiveTab("hospitals");
                    setHospitalSubtab("verified");
                  }}
                  className="shadow-sm border-slate-200/80 rounded-2xl bg-white hover:border-emerald-300 hover:shadow-md transition-all cursor-pointer group"
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Verified Hospitals</span>
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-2xl font-extrabold text-emerald-600">{stats.verifiedHospitals ?? 0}</h4>
                      <p className="text-[11px] font-semibold text-emerald-600 mt-0.5">Approved for requests</p>
                    </div>
                  </CardContent>
                </Card>

                {/* 3. Pending Hospital Approvals */}
                <Card
                  onClick={() => {
                    setActiveTab("hospitals");
                    setHospitalSubtab("pending");
                  }}
                  className="shadow-sm border-slate-200/80 rounded-2xl bg-white hover:border-amber-300 hover:shadow-md transition-all cursor-pointer group"
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Pending Approvals</span>
                      <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Clock className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-2xl font-extrabold text-amber-600">{stats.pendingApprovals ?? 0}</h4>
                      <p className="text-[11px] font-semibold text-amber-600 mt-0.5">Require verification</p>
                    </div>
                  </CardContent>
                </Card>

                {/* 4. Total Registered Donors */}
                <Card
                  onClick={() => {
                    setActiveTab("donors");
                    setDonorSubtab("all");
                  }}
                  className="shadow-sm border-slate-200/80 rounded-2xl bg-white hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group"
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Registered Donors</span>
                      <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0F75BC] flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Users className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-2xl font-extrabold text-slate-900">{stats.totalDonors ?? donors.length}</h4>
                      <p className="text-[11px] font-semibold text-slate-400 mt-0.5">Registered donor profiles</p>
                    </div>
                  </CardContent>
                </Card>

                {/* 5. Active Donors */}
                <Card
                  onClick={() => {
                    setActiveTab("donors");
                    setDonorSubtab("active");
                  }}
                  className="shadow-sm border-slate-200/80 rounded-2xl bg-white hover:border-emerald-300 hover:shadow-md transition-all cursor-pointer group"
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Active Donors</span>
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <UserCheck className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-2xl font-extrabold text-emerald-600">{stats.activeDonors ?? 0}</h4>
                      <p className="text-[11px] font-semibold text-emerald-600 mt-0.5">Units {">"} 0 ready</p>
                    </div>
                  </CardContent>
                </Card>

                {/* 6. Total Patients */}
                <Card
                  onClick={() => {
                    setActiveTab("patients");
                    setPatientSubtab("records");
                  }}
                  className="shadow-sm border-slate-200/80 rounded-2xl bg-white hover:border-purple-300 hover:shadow-md transition-all cursor-pointer group"
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Patients</span>
                      <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <HeartPulse className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-2xl font-extrabold text-purple-600">{stats.totalPatients ?? patients.length}</h4>
                      <p className="text-[11px] font-semibold text-purple-600 mt-0.5">Unique patient cases</p>
                    </div>
                  </CardContent>
                </Card>

                {/* 7. Active Blood Requests */}
                <Card
                  onClick={() => {
                    setActiveTab("requests");
                    setRequestSubtab("active");
                  }}
                  className="shadow-sm border-slate-200/80 rounded-2xl bg-white hover:border-sky-300 hover:shadow-md transition-all cursor-pointer group"
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Active Requests</span>
                      <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Droplets className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-2xl font-extrabold text-sky-600">{stats.activeBloodRequests ?? 0}</h4>
                      <p className="text-[11px] font-semibold text-sky-600 mt-0.5">In progress / coordination</p>
                    </div>
                  </CardContent>
                </Card>

                {/* 8. Emergency Requests */}
                <Card
                  onClick={() => {
                    setActiveTab("requests");
                    setRequestSubtab("emergency");
                  }}
                  className="shadow-sm border-slate-200/80 rounded-2xl bg-white hover:border-red-300 hover:shadow-md transition-all cursor-pointer group"
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-red-500">Emergency Requests</span>
                      <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center group-hover:scale-110 transition-transform animate-pulse">
                        <AlertTriangle className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-2xl font-extrabold text-red-600">{stats.emergencyBloodRequests ?? 0}</h4>
                      <p className="text-[11px] font-semibold text-red-500 mt-0.5">Critical priority cases</p>
                    </div>
                  </CardContent>
                </Card>

                {/* 9. Partially Fulfilled Requests */}
                <Card
                  onClick={() => {
                    setActiveTab("requests");
                    setRequestSubtab("all");
                  }}
                  className="shadow-sm border-slate-200/80 rounded-2xl bg-white hover:border-amber-300 hover:shadow-md transition-all cursor-pointer group"
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Partial Fulfillments</span>
                      <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Layers className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-2xl font-extrabold text-amber-600">{stats.partiallyFulfilledRequests ?? 0}</h4>
                      <p className="text-[11px] font-semibold text-amber-600 mt-0.5">Some units delivered</p>
                    </div>
                  </CardContent>
                </Card>

                {/* 10. Fully Fulfilled Requests */}
                <Card
                  onClick={() => {
                    setActiveTab("requests");
                    setRequestSubtab("fulfilled");
                  }}
                  className="shadow-sm border-slate-200/80 rounded-2xl bg-white hover:border-emerald-300 hover:shadow-md transition-all cursor-pointer group"
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Fulfilled Requests</span>
                      <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <CheckCheck className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-2xl font-extrabold text-emerald-600">{stats.fullyFulfilledRequests ?? 0}</h4>
                      <p className="text-[11px] font-semibold text-emerald-600 mt-0.5">100% completed transfusions</p>
                    </div>
                  </CardContent>
                </Card>

                {/* 11. Total Available Blood Units */}
                <Card
                  onClick={() => {
                    setActiveTab("inventory");
                    setInventorySubtab("stock");
                  }}
                  className="shadow-sm border-slate-200/80 rounded-2xl bg-white hover:border-purple-300 hover:shadow-md transition-all cursor-pointer group"
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Units Available</span>
                      <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Package className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-2xl font-extrabold text-purple-600">{stats.totalUnitsAvailable ?? 0}</h4>
                      <p className="text-[11px] font-semibold text-purple-600 mt-0.5">In hospital blood banks</p>
                    </div>
                  </CardContent>
                </Card>

                {/* 12. Blood Units Received */}
                <Card
                  onClick={() => {
                    setActiveTab("fulfillment");
                    setFulfillmentSubtab("all");
                  }}
                  className="shadow-sm border-slate-200/80 rounded-2xl bg-white hover:border-indigo-300 hover:shadow-md transition-all cursor-pointer group"
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Units Received</span>
                      <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Send className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-2xl font-extrabold text-indigo-600">{stats.bloodUnitsReceived ?? 0}</h4>
                      <p className="text-[11px] font-semibold text-indigo-600 mt-0.5">Units received by patients</p>
                    </div>
                  </CardContent>
                </Card>

                {/* 13. Blood Units Fulfilled */}
                <Card
                  onClick={() => {
                    setActiveTab("fulfillment");
                    setFulfillmentSubtab("completed");
                  }}
                  className="shadow-sm border-slate-200/80 rounded-2xl bg-white hover:border-rose-300 hover:shadow-md transition-all cursor-pointer group"
                >
                  <CardContent className="p-5 flex flex-col justify-between h-full">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Units Fulfilled</span>
                      <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <HeartPulse className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="mt-3">
                      <h4 className="text-2xl font-extrabold text-rose-600">{stats.bloodUnitsFulfilled ?? 0}</h4>
                      <p className="text-[11px] font-semibold text-rose-600 mt-0.5">Successfully transfused</p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Quick Actions & Recent Live Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Quick Jump Modules */}
              <Card className="shadow-sm border-slate-200/80 rounded-2xl bg-white p-6 space-y-4">
                <h4 className="font-extrabold text-base text-slate-900 tracking-tight flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Administrative Control Modules</span>
                </h4>
                <div className="space-y-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("hospitals");
                      setHospitalSubtab("pending");
                    }}
                    className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-[#0F75BC] font-bold transition-colors cursor-pointer border border-slate-100"
                  >
                    <span className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-[#0F75BC]" />
                      Review Hospital Approvals
                    </span>
                    <Badge className="bg-amber-100 text-amber-800 font-extrabold">{pendingHospCount}</Badge>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("requests");
                      setRequestSubtab("emergency");
                    }}
                    className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-red-50 text-slate-700 hover:text-red-600 font-bold transition-colors cursor-pointer border border-slate-100"
                  >
                    <span className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-500" />
                      Emergency Blood Dispatch
                    </span>
                    <Badge className="bg-red-100 text-red-800 font-extrabold">{activeEmergCount}</Badge>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("traceability");
                    }}
                    className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 font-bold transition-colors cursor-pointer border border-slate-100"
                  >
                    <span className="flex items-center gap-2">
                      <GitCommit className="w-4 h-4 text-emerald-600" />
                      Trace Blood Lineage
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("analytics");
                      setAnalyticsSubtab("demand");
                    }}
                    className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-purple-50 text-slate-700 hover:text-purple-700 font-bold transition-colors cursor-pointer border border-slate-100"
                  >
                    <span className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-purple-600" />
                      Demand vs Availability Matrix
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("audit_logs");
                    }}
                    className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold transition-colors cursor-pointer border border-slate-100"
                  >
                    <span className="flex items-center gap-2">
                      <History className="w-4 h-4 text-slate-600" />
                      System Audit Log Records
                    </span>
                    <Badge variant="outline" className="text-[10px]">{auditLogs.length}</Badge>
                  </button>
                </div>
              </Card>

              {/* Recent Audit Timeline */}
              <Card className="lg:col-span-2 shadow-sm border-slate-200/80 rounded-2xl bg-white p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-base text-slate-900 tracking-tight flex items-center gap-2">
                    <History className="w-4 h-4 text-[#0F75BC]" />
                    <span>Recent Administrative Audit Trail</span>
                  </h4>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setActiveTab("audit_logs")}
                    className="text-xs font-bold text-[#0F75BC] h-7 px-2 hover:bg-blue-50"
                  >
                    View All ({auditLogs.length}) →
                  </Button>
                </div>

                <div className="divide-y divide-slate-100 max-h-[300px] overflow-y-auto pr-1 space-y-2">
                  {auditLogs.slice(0, 5).map((log) => (
                    <div key={log.id} className="pt-2.5 first:pt-0 flex items-start gap-3 text-xs">
                      <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#0F75BC] flex items-center justify-center shrink-0 mt-0.5">
                        <Shield className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-slate-900">{log.action}</span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {new Date(log.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                        <p className="text-slate-600 font-medium truncate mt-0.5">{log.details}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          By: <span className="font-semibold text-slate-700">{log.adminName}</span> • Target: <span className="font-semibold text-[#0F75BC]">{log.targetName}</span>
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {/* 2. HOSPITALS MANAGEMENT TAB */}
        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {activeTab === "hospitals" && (
          <div className="space-y-6">
            {/* Header & Subtabs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">Hospital Approvals & Governance</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Approve, reject, suspend, or reactivate healthcare facilities across the network.
                </p>
              </div>

              {/* Subtabs */}
              <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold self-start sm:self-auto">
                {[
                  { id: "all", label: `All (${hospitals.length})` },
                  { id: "pending", label: `Pending (${hospitals.filter((h) => h.status === "Pending").length})` },
                  { id: "verified", label: `Verified (${hospitals.filter((h) => h.status === "Verified" || h.status === "Approved").length})` },
                  { id: "suspended", label: `Suspended / Rejected` },
                ].map((st) => (
                  <button
                    type="button"
                    key={st.id}
                    onClick={() => setHospitalSubtab(st.id as any)}
                    className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                      hospitalSubtab === st.id ? "bg-[#0F75BC] text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  type="text"
                  placeholder="Search hospital name, email, phone, city..."
                  value={hospitalSearch}
                  onChange={(e) => setHospitalSearch(e.target.value)}
                  className="pl-9 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold"
                />
              </div>

              {hospitalSearch && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setHospitalSearch("")}
                  className="text-xs font-bold text-slate-500 h-9 px-2"
                >
                  Clear Search
                </Button>
              )}
            </div>

            {/* Hospitals Table */}
            <Card className="shadow-sm border-slate-200 rounded-2xl bg-white overflow-hidden">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[900px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold tracking-wider text-[11px]">
                      <tr>
                        <th className="px-4 py-3.5">Hospital Name & ID</th>
                        <th className="px-4 py-3.5">Contact Details</th>
                        <th className="px-4 py-3.5">Location</th>
                        <th className="px-4 py-3.5">Registration Date</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-4 py-3.5 text-right">Administrative Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {hospitals
                        .filter((h) => {
                          const q = hospitalSearch.toLowerCase().trim();
                          const matchesQ =
                            !q ||
                            (h.name || "").toLowerCase().includes(q) ||
                            (h.email || "").toLowerCase().includes(q) ||
                            (h.phone || "").toLowerCase().includes(q) ||
                            (h.city || "").toLowerCase().includes(q) ||
                            (h.id || "").toLowerCase().includes(q);

                          if (hospitalSubtab === "pending") return matchesQ && h.status === "Pending";
                          if (hospitalSubtab === "verified") return matchesQ && (h.status === "Verified" || h.status === "Approved");
                          if (hospitalSubtab === "suspended") return matchesQ && (h.status === "Suspended" || h.status === "Rejected");
                          return matchesQ;
                        })
                        .map((hosp) => (
                          <tr key={hosp.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-4 py-3.5 align-middle">
                              <p className="font-extrabold text-slate-900 text-sm">{hosp.name}</p>
                              <p className="font-mono text-slate-400 text-[10px] mt-0.5">ID: {hosp.id}</p>
                            </td>

                            <td className="px-4 py-3.5 align-middle space-y-0.5">
                              <p className="font-semibold text-slate-800">{hosp.email || "No email"}</p>
                              <p className="text-slate-500 font-mono text-[11px]">{hosp.phone || "No phone"}</p>
                            </td>

                            <td className="px-4 py-3.5 align-middle">
                              <p className="font-semibold text-slate-800">{hosp.city || "Hyderabad"}</p>
                              <p className="text-slate-400 text-[11px]">{hosp.state || "Telangana"}</p>
                            </td>

                            <td className="px-4 py-3.5 align-middle font-mono text-slate-500">
                              {hosp.createdAt || hosp.registeredAt
                                ? new Date(hosp.createdAt || hosp.registeredAt).toLocaleDateString()
                                : "Active Network"}
                            </td>

                            <td className="px-4 py-3.5 align-middle">
                              {getStatusBadge(hosp.status || "Verified")}
                            </td>

                            <td className="px-4 py-3.5 align-middle text-right space-x-1.5 whitespace-nowrap">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedHospital(hosp)}
                                className="h-7 px-2.5 text-xs font-bold border-slate-200 text-[#0F75BC] hover:bg-blue-50"
                              >
                                <Eye className="w-3.5 h-3.5 mr-1" />
                                View
                              </Button>

                              {hosp.status === "Pending" && (
                                <>
                                  <Button
                                    size="sm"
                                    onClick={() => handleApproveHospital(hosp.id)}
                                    className="h-7 px-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                                  >
                                    <Check className="w-3.5 h-3.5 mr-1" />
                                    Approve
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setRejectingHospital(hosp)}
                                    className="h-7 px-2.5 text-xs font-bold border-red-200 text-red-600 hover:bg-red-50"
                                  >
                                    <X className="w-3.5 h-3.5 mr-1" />
                                    Reject
                                  </Button>
                                </>
                              )}

                              {(hosp.status === "Verified" || hosp.status === "Approved") && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setSuspendingHospital(hosp)}
                                  className="h-7 px-2.5 text-xs font-bold border-red-200 text-red-600 hover:bg-red-50"
                                >
                                  <Ban className="w-3.5 h-3.5 mr-1" />
                                  Suspend
                                </Button>
                              )}

                              {(hosp.status === "Suspended" || hosp.status === "Rejected") && (
                                <Button
                                  size="sm"
                                  onClick={() => handleReactivateHospital(hosp.id)}
                                  className="h-7 px-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                                >
                                  <Check className="w-3.5 h-3.5 mr-1" />
                                  Reactivate
                                </Button>
                              )}

                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setEditingHospital(hosp)}
                                className="h-7 px-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {/* 3. DONOR MANAGEMENT TAB */}
        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {activeTab === "donors" && (
          <div className="space-y-6">
            {/* Header & Subtabs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">Donor Directory & Lifecycle Governance</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Manage registered blood donors, availability units, historical donation records, and account statuses.
                </p>
              </div>

              {/* Subtabs */}
              <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold self-start sm:self-auto">
                {[
                  { id: "active", label: `Active Donors (${donors.filter((d) => (Number(d.availableUnits !== undefined ? d.availableUnits : (d.available ? 1 : 0))) > 0 && d.status !== "Suspended" && d.status !== "inactive" && !d.deleted).length})` },
                  { id: "all", label: `All Donors (${donors.length})` },
                  { id: "history", label: `Donor History / Fulfilled` },
                ].map((st) => (
                  <button
                    type="button"
                    key={st.id}
                    onClick={() => setDonorSubtab(st.id as any)}
                    className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                      donorSubtab === st.id ? "bg-[#0F75BC] text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  type="text"
                  placeholder="Search donor name, ID, phone, email, hospital..."
                  value={donorSearch}
                  onChange={(e) => setDonorSearch(e.target.value)}
                  className="pl-9 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold"
                />
              </div>

              <div className="flex items-center gap-2.5">
                <select
                  value={donorBloodGroupFilter}
                  onChange={(e) => setDonorBloodGroupFilter(e.target.value)}
                  className="h-10 px-3 text-xs font-bold rounded-xl bg-slate-50 border border-slate-200 text-slate-700 outline-none"
                >
                  <option value="All">All Blood Groups</option>
                  {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>

                {donorSearch || donorBloodGroupFilter !== "All" ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setDonorSearch("");
                      setDonorBloodGroupFilter("All");
                    }}
                    className="text-xs font-bold text-slate-500 h-9 px-2"
                  >
                    Clear
                  </Button>
                ) : null}
              </div>
            </div>

            {/* Donors Table */}
            <Card className="shadow-sm border-slate-200 rounded-2xl bg-white overflow-hidden">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[950px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold tracking-wider text-[11px]">
                      <tr>
                        <th className="px-4 py-3.5">Donor Name & ID</th>
                        <th className="px-4 py-3.5">Blood Group</th>
                        <th className="px-4 py-3.5">Age / Gender</th>
                        <th className="px-4 py-3.5">Contact Details</th>
                        <th className="px-4 py-3.5">Preferred Hospital</th>
                        <th className="px-4 py-3.5">Available Units</th>
                        <th className="px-4 py-3.5">Availability</th>
                        <th className="px-4 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {donors
                        .filter((d) => {
                          const q = donorSearch.toLowerCase().trim();
                          const matchesQ =
                            !q ||
                            (d.name || "").toLowerCase().includes(q) ||
                            (d.id || "").toLowerCase().includes(q) ||
                            (d.phone || "").toLowerCase().includes(q) ||
                            (d.email || "").toLowerCase().includes(q) ||
                            (d.preferredHospitalName || "").toLowerCase().includes(q);

                          const matchesBg = donorBloodGroupFilter === "All" || d.bloodGroup === donorBloodGroupFilter;

                          const availUnits = d.availableUnits !== undefined ? Number(d.availableUnits) : (d.available ? 1 : 0);
                          const isZeroUnits = availUnits <= 0 || d.status === "inactive" || d.available === false || d.deleted;
                          if (donorSubtab === "active") return matchesQ && matchesBg && !isZeroUnits && d.status !== "Suspended" && !d.deleted;
                          if (donorSubtab === "history") return matchesQ && matchesBg && (isZeroUnits || d.status === "Suspended" || d.deleted);
                          return matchesQ && matchesBg;
                        })
                        .map((donor) => {
                          const availUnits = donor.availableUnits !== undefined ? donor.availableUnits : (donor.available ? 1 : 0);
                          return (
                            <tr key={donor.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="px-4 py-3.5 align-middle">
                                <p className="font-extrabold text-slate-900 text-sm">{donor.name}</p>
                                <p className="font-mono text-slate-400 text-[10px] mt-0.5">ID: {donor.id}</p>
                              </td>

                              <td className="px-4 py-3.5 align-middle">
                                {getBloodGroupBadge(donor.bloodGroup)}
                              </td>

                              <td className="px-4 py-3.5 align-middle text-slate-700 font-semibold">
                                {donor.age ? `${donor.age} yrs` : "—"} {donor.gender ? `(${donor.gender})` : ""}
                              </td>

                              <td className="px-4 py-3.5 align-middle space-y-0.5">
                                <p className="font-mono text-slate-800 font-semibold">{donor.phone || "—"}</p>
                                <p className="text-slate-500 text-[11px] truncate max-w-[150px]">{donor.email || "—"}</p>
                              </td>

                              <td className="px-4 py-3.5 align-middle font-semibold text-slate-800">
                                {donor.preferredHospitalName || "Any Nearest Hospital"}
                              </td>

                              <td className="px-4 py-3.5 align-middle">
                                <Badge
                                  className={`text-xs font-black px-2.5 py-0.5 ${
                                    availUnits > 0
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      : "bg-slate-100 text-slate-600 border-slate-200"
                                  }`}
                                >
                                  {availUnits} {availUnits === 1 ? "Unit" : "Units"}
                                </Badge>
                              </td>

                              <td className="px-4 py-3.5 align-middle">
                                {getStatusBadge(donor.status === "Suspended" ? "Suspended" : availUnits > 0 ? "Available" : "Fulfilled")}
                              </td>

                              <td className="px-4 py-3.5 align-middle text-right space-x-1.5 whitespace-nowrap">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setSelectedDonor(donor)}
                                  className="h-7 px-2.5 text-xs font-bold border-slate-200 text-[#0F75BC] hover:bg-blue-50"
                                >
                                  <Eye className="w-3.5 h-3.5 mr-1" />
                                  Details
                                </Button>

                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setTraceIdentifier(donor.name || donor.id);
                                    setActiveTab("traceability");
                                    handleExecuteTrace(donor.name || donor.id);
                                  }}
                                  className="h-7 px-2.5 text-xs font-bold border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                >
                                  <GitCommit className="w-3.5 h-3.5 mr-1" />
                                  Trace
                                </Button>

                                {donor.status !== "Suspended" ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setSuspendingDonor(donor)}
                                    className="h-7 px-2.5 text-xs font-bold border-red-200 text-red-600 hover:bg-red-50"
                                  >
                                    <Ban className="w-3.5 h-3.5 mr-1" />
                                    Suspend
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    onClick={() => handleReactivateDonor(donor.id)}
                                    className="h-7 px-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                                  >
                                    <Check className="w-3.5 h-3.5 mr-1" />
                                    Reactivate
                                  </Button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {/* 4. PATIENT BLOOD REQUIREMENTS & TRANSFUSION RECORDS TAB */}
        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {activeTab === "patients" && (
          <div className="space-y-6">
            {/* Header & Subtabs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">Patient Blood Requirements & Transfusions</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Comprehensive registry of patient cases, units required vs received, fulfillment statuses, and clinical details.
                </p>
              </div>

              {/* Subtabs */}
              <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold self-start sm:self-auto">
                {[
                  { id: "records", label: `Patient Records (${patients.length})` },
                  { id: "active", label: `Active Requirements (${patients.filter((p) => p.fulfillmentStatus !== "Fulfilled" && p.fulfillmentStatus !== "Cancelled" && p.fulfillmentStatus !== "No Longer Required").length})` },
                  { id: "fulfilled", label: `Fulfilled Requirements (${patients.filter((p) => p.fulfillmentStatus === "Fulfilled").length})` },
                ].map((st) => (
                  <button
                    type="button"
                    key={st.id}
                    onClick={() => setPatientSubtab(st.id as any)}
                    className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                      patientSubtab === st.id ? "bg-[#0F75BC] text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  type="text"
                  placeholder="Search patient name, ID, hospital, reason..."
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  className="pl-9 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={patientBloodGroupFilter}
                  onChange={(e) => setPatientBloodGroupFilter(e.target.value)}
                  className="h-10 px-3 text-xs font-bold rounded-xl bg-slate-50 border border-slate-200 text-slate-700 outline-none"
                >
                  <option value="All">All Blood Groups</option>
                  {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>

                <select
                  value={patientStatusFilter}
                  onChange={(e) => setPatientStatusFilter(e.target.value)}
                  className="h-10 px-3 text-xs font-bold rounded-xl bg-slate-50 border border-slate-200 text-slate-700 outline-none"
                >
                  <option value="All">All Fulfillment Statuses</option>
                  <option value="Not Fulfilled">Not Fulfilled</option>
                  <option value="Partially Fulfilled">Partially Fulfilled</option>
                  <option value="Fulfilled">Fulfilled</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="No Longer Required">No Longer Required</option>
                </select>

                {patientSearch || patientBloodGroupFilter !== "All" || patientStatusFilter !== "All" ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setPatientSearch("");
                      setPatientBloodGroupFilter("All");
                      setPatientStatusFilter("All");
                    }}
                    className="text-xs font-bold text-slate-500 h-9 px-2"
                  >
                    Clear
                  </Button>
                ) : null}
              </div>
            </div>

            {/* Patients Table */}
            <Card className="shadow-sm border-slate-200 rounded-2xl bg-white overflow-hidden">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[1000px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold tracking-wider text-[11px]">
                      <tr>
                        <th className="px-4 py-3.5">Patient Name & ID</th>
                        <th className="px-4 py-3.5">Age / Gender</th>
                        <th className="px-4 py-3.5">Blood Group</th>
                        <th className="px-4 py-3.5">Units (Req / Rec / Rem)</th>
                        <th className="px-4 py-3.5">Requesting Hospital</th>
                        <th className="px-4 py-3.5">Priority</th>
                        <th className="px-4 py-3.5">Fulfillment Status</th>
                        <th className="px-4 py-3.5">Required By</th>
                        <th className="px-4 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {patients
                        .filter((p) => {
                          const q = patientSearch.toLowerCase().trim();
                          const matchesQ =
                            !q ||
                            (p.patientName || "").toLowerCase().includes(q) ||
                            (p.id || "").toLowerCase().includes(q) ||
                            (p.requestingHospital || "").toLowerCase().includes(q) ||
                            (p.reason || "").toLowerCase().includes(q);

                          const matchesBg = patientBloodGroupFilter === "All" || p.bloodGroup === patientBloodGroupFilter;
                          const matchesStatus = patientStatusFilter === "All" || p.fulfillmentStatus === patientStatusFilter;

                          if (patientSubtab === "active") {
                            return matchesQ && matchesBg && matchesStatus && p.fulfillmentStatus !== "Fulfilled" && p.fulfillmentStatus !== "Cancelled" && p.fulfillmentStatus !== "No Longer Required";
                          }
                          if (patientSubtab === "fulfilled") {
                            return matchesQ && matchesBg && matchesStatus && p.fulfillmentStatus === "Fulfilled";
                          }
                          return matchesQ && matchesBg && matchesStatus;
                        })
                        .map((pat) => {
                          return (
                            <tr key={pat.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="px-4 py-3.5 align-middle">
                                <p className="font-extrabold text-slate-900 text-sm">{pat.patientName}</p>
                                <p className="font-mono text-slate-400 text-[10px] mt-0.5">ID: {pat.id}</p>
                              </td>
                              <td className="px-4 py-3.5 align-middle text-slate-700 font-medium">
                                {pat.patientAge ? `${pat.patientAge} yrs` : "—"} / {pat.patientGender || "—"}
                              </td>
                              <td className="px-4 py-3.5 align-middle">
                                {getBloodGroupBadge(pat.bloodGroup)}
                              </td>
                              <td className="px-4 py-3.5 align-middle font-bold">
                                <div className="flex items-center gap-1.5 text-xs">
                                  <span className="text-slate-900">{pat.unitsRequired} Req</span>
                                  <span className="text-slate-400">/</span>
                                  <span className="text-emerald-600">{pat.unitsReceived} Rec</span>
                                  <span className="text-slate-400">/</span>
                                  <span className="text-amber-600">{pat.unitsRemaining} Rem</span>
                                </div>
                              </td>
                              <td className="px-4 py-3.5 align-middle">
                                <p className="font-semibold text-slate-800">{pat.requestingHospital}</p>
                                <p className="text-slate-400 text-[10px]">{pat.address}</p>
                              </td>
                              <td className="px-4 py-3.5 align-middle">
                                {pat.isEmergency ? (
                                  <Badge className="bg-red-50 text-red-600 border border-red-200 font-extrabold text-xs px-2.5 py-0.5 rounded-full animate-pulse shadow-2xs">
                                    EMERGENCY
                                  </Badge>
                                ) : (
                                  <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-bold text-xs px-2.5 py-0.5 rounded-full shadow-2xs">
                                    {pat.priority || "Normal"}
                                  </Badge>
                                )}
                              </td>
                              <td className="px-4 py-3.5 align-middle">
                                {getStatusBadge(pat.fulfillmentStatus)}
                              </td>
                              <td className="px-4 py-3.5 align-middle font-mono text-slate-600 text-[11px]">
                                {pat.requiredBy || "Immediate"}
                              </td>
                              <td className="px-4 py-3.5 align-middle text-right space-x-1.5 whitespace-nowrap">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setSelectedPatient(pat)}
                                  className="h-7 px-2.5 text-xs font-bold border-slate-200 text-[#0F75BC] hover:bg-blue-50"
                                >
                                  <Eye className="w-3.5 h-3.5 mr-1" />
                                  View Details
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setTraceIdentifier(pat.id);
                                    setActiveTab("traceability");
                                    handleExecuteTrace(pat.id);
                                  }}
                                  className="h-7 px-2.5 text-xs font-bold border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                >
                                  <GitCommit className="w-3.5 h-3.5 mr-1" />
                                  Trace
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {/* 5. PATIENT BLOOD REQUESTS & MULTI-HOSPITAL COORDINATION TAB */}
        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {activeTab === "requests" && (
          <div className="space-y-6">
            {/* Header & Subtabs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">Patient Blood Requests & Multi-Hospital Dispatch</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Monitor patient requirements, multi-hospital allocations, emergency alerts, and fulfillment statuses.
                </p>
              </div>

              {/* Subtabs */}
              <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold self-start sm:self-auto overflow-x-auto">
                {[
                  { id: "all", label: `All Requests (${requests.length})` },
                  { id: "active", label: `Active (${requests.filter((r) => r.status === "Active" || r.status === "Pending" || r.status === "Partially Fulfilled").length})` },
                  { id: "emergency", label: `Emergency (${requests.filter((r) => (r.priority === "Emergency" || r.priority === "Critical" || r.isEmergency) && r.status !== "Fulfilled").length})` },
                  { id: "partially_fulfilled", label: `Partially Fulfilled (${requests.filter((r) => r.status === "Partially Fulfilled" || ((Number(r.unitsReceived) || 0) > 0 && (Number(r.unitsReceived) || 0) < (Number(r.unitsRequired) || 1))).length})` },
                  { id: "fulfilled", label: `Fulfilled (${requests.filter((r) => r.status === "Fulfilled" || (Number(r.unitsReceived) || 0) >= (Number(r.unitsRequired) || 1)).length})` },
                  { id: "cancelled", label: `Cancelled (${requests.filter((r) => r.status === "Cancelled").length})` },
                ].map((st) => (
                  <button
                    type="button"
                    key={st.id}
                    onClick={() => setRequestSubtab(st.id as any)}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      requestSubtab === st.id ? "bg-[#0F75BC] text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  type="text"
                  placeholder="Search patient name, ID, hospital, reason..."
                  value={requestSearch}
                  onChange={(e) => setRequestSearch(e.target.value)}
                  className="pl-9 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={requestBloodGroupFilter}
                  onChange={(e) => setRequestBloodGroupFilter(e.target.value)}
                  className="h-10 px-3 text-xs font-bold rounded-xl bg-slate-50 border border-slate-200 text-slate-700 outline-none"
                >
                  <option value="All">All Blood Groups</option>
                  {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>

                <select
                  value={requestEmergencyFilter}
                  onChange={(e) => setRequestEmergencyFilter(e.target.value)}
                  className="h-10 px-3 text-xs font-bold rounded-xl bg-slate-50 border border-slate-200 text-slate-700 outline-none"
                >
                  <option value="All">All Priorities</option>
                  <option value="Emergency">Emergency Only</option>
                  <option value="Normal">Normal Priority</option>
                </select>

                {requestSearch || requestBloodGroupFilter !== "All" || requestEmergencyFilter !== "All" ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setRequestSearch("");
                      setRequestBloodGroupFilter("All");
                      setRequestEmergencyFilter("All");
                    }}
                    className="text-xs font-bold text-slate-500 h-9 px-2"
                  >
                    Clear
                  </Button>
                ) : null}
              </div>
            </div>

            {/* Requests Table */}
            <Card className="shadow-sm border-slate-200 rounded-2xl bg-white overflow-hidden">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[1050px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold tracking-wider text-[11px]">
                      <tr>
                        <th className="px-4 py-3.5">Request ID & Patient</th>
                        <th className="px-4 py-3.5">Blood Group</th>
                        <th className="px-4 py-3.5">Units (Req / Rec / Rem)</th>
                        <th className="px-4 py-3.5">Requesting Hospital</th>
                        <th className="px-4 py-3.5">Priority / Urgency</th>
                        <th className="px-4 py-3.5">Multi-Hospital Dispatches</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-4 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {requests
                        .filter((req) => {
                          const q = requestSearch.toLowerCase().trim();
                          const matchesQ =
                            !q ||
                            (req.id || "").toLowerCase().includes(q) ||
                            (req.patientName || "").toLowerCase().includes(q) ||
                            (req.patientRef || "").toLowerCase().includes(q) ||
                            (req.hospitalName || "").toLowerCase().includes(q) ||
                            (req.requestingHospitalName || "").toLowerCase().includes(q) ||
                            (req.reason || "").toLowerCase().includes(q);

                          const matchesBg = requestBloodGroupFilter === "All" || req.bloodGroup === requestBloodGroupFilter;
                          const isEmerg = req.priority === "Emergency" || req.priority === "Critical" || req.isEmergency;
                          const matchesEmerg =
                            requestEmergencyFilter === "All" ||
                            (requestEmergencyFilter === "Emergency" && isEmerg) ||
                            (requestEmergencyFilter === "Normal" && !isEmerg);

                          if (requestSubtab === "active") return matchesQ && matchesBg && matchesEmerg && req.status !== "Fulfilled" && req.status !== "Cancelled";
                          if (requestSubtab === "emergency") return matchesQ && matchesBg && isEmerg && req.status !== "Fulfilled" && req.status !== "Cancelled";
                          if (requestSubtab === "partially_fulfilled") return matchesQ && matchesBg && matchesEmerg && (req.status === "Partially Fulfilled" || ((Number(req.unitsReceived) || 0) > 0 && (Number(req.unitsReceived) || 0) < (Number(req.unitsRequired) || 1)));
                          if (requestSubtab === "fulfilled") return matchesQ && matchesBg && (req.status === "Fulfilled" || (Number(req.unitsReceived) || 0) >= (Number(req.unitsRequired) || 1));
                          if (requestSubtab === "cancelled") return matchesQ && matchesBg && req.status === "Cancelled";
                          return matchesQ && matchesBg && matchesEmerg;
                        })
                        .map((req) => {
                          const reqUnits = Number(req.unitsRequired) || 1;
                          const recUnits = Number(req.unitsReceived) || 0;
                          const remUnits = Math.max(0, reqUnits - recUnits);
                          const isEmerg = req.priority === "Emergency" || req.priority === "Critical" || req.isEmergency;
                          const multiHospCount = Array.isArray(req.hospitalResponses) ? req.hospitalResponses.length : 0;
                          const isExpanded = expandedRequestId === req.id;

                          return (
                            <>
                              <tr key={req.id} className={`hover:bg-slate-50/80 transition-colors ${isExpanded ? "bg-blue-50/30" : ""}`}>
                                <td className="px-4 py-3.5 align-middle">
                                  <p className="font-extrabold text-slate-900 text-sm">{req.patientName || req.patientRef || "Patient"}</p>
                                  <p className="font-mono text-slate-400 text-[10px] mt-0.5">ID: {req.id}</p>
                                </td>

                                <td className="px-4 py-3.5 align-middle">
                                  {getBloodGroupBadge(req.bloodGroup)}
                                </td>

                                <td className="px-4 py-3.5 align-middle font-bold">
                                  <div className="flex items-center gap-1.5 text-xs">
                                    <span className="text-slate-900">{reqUnits} Req</span>
                                    <span className="text-slate-400">/</span>
                                    <span className="text-emerald-600">{recUnits} Rec</span>
                                    <span className="text-slate-400">/</span>
                                    <span className="text-amber-600">{remUnits} Rem</span>
                                  </div>
                                </td>

                                <td className="px-4 py-3.5 align-middle">
                                  <p className="font-semibold text-slate-800">{req.requestingHospitalName || req.hospitalName}</p>
                                  <p className="text-slate-400 text-[11px]">{req.city || "Hyderabad"}</p>
                                </td>

                                <td className="px-4 py-3.5 align-middle">
                                  {isEmerg ? (
                                    <Badge className="bg-red-50 text-red-600 border border-red-200 font-extrabold text-xs px-2.5 py-0.5 rounded-full animate-pulse shadow-2xs">
                                      EMERGENCY
                                    </Badge>
                                  ) : (
                                    <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-bold text-xs px-2.5 py-0.5 rounded-full shadow-2xs">
                                      {req.priority || "Normal"}
                                    </Badge>
                                  )}
                                </td>

                                <td className="px-4 py-3.5 align-middle">
                                  {multiHospCount > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => setExpandedRequestId(isExpanded ? null : req.id)}
                                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0F75BC] hover:underline cursor-pointer"
                                    >
                                      <Badge variant="outline" className="text-xs font-bold text-[#0F75BC] border-blue-200 bg-blue-50/50 cursor-pointer flex items-center gap-1">
                                        <span>{multiHospCount} Hospital(s)</span>
                                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                                      </Badge>
                                    </button>
                                  ) : (
                                    <Badge variant="outline" className="text-xs font-bold text-slate-500 border-slate-200 bg-slate-50">
                                      1 Hospital
                                    </Badge>
                                  )}
                                </td>

                                <td className="px-4 py-3.5 align-middle">
                                  {getStatusBadge(req.status)}
                                </td>

                                <td className="px-4 py-3.5 align-middle text-right space-x-1.5 whitespace-nowrap">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setSelectedRequest(req)}
                                    className="h-7 px-2.5 text-xs font-bold border-slate-200 text-[#0F75BC] hover:bg-blue-50"
                                  >
                                    <Eye className="w-3.5 h-3.5 mr-1" />
                                    Details
                                  </Button>

                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setTraceIdentifier(req.id);
                                      setActiveTab("traceability");
                                      handleExecuteTrace(req.id);
                                    }}
                                    className="h-7 px-2.5 text-xs font-bold border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                  >
                                    <GitCommit className="w-3.5 h-3.5 mr-1" />
                                    Trace
                                  </Button>

                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      setStatusChangeRequest(req);
                                      setNewRequestStatus(req.status);
                                    }}
                                    className="h-7 px-2 text-xs font-bold text-slate-600 hover:bg-slate-100"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </Button>
                                </td>
                              </tr>

                              {/* Expandable Breakdown of Multiple Hospital Allocations */}
                              {isExpanded && (
                                <tr key={`${req.id}_breakdown`} className="bg-slate-50/70 border-b border-slate-200">
                                  <td colSpan={8} className="p-4">
                                    <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-2.5 shadow-2xs">
                                      <div className="flex items-center justify-between">
                                        <h5 className="font-extrabold text-xs text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                                          <Building2 className="w-4 h-4 text-[#0F75BC]" />
                                          <span>Multi-Hospital Blood Allocation Breakdown — Request #{req.id}</span>
                                        </h5>
                                        <span className="text-[11px] font-semibold text-slate-500">
                                          Total: {reqUnits} Req / {recUnits} Rec / {remUnits} Rem
                                        </span>
                                      </div>

                                      <div className="overflow-x-auto">
                                        <table className="w-full text-left text-xs border-collapse">
                                          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                                            <tr>
                                              <th className="px-3 py-2">Participating Hospital</th>
                                              <th className="px-3 py-2">Blood Group</th>
                                              <th className="px-3 py-2">Units Requested</th>
                                              <th className="px-3 py-2">Units Fulfilled / Given</th>
                                              <th className="px-3 py-2">Units Remaining</th>
                                              <th className="px-3 py-2">Contact Status</th>
                                              <th className="px-3 py-2">Fulfillment Status</th>
                                              <th className="px-3 py-2">Last Contact</th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-slate-100">
                                            {Array.isArray(req.hospitalResponses) && req.hospitalResponses.length > 0 ? (
                                              req.hospitalResponses.map((hr: any, idx: number) => {
                                                const hReq = Number(hr.unitsOffered) || reqUnits;
                                                const hFul = Number(hr.unitsFulfilled) || (hr.responseStatus === "Fulfilled" ? hReq : 0);
                                                const hRem = Math.max(0, hReq - hFul);
                                                return (
                                                  <tr key={idx} className="hover:bg-slate-50/50">
                                                    <td className="px-3 py-2.5 font-bold text-slate-900">
                                                      {hr.name || "Network Hospital"}
                                                    </td>
                                                    <td className="px-3 py-2.5">
                                                      {getBloodGroupBadge(req.bloodGroup)}
                                                    </td>
                                                    <td className="px-3 py-2.5 font-semibold text-slate-800">
                                                      {hReq} Unit(s)
                                                    </td>
                                                    <td className="px-3 py-2.5 font-bold text-emerald-600">
                                                      {hFul} Unit(s)
                                                    </td>
                                                    <td className="px-3 py-2.5 font-bold text-amber-600">
                                                      {hRem} Unit(s)
                                                    </td>
                                                    <td className="px-3 py-2.5">
                                                      <Badge variant="outline" className="text-[10px] font-bold">
                                                        {hr.contactStatus || "Contacted"}
                                                      </Badge>
                                                    </td>
                                                    <td className="px-3 py-2.5">
                                                      {getStatusBadge(hr.responseStatus || (hFul >= hReq ? "Fulfilled" : "Pending"))}
                                                    </td>
                                                    <td className="px-3 py-2.5 font-mono text-slate-400 text-[10px]">
                                                      {hr.lastContactTime ? new Date(hr.lastContactTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Recent"}
                                                    </td>
                                                  </tr>
                                                );
                                              })
                                            ) : (
                                              <tr>
                                                <td colSpan={8} className="px-3 py-3 text-center text-slate-400 italic">
                                                  No multi-hospital responses registered. Handled directly by {req.requestingHospitalName || req.hospitalName}.
                                                </td>
                                              </tr>
                                            )}
                                          </tbody>
                                        </table>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {/* 5. EMERGENCY BLOOD REQUESTS DEDICATED MODULE */}
        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {activeTab === "emergency" && (
          <div className="space-y-6">
            <div className="p-6 rounded-[2rem] bg-gradient-to-r from-red-600 to-rose-700 text-white shadow-lg space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider bg-white/20 px-3 py-1 rounded-full w-fit">
                <AlertTriangle className="w-4 h-4 animate-pulse" />
                <span>MediFind Emergency Coordination Protocol</span>
              </div>
              <h3 className="text-3xl font-extrabold tracking-tight">Emergency Blood Request Queue</h3>
              <p className="text-red-100 text-sm max-w-2xl font-medium">
                Immediate priority queue for critical medical cases. Displays real-time donor matching and actual blood provider records.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {requests
                .filter((r) => r.priority === "Emergency" || r.priority === "Critical" || r.isEmergency)
                .map((emReq) => {
                  const reqU = Number(emReq.unitsRequired) || 1;
                  const recU = Number(emReq.unitsReceived) || 0;
                  const remU = Math.max(0, reqU - recU);
                  const isDone = remU === 0 || emReq.status === "Fulfilled";

                  return (
                    <Card key={emReq.id} className="shadow-sm border-red-200 rounded-2xl bg-white p-5 space-y-3.5">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <div>
                          <h4 className="font-extrabold text-base text-slate-900">{emReq.patientName || "Patient"}</h4>
                          <p className="text-[10px] font-mono text-slate-400">Request #{emReq.id}</p>
                        </div>
                        <Badge className={`text-xs font-extrabold px-2.5 py-0.5 ${isDone ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-600 animate-pulse"}`}>
                          {isDone ? "Fulfilled" : "EMERGENCY"}
                        </Badge>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase">Blood Group</span>
                          <div className="mt-0.5">{getBloodGroupBadge(emReq.bloodGroup)}</div>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase">Hospital</span>
                          <span className="font-bold text-slate-800 truncate block mt-0.5">{emReq.requestingHospitalName || emReq.hospitalName}</span>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase">Units Required</span>
                          <span className="font-bold text-slate-800 block mt-0.5">{reqU} Unit(s)</span>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold text-slate-400 uppercase">Remaining</span>
                          <span className={`font-bold block mt-0.5 ${remU > 0 ? "text-red-600 font-black" : "text-emerald-600"}`}>
                            {remU} Unit(s)
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                        <span className="text-[11px] text-slate-500 font-medium">
                          {emReq.createdAt ? new Date(emReq.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Recent"}
                        </span>
                        <Button
                          size="sm"
                          onClick={() => {
                            setTraceIdentifier(emReq.id);
                            setActiveTab("traceability");
                            handleExecuteTrace(emReq.id);
                          }}
                          className="h-7 text-xs font-bold bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white"
                        >
                          Trace Fulfillment
                        </Button>
                      </div>
                    </Card>
                  );
                })}
            </div>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {/* 6. BLOOD INVENTORY MANAGEMENT TAB */}
        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {activeTab === "inventory" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">Global Blood Inventory & Movement</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Monitor live blood stock across all 8 blood groups (`A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`), reserved allocations, and movement transactions.
                </p>
              </div>

              {/* Subtabs */}
              <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold self-start sm:self-auto">
                {[
                  { id: "stock", label: `Hospital Blood Stock (${inventory.length})` },
                  { id: "transactions", label: `Blood Transactions (${transactions.length})` },
                  { id: "movement", label: `Blood Movement Logs (${donations.length})` },
                ].map((st) => (
                  <button
                    type="button"
                    key={st.id}
                    onClick={() => setInventorySubtab(st.id as any)}
                    className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                      inventorySubtab === st.id ? "bg-[#0F75BC] text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Subtab 1: Hospital Blood Stock */}
            {inventorySubtab === "stock" && (
              <Card className="shadow-sm border-slate-200 rounded-2xl bg-white overflow-hidden">
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse min-w-[900px]">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold tracking-wider text-[11px]">
                        <tr>
                          <th className="px-4 py-3.5">Hospital Facility</th>
                          <th className="px-4 py-3.5">Blood Group</th>
                          <th className="px-4 py-3.5">Available Stock</th>
                          <th className="px-4 py-3.5">Reserved Units</th>
                          <th className="px-4 py-3.5">Stock Status</th>
                          <th className="px-4 py-3.5">Last Stock Update</th>
                          <th className="px-4 py-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {inventory.map((inv, idx) => {
                          const avail = inv.available || 0;
                          const res = inv.reserved || 0;
                          const isZero = avail === 0;

                          return (
                            <tr key={`${inv.hospitalId}_${inv.bloodGroup}_${idx}`} className="hover:bg-slate-50/80 transition-colors">
                              <td className="px-4 py-3.5 align-middle">
                                <p className="font-extrabold text-slate-900 text-sm">{inv.hospitalName || "Hospital Blood Center"}</p>
                                <p className="font-mono text-slate-400 text-[10px]">ID: {inv.hospitalId}</p>
                              </td>

                              <td className="px-4 py-3.5 align-middle">
                                {getBloodGroupBadge(inv.bloodGroup)}
                              </td>

                              <td className="px-4 py-3.5 align-middle">
                                <Badge
                                  className={`font-extrabold text-xs px-3 py-1 ${
                                    isZero
                                      ? "bg-red-50 text-red-600 border border-red-200"
                                      : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  }`}
                                >
                                  {avail} Units Available
                                </Badge>
                              </td>

                              <td className="px-4 py-3.5 align-middle">
                                <Badge variant="outline" className="text-xs font-bold text-amber-700 border-amber-200 bg-amber-50/40">
                                  {res} Reserved
                                </Badge>
                              </td>

                              <td className="px-4 py-3.5 align-middle">
                                {isZero ? (
                                  <Badge className="bg-red-50 text-red-700 border border-red-200 font-bold text-[10px]">
                                    Out of Stock
                                  </Badge>
                                ) : (
                                  <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">
                                    In Stock
                                  </Badge>
                                )}
                              </td>

                              <td className="px-4 py-3.5 align-middle font-mono text-slate-500">
                                {inv.lastUpdated ? new Date(inv.lastUpdated).toLocaleString() : "Live Active"}
                              </td>

                              <td className="px-4 py-3.5 align-middle text-right space-x-1.5">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setAdjustingStock(inv);
                                    setNewStockAvailable(inv.available || 0);
                                    setNewStockReserved(inv.reserved || 0);
                                  }}
                                  className="h-7 px-3 text-xs font-bold border-slate-200 text-[#0F75BC] hover:bg-blue-50"
                                >
                                  <Edit className="w-3.5 h-3.5 mr-1" />
                                  Adjust Stock
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Subtab 2: Blood Transactions (Real Central Log) */}
            {inventorySubtab === "transactions" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
                  <div className="relative flex-1 min-w-[220px] max-w-sm">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <Input
                      type="text"
                      placeholder="Search hospital, patient, donor, transaction ID..."
                      value={transactionSearch}
                      onChange={(e) => setTransactionSearch(e.target.value)}
                      className="pl-9 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold"
                    />
                  </div>

                  <div className="flex items-center gap-2.5">
                    <select
                      value={transactionTypeFilter}
                      onChange={(e) => setTransactionTypeFilter(e.target.value)}
                      className="h-10 px-3 text-xs font-bold rounded-xl bg-slate-50 border border-slate-200 text-slate-700 outline-none"
                    >
                      <option value="All">All Transaction Types</option>
                      <option value="Blood Added">Blood Added</option>
                      <option value="Blood Requested">Blood Requested</option>
                      <option value="Blood Dispatched">Blood Dispatched</option>
                      <option value="Blood Fulfilled">Blood Fulfilled</option>
                    </select>

                    {transactionSearch || transactionTypeFilter !== "All" ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setTransactionSearch("");
                          setTransactionTypeFilter("All");
                        }}
                        className="text-xs font-bold text-slate-500 h-9 px-2"
                      >
                        Clear
                      </Button>
                    ) : null}
                  </div>
                </div>

                <Card className="shadow-sm border-slate-200 rounded-2xl bg-white overflow-hidden">
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse min-w-[950px]">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold tracking-wider text-[11px]">
                          <tr>
                            <th className="px-4 py-3.5">Transaction ID</th>
                            <th className="px-4 py-3.5">Transaction Type</th>
                            <th className="px-4 py-3.5">Hospital / Facility</th>
                            <th className="px-4 py-3.5">Patient / Recipient</th>
                            <th className="px-4 py-3.5">Donor / Source</th>
                            <th className="px-4 py-3.5">Blood Group</th>
                            <th className="px-4 py-3.5">Units</th>
                            <th className="px-4 py-3.5">Status</th>
                            <th className="px-4 py-3.5">Timestamp</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {transactions
                            .filter((tx) => {
                              const q = transactionSearch.toLowerCase().trim();
                              const matchesQ =
                                !q ||
                                (tx.id || "").toLowerCase().includes(q) ||
                                (tx.hospitalName || "").toLowerCase().includes(q) ||
                                (tx.patientName || "").toLowerCase().includes(q) ||
                                (tx.donorName || "").toLowerCase().includes(q);

                              const matchesType = transactionTypeFilter === "All" || tx.transactionType === transactionTypeFilter;
                              return matchesQ && matchesType;
                            })
                            .map((tx) => (
                              <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                                <td className="px-4 py-3.5 align-middle font-mono font-bold text-slate-800 text-xs">
                                  {tx.id}
                                </td>
                                <td className="px-4 py-3.5 align-middle">
                                  <Badge
                                    className={`text-[10px] font-extrabold ${
                                      tx.transactionType === "Blood Fulfilled"
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : tx.transactionType === "Blood Dispatched"
                                        ? "bg-blue-50 text-[#0F75BC] border-blue-200"
                                        : tx.transactionType === "Blood Requested"
                                        ? "bg-amber-50 text-amber-700 border-amber-200"
                                        : "bg-purple-50 text-purple-700 border-purple-200"
                                    }`}
                                  >
                                    {tx.transactionType}
                                  </Badge>
                                </td>
                                <td className="px-4 py-3.5 align-middle font-semibold text-slate-800">
                                  {tx.hospitalName}
                                </td>
                                <td className="px-4 py-3.5 align-middle text-slate-700 font-medium">
                                  {tx.patientName}
                                </td>
                                <td className="px-4 py-3.5 align-middle text-slate-700 font-medium">
                                  {tx.donorName}
                                </td>
                                <td className="px-4 py-3.5 align-middle">
                                  {getBloodGroupBadge(tx.bloodGroup)}
                                </td>
                                <td className="px-4 py-3.5 align-middle font-extrabold text-slate-900">
                                  {tx.units} Unit(s)
                                </td>
                                <td className="px-4 py-3.5 align-middle">
                                  {getStatusBadge(tx.status)}
                                </td>
                                <td className="px-4 py-3.5 align-middle font-mono text-slate-500 text-[11px]">
                                  {new Date(tx.timestamp).toLocaleString()}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Subtab 3: Blood Movement Logs */}
            {inventorySubtab === "movement" && (
              <Card className="shadow-sm border-slate-200 rounded-2xl bg-white overflow-hidden">
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse min-w-[900px]">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold tracking-wider text-[11px]">
                        <tr>
                          <th className="px-4 py-3.5">Movement / Unit ID</th>
                          <th className="px-4 py-3.5">Donor / Source</th>
                          <th className="px-4 py-3.5">Blood Group</th>
                          <th className="px-4 py-3.5">Units</th>
                          <th className="px-4 py-3.5">Collection Hospital</th>
                          <th className="px-4 py-3.5">Issuing / Target Facility</th>
                          <th className="px-4 py-3.5">Status</th>
                          <th className="px-4 py-3.5">Timestamp</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {donations.map((don) => (
                          <tr key={don.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-4 py-3.5 align-middle font-mono font-bold text-slate-800">
                              {don.donationId || don.unitId || don.id}
                            </td>
                            <td className="px-4 py-3.5 align-middle">
                              <p className="font-extrabold text-slate-900">{don.donorName || "Donor"}</p>
                              <p className="text-slate-400 text-[10px]">{don.collectionHospitalName}</p>
                            </td>
                            <td className="px-4 py-3.5 align-middle">{getBloodGroupBadge(don.bloodGroup)}</td>
                            <td className="px-4 py-3.5 align-middle font-extrabold text-slate-900">{don.units || 1} Unit</td>
                            <td className="px-4 py-3.5 align-middle font-semibold text-slate-800">
                              {don.collectionHospitalName || "Collection Center"}
                            </td>
                            <td className="px-4 py-3.5 align-middle font-semibold text-slate-800">
                              {don.issuedHospitalName || don.collectionHospitalName || "Hospital"}
                            </td>
                            <td className="px-4 py-3.5 align-middle">{getStatusBadge(don.bloodStatus || "Used")}</td>
                            <td className="px-4 py-3.5 align-middle font-mono text-slate-500">
                              {don.lastSyncedAt || don.donationDate ? new Date(don.lastSyncedAt || don.donationDate).toLocaleString() : "Recent"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {/* 7. BLOOD FULFILLMENT & TRANSFUSION OPERATIONS TAB */}
        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {activeTab === "fulfillment" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">Blood Fulfillment & Transfusion Operations</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Real-time fulfillment tracking showing blood groups actually provided, units delivered, and hospital allocations.
                </p>
              </div>

              {/* Subtabs */}
              <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold self-start sm:self-auto">
                {[
                  { id: "all", label: `All Fulfillments (${fulfillments.length})` },
                  { id: "active", label: `Active / Partial (${fulfillments.filter((f) => f.status !== "Fulfilled").length})` },
                  { id: "completed", label: `Completed (${fulfillments.filter((f) => f.status === "Fulfilled").length})` },
                ].map((st) => (
                  <button
                    type="button"
                    key={st.id}
                    onClick={() => setFulfillmentSubtab(st.id as any)}
                    className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                      fulfillmentSubtab === st.id ? "bg-[#0F75BC] text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  type="text"
                  placeholder="Search patient, hospital, donor, fulfillment ID..."
                  value={fulfillmentSearch}
                  onChange={(e) => setFulfillmentSearch(e.target.value)}
                  className="pl-9 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={fulfillmentBloodGroupFilter}
                  onChange={(e) => setFulfillmentBloodGroupFilter(e.target.value)}
                  className="h-10 px-3 text-xs font-bold rounded-xl bg-slate-50 border border-slate-200 text-slate-700 outline-none"
                >
                  <option value="All">All Blood Groups Given</option>
                  {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>

                {fulfillmentSearch || fulfillmentBloodGroupFilter !== "All" ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setFulfillmentSearch("");
                      setFulfillmentBloodGroupFilter("All");
                    }}
                    className="text-xs font-bold text-slate-500 h-9 px-2"
                  >
                    Clear
                  </Button>
                ) : null}
              </div>
            </div>

            {/* Fulfillment Table */}
            <Card className="shadow-sm border-slate-200 rounded-2xl bg-white overflow-hidden">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[1000px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold tracking-wider text-[11px]">
                      <tr>
                        <th className="px-4 py-3.5">Fulfillment ID & Request</th>
                        <th className="px-4 py-3.5">Patient Name</th>
                        <th className="px-4 py-3.5">Providing Hospital</th>
                        <th className="px-4 py-3.5">Donor / Source</th>
                        <th className="px-4 py-3.5">Blood Group Given</th>
                        <th className="px-4 py-3.5">Units (Req / Given / Rem)</th>
                        <th className="px-4 py-3.5">Fulfillment Date</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-4 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {fulfillments
                        .filter((ful) => {
                          const q = fulfillmentSearch.toLowerCase().trim();
                          const matchesQ =
                            !q ||
                            (ful.id || "").toLowerCase().includes(q) ||
                            (ful.requestId || "").toLowerCase().includes(q) ||
                            (ful.patientName || "").toLowerCase().includes(q) ||
                            (ful.hospitalName || "").toLowerCase().includes(q) ||
                            (ful.donorName || "").toLowerCase().includes(q);

                          const matchesBg = fulfillmentBloodGroupFilter === "All" || ful.bloodGroupGiven === fulfillmentBloodGroupFilter;

                          if (fulfillmentSubtab === "active") {
                            return matchesQ && matchesBg && ful.status !== "Fulfilled";
                          }
                          if (fulfillmentSubtab === "completed") {
                            return matchesQ && matchesBg && ful.status === "Fulfilled";
                          }
                          return matchesQ && matchesBg;
                        })
                        .map((ful) => {
                          return (
                            <tr key={ful.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="px-4 py-3.5 align-middle">
                                <p className="font-mono font-extrabold text-slate-900 text-xs">{ful.id}</p>
                                <p className="font-mono text-slate-400 text-[10px] mt-0.5">Req: {ful.requestId}</p>
                              </td>
                              <td className="px-4 py-3.5 align-middle">
                                <p className="font-extrabold text-slate-900 text-sm">{ful.patientName}</p>
                              </td>
                              <td className="px-4 py-3.5 align-middle font-semibold text-slate-800">
                                {ful.hospitalName}
                              </td>
                              <td className="px-4 py-3.5 align-middle text-slate-700">
                                <span className="font-semibold">{ful.donorName}</span>
                              </td>
                              <td className="px-4 py-3.5 align-middle">
                                {getBloodGroupBadge(ful.bloodGroupGiven)}
                              </td>
                              <td className="px-4 py-3.5 align-middle font-bold">
                                <div className="flex items-center gap-1.5 text-xs">
                                  <span className="text-slate-900">{ful.unitsRequested} Req</span>
                                  <span className="text-slate-400">/</span>
                                  <span className="text-emerald-600">{ful.unitsActuallyGiven} Given</span>
                                  <span className="text-slate-400">/</span>
                                  <span className="text-amber-600">{ful.remainingUnits} Rem</span>
                                </div>
                              </td>
                              <td className="px-4 py-3.5 align-middle font-mono text-slate-500 text-[11px]">
                                {ful.fulfillmentDate ? new Date(ful.fulfillmentDate).toLocaleString() : "Recent"}
                              </td>
                              <td className="px-4 py-3.5 align-middle">
                                {getStatusBadge(ful.status)}
                              </td>
                              <td className="px-4 py-3.5 align-middle text-right space-x-1.5 whitespace-nowrap">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setTraceIdentifier(ful.requestId || ful.id);
                                    setActiveTab("traceability");
                                    handleExecuteTrace(ful.requestId || ful.id);
                                  }}
                                  className="h-7 px-2.5 text-xs font-bold border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                                >
                                  <GitCommit className="w-3.5 h-3.5 mr-1" />
                                  Trace
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {/* 7. BLOOD TRACEABILITY VISUALIZER TAB */}
        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {activeTab === "traceability" && (
          <div className="space-y-6">
            <div>
              <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">Full Lifecycle Blood Unit Traceability</h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Trace complete lineage: Donor ➔ Donation ➔ Blood Unit ➔ Hospital Stock ➔ Hospital Request ➔ Patient ➔ Transfusion Fulfillment.
              </p>
            </div>

            {/* Trace Search Input */}
            <Card className="shadow-sm border-slate-200 rounded-2xl bg-white p-5 space-y-3">
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input
                    type="text"
                    placeholder="Enter Blood Unit ID, Donation ID, Request ID (e.g. req_1790602297533_f2xsa), or Donor Name..."
                    value={traceIdentifier}
                    onChange={(e) => setTraceIdentifier(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleExecuteTrace()}
                    className="pl-9 h-11 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold"
                  />
                </div>
                <Button
                  disabled={traceLoading}
                  onClick={() => handleExecuteTrace()}
                  className="bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-extrabold text-xs h-11 px-6 rounded-xl gap-2 w-full sm:w-auto cursor-pointer"
                >
                  <GitCommit className="w-4 h-4" />
                  <span>{traceLoading ? "Tracing..." : "Execute Trace"}</span>
                </Button>
              </div>

              {/* Sample Quick Trace Queries */}
              <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 pt-1">
                <span className="font-bold">Try quick sample traces:</span>
                {requests.slice(0, 3).map((r) => (
                  <button
                    type="button"
                    key={r.id}
                    onClick={() => {
                      setTraceIdentifier(r.id);
                      handleExecuteTrace(r.id);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#0F75BC] font-mono text-[11px] font-bold transition-colors cursor-pointer"
                  >
                    {r.patientName || "Patient"} ({r.id.slice(-6)})
                  </button>
                ))}
              </div>
            </Card>

            {/* Traceability Result Lineage */}
            {traceResult && traceResult.found && (
              <div className="space-y-6 animate-in fade-in duration-300">
                <div className="p-6 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-md flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider bg-white/20 px-3 py-1 rounded-full">
                      Verified Trace Lineage Found
                    </span>
                    <h4 className="text-2xl font-extrabold tracking-tight mt-2">
                      {traceResult.patient?.name || traceResult.donor?.name} — Blood Lineage Track
                    </h4>
                  </div>
                  <Badge className="bg-white text-emerald-800 font-extrabold text-xs px-3 py-1 rounded-full">
                    {traceResult.fulfillment?.status || "Verified Complete"}
                  </Badge>
                </div>

                {/* 6 Step Visual Chain */}
                <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-4">
                  {/* Step 1: Donor */}
                  <Card className="shadow-sm border-blue-200 bg-white p-4 rounded-xl space-y-2 border-t-4 border-t-[#0F75BC]">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">1. Donor</span>
                      <Users className="w-4 h-4 text-[#0F75BC]" />
                    </div>
                    <p className="font-extrabold text-slate-900 text-sm">{traceResult.donor?.name || "Donor"}</p>
                    <p className="text-[11px] text-slate-600 font-semibold">🩸 {traceResult.donor?.bloodGroup}</p>
                    <p className="text-[10px] text-slate-400 truncate">{traceResult.donor?.preferredHospital}</p>
                  </Card>

                  {/* Step 2: Donation */}
                  <Card className="shadow-sm border-blue-200 bg-white p-4 rounded-xl space-y-2 border-t-4 border-t-blue-500">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">2. Donation</span>
                      <Droplets className="w-4 h-4 text-blue-500" />
                    </div>
                    <p className="font-extrabold text-slate-900 text-xs font-mono truncate">{traceResult.donation?.donationId || "DON-RECORD"}</p>
                    <p className="text-[11px] text-slate-600 font-semibold">{traceResult.donation?.units || 1} Unit(s)</p>
                    <p className="text-[10px] text-slate-400 truncate">{traceResult.donation?.collectionHospitalName}</p>
                  </Card>

                  {/* Step 3: Blood Unit */}
                  <Card className="shadow-sm border-purple-200 bg-white p-4 rounded-xl space-y-2 border-t-4 border-t-purple-500">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">3. Blood Unit</span>
                      <Package className="w-4 h-4 text-purple-500" />
                    </div>
                    <p className="font-extrabold text-slate-900 text-xs font-mono truncate">{traceResult.bloodUnit?.unitId}</p>
                    <p className="text-[11px] text-purple-700 font-bold">{traceResult.bloodUnit?.status}</p>
                    <p className="text-[10px] text-slate-400 truncate">{traceResult.bloodUnit?.currentHospitalName}</p>
                  </Card>

                  {/* Step 4: Hospital Request */}
                  <Card className="shadow-sm border-amber-200 bg-white p-4 rounded-xl space-y-2 border-t-4 border-t-amber-500">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">4. Request</span>
                      <Building2 className="w-4 h-4 text-amber-500" />
                    </div>
                    <p className="font-extrabold text-slate-900 text-xs font-mono truncate">#{traceResult.hospitalRequest?.requestId}</p>
                    <p className="text-[11px] text-slate-600 font-semibold">{traceResult.hospitalRequest?.unitsRequired} Unit(s) Needed</p>
                    <p className="text-[10px] text-slate-400 truncate">{traceResult.hospitalRequest?.requestingHospitalName}</p>
                  </Card>

                  {/* Step 5: Patient */}
                  <Card className="shadow-sm border-emerald-200 bg-white p-4 rounded-xl space-y-2 border-t-4 border-t-emerald-500">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">5. Patient</span>
                      <HeartPulse className="w-4 h-4 text-emerald-500" />
                    </div>
                    <p className="font-extrabold text-slate-900 text-sm">{traceResult.patient?.name || "Patient"}</p>
                    <p className="text-[11px] text-emerald-700 font-bold">{traceResult.patient?.bloodGroup}</p>
                    <p className="text-[10px] text-slate-400 truncate">{traceResult.patient?.reason || "Transfusion"}</p>
                  </Card>

                  {/* Step 6: Fulfillment */}
                  <Card className="shadow-sm border-teal-200 bg-white p-4 rounded-xl space-y-2 border-t-4 border-t-teal-600">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">6. Fulfillment</span>
                      <CheckCheck className="w-4 h-4 text-teal-600" />
                    </div>
                    <p className="font-extrabold text-teal-700 text-xs">
                      {traceResult.fulfillment?.isFulfilled ? "100% Completed" : "In Progress"}
                    </p>
                    <p className="text-[11px] text-slate-600 font-semibold">By: {traceResult.fulfillment?.fulfillingDonorName}</p>
                    <p className="text-[10px] text-slate-400 truncate">{traceResult.fulfillment?.fulfillingHospitalName}</p>
                  </Card>
                </div>

                {/* Multi-Hospital Response Table in Trace Lineage */}
                {traceResult.hospitalRequest && (
                  <Card className="shadow-sm border-slate-200 bg-white p-6 space-y-3">
                    <h5 className="font-extrabold text-sm text-slate-900 tracking-tight">
                      Participating Hospital Allocation Breakdown (Request #{traceResult.hospitalRequest.requestId})
                    </h5>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                          <tr>
                            <th className="px-3 py-2">Hospital Name</th>
                            <th className="px-3 py-2">Requested Units</th>
                            <th className="px-3 py-2">Units Provided</th>
                            <th className="px-3 py-2">Units Remaining</th>
                            <th className="px-3 py-2">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {traceResult.hospitalRequest.participatingHospitals.map((ph, i) => (
                            <tr key={i}>
                              <td className="px-3 py-2 font-bold text-slate-900">{ph.name}</td>
                              <td className="px-3 py-2 font-semibold text-slate-700">{ph.requested} Unit(s)</td>
                              <td className="px-3 py-2 font-bold text-emerald-600">{ph.provided} Unit(s)</td>
                              <td className="px-3 py-2 font-bold text-amber-600">{ph.remaining} Unit(s)</td>
                              <td className="px-3 py-2">{getStatusBadge(ph.status)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                )}
              </div>
            )}
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {/* 8. COMMUNICATIONS FEED TAB */}
        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {activeTab === "communications" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">Recent Hospital Communications</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Complete record of blood requests, donor fulfillments, and hospital coordination history.
                </p>
              </div>

              {/* Subtabs */}
              <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold self-start sm:self-auto">
                {[
                  { id: "all", label: "All Communications" },
                  { id: "hospital", label: "Hospital Dispatches" },
                  { id: "donor", label: "Donor Actions" },
                ].map((st) => (
                  <button
                    type="button"
                    key={st.id}
                    onClick={() => setCommSubtab(st.id as any)}
                    className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                      commSubtab === st.id ? "bg-[#0F75BC] text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Input */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
              <div className="relative max-w-md">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  type="text"
                  placeholder="Search patient, hospital, donor, blood group..."
                  value={commSearch}
                  onChange={(e) => setCommSearch(e.target.value)}
                  className="pl-9 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold"
                />
              </div>
            </div>

            {/* 8 Columns Communication Table */}
            <Card className="shadow-sm border-slate-200 rounded-2xl bg-white overflow-hidden">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[1000px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold tracking-wider text-[11px]">
                      <tr>
                        <th className="px-4 py-3.5">1. Patient Name</th>
                        <th className="px-4 py-3.5">2. Hospital Name</th>
                        <th className="px-4 py-3.5">3. Required Group</th>
                        <th className="px-4 py-3.5">4. Given Group</th>
                        <th className="px-4 py-3.5">5. Units</th>
                        <th className="px-4 py-3.5">6. Time</th>
                        <th className="px-4 py-3.5">7. Donor / Provider</th>
                        <th className="px-4 py-3.5">8. Communication / Action</th>
                        <th className="px-4 py-3.5 text-right">9. Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {commLogs
                        .filter((log) => {
                          const q = commSearch.toLowerCase().trim();
                          return (
                            !q ||
                            (log.patientName || "").toLowerCase().includes(q) ||
                            (log.hospitalName || "").toLowerCase().includes(q) ||
                            (log.donorName || "").toLowerCase().includes(q) ||
                            (log.bloodGroup || "").toLowerCase().includes(q) ||
                            (log.requestedBloodGroup || "").toLowerCase().includes(q) ||
                            (log.givenBloodGroup || "").toLowerCase().includes(q)
                          );
                        })
                        .map((log, idx) => (
                          <tr key={log.id || idx} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-4 py-3.5 align-middle font-extrabold text-slate-900 text-sm">
                              {log.patientName || "Patient"}
                            </td>
                            <td className="px-4 py-3.5 align-middle font-semibold text-slate-800">
                              {log.hospitalName || log.requestingHospitalName || "Hospital"}
                            </td>
                            <td className="px-4 py-3.5 align-middle">
                              {getBloodGroupBadge((log.requestedBloodGroup || log.bloodGroup || "O+") as BloodGroup)}
                            </td>
                            <td className="px-4 py-3.5 align-middle">
                              {log.givenBloodGroup && log.givenBloodGroup !== "—" ? (
                                <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 font-black text-xs px-2.5 py-0.5 shadow-2xs">
                                  {log.givenBloodGroup}
                                </Badge>
                              ) : (
                                <span className="font-bold text-slate-400">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 align-middle font-extrabold text-slate-900">
                              {log.units || log.unitsProvided || 1} {(log.units || log.unitsProvided || 1) === 1 ? "Unit" : "Units"}
                            </td>
                            <td className="px-4 py-3.5 align-middle font-mono text-slate-500">
                              {log.timestamp ? new Date(log.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Recent"}
                            </td>
                            <td className="px-4 py-3.5 align-middle font-semibold text-slate-800">
                              {log.donorName || log.donor || "Provider"}
                            </td>
                            <td className="px-4 py-3.5 align-middle font-bold text-slate-800">
                              {log.action || log.communication || "Blood request fulfilled"}
                            </td>
                            <td className="px-4 py-3.5 align-middle text-right">
                              {getStatusBadge(log.status || "Completed")}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {/* 11. ANALYTICS & REPORTS TAB */}
        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {activeTab === "analytics" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">Blood Bank Analytics & Reports</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Real database-driven metrics for blood group demand, stock availability, fulfillment efficiency, and trends.
                </p>
              </div>

              {/* Subtabs */}
              <div className="flex p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold self-start sm:self-auto overflow-x-auto">
                {[
                  { id: "overview", label: "Overview" },
                  { id: "demand", label: "Demand vs Availability" },
                  { id: "inventory", label: "Hospital Inventory Analytics" },
                  { id: "fulfillment", label: "Fulfillment Reports" },
                ].map((st) => (
                  <button
                    type="button"
                    key={st.id}
                    onClick={() => setAnalyticsSubtab(st.id as any)}
                    className={`px-3.5 py-1.5 rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      analyticsSubtab === st.id ? "bg-[#0F75BC] text-white shadow-2xs" : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Subtab: Overview & Summary Metrics */}
            {analyticsSubtab === "overview" && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <Card className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                    <span className="text-[10px] font-bold uppercase text-slate-400">Fulfillment Success Rate</span>
                    <h4 className="text-2xl font-extrabold text-emerald-600 mt-1">
                      {requests.length > 0
                        ? `${Math.round((requests.filter((r) => r.status === "Fulfilled" || (Number(r.unitsReceived) || 0) >= (Number(r.unitsRequired) || 1)).length / requests.length) * 100)}%`
                        : "100%"}
                    </h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">Completed transfusions</p>
                  </Card>

                  <Card className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                    <span className="text-[10px] font-bold uppercase text-slate-400">Total Units Available</span>
                    <h4 className="text-2xl font-extrabold text-[#0F75BC] mt-1">{stats.totalUnitsAvailable ?? 0}</h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">Across all hospitals</p>
                  </Card>

                  <Card className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                    <span className="text-[10px] font-bold uppercase text-slate-400">Active Patient Demand</span>
                    <h4 className="text-2xl font-extrabold text-amber-600 mt-1">
                      {demandMatrix.reduce((sum, d) => sum + d.remaining, 0)} Units
                    </h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">Pending fulfillment</p>
                  </Card>

                  <Card className="p-4 bg-white rounded-2xl border border-slate-200 shadow-2xs">
                    <span className="text-[10px] font-bold uppercase text-slate-400">Emergency Case Ratio</span>
                    <h4 className="text-2xl font-extrabold text-red-600 mt-1">
                      {requests.length > 0
                        ? `${Math.round((requests.filter((r) => r.priority === "Emergency" || r.priority === "Critical" || r.isEmergency).length / requests.length) * 100)}%`
                        : "0%"}
                    </h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">Critical priority</p>
                  </Card>
                </div>

                {/* Embedded Demand Matrix in Overview */}
                <Card className="shadow-sm border-slate-200 rounded-2xl bg-white overflow-hidden p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-extrabold text-base text-slate-900 tracking-tight flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-[#0F75BC]" />
                        <span>Live Blood Group Demand vs. Availability Matrix</span>
                      </h4>
                      <p className="text-xs text-slate-500 font-medium mt-0.5">
                        Required units calculated only from active requests. Fulfilled requests excluded from active demand.
                      </p>
                    </div>
                    <Badge className="bg-blue-50 text-[#0F75BC] font-extrabold text-xs">8 BLOOD GROUPS</Badge>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[11px]">
                        <tr>
                          <th className="px-4 py-3">Blood Group</th>
                          <th className="px-4 py-3">Required (Active Demands)</th>
                          <th className="px-4 py-3">Available (Stock + Donors)</th>
                          <th className="px-4 py-3">Units Received</th>
                          <th className="px-4 py-3">Remaining Needed</th>
                          <th className="px-4 py-3">Supply Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {demandMatrix.map((dm) => {
                          const isShortage = dm.remaining > dm.available;
                          return (
                            <tr key={dm.bloodGroup} className="hover:bg-slate-50/80 transition-colors">
                              <td className="px-4 py-3.5 align-middle font-extrabold text-sm">{getBloodGroupBadge(dm.bloodGroup)}</td>
                              <td className="px-4 py-3.5 align-middle font-extrabold text-slate-900">{dm.required} Unit(s)</td>
                              <td className="px-4 py-3.5 align-middle font-extrabold text-emerald-600">
                                {dm.available} Unit(s) ({dm.hospitalInventory} Stock / {dm.donorStock} Donors)
                              </td>
                              <td className="px-4 py-3.5 align-middle font-semibold text-slate-700">{dm.received} Unit(s)</td>
                              <td className="px-4 py-3.5 align-middle font-extrabold text-amber-600">{dm.remaining} Unit(s)</td>
                              <td className="px-4 py-3.5 align-middle">
                                {dm.remaining === 0 ? (
                                  <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-bold text-[10px]">Optimal Supply</Badge>
                                ) : isShortage ? (
                                  <Badge className="bg-red-50 text-red-600 border-red-200 font-bold text-[10px] animate-pulse">Critical Shortage</Badge>
                                ) : (
                                  <Badge className="bg-blue-50 text-[#0F75BC] border-blue-200 font-bold text-[10px]">Stock Sufficient</Badge>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            )}

            {/* Subtab: Demand vs Availability Matrix (Standalone) */}
            {analyticsSubtab === "demand" && (
              <Card className="shadow-sm border-slate-200 rounded-2xl bg-white overflow-hidden p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-extrabold text-base text-slate-900 tracking-tight flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-[#0F75BC]" />
                      <span>Blood Group Demand vs. Availability Matrix</span>
                    </h4>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      Required units calculated only from active requests. Fulfilled requests excluded from active demand.
                    </p>
                  </div>
                  <Badge className="bg-blue-50 text-[#0F75BC] font-extrabold text-xs">8 BLOOD GROUPS</Badge>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[11px]">
                      <tr>
                        <th className="px-4 py-3">Blood Group</th>
                        <th className="px-4 py-3">Required (Active Demands)</th>
                        <th className="px-4 py-3">Available (Stock + Donors)</th>
                        <th className="px-4 py-3">Units Received</th>
                        <th className="px-4 py-3">Remaining Needed</th>
                        <th className="px-4 py-3">Supply Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {demandMatrix.map((dm) => {
                        const isShortage = dm.remaining > dm.available;
                        return (
                          <tr key={dm.bloodGroup} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-4 py-3.5 align-middle font-extrabold text-sm">{getBloodGroupBadge(dm.bloodGroup)}</td>
                            <td className="px-4 py-3.5 align-middle font-extrabold text-slate-900">{dm.required} Unit(s)</td>
                            <td className="px-4 py-3.5 align-middle font-extrabold text-emerald-600">
                              {dm.available} Unit(s) ({dm.hospitalInventory} Stock / {dm.donorStock} Donors)
                            </td>
                            <td className="px-4 py-3.5 align-middle font-semibold text-slate-700">{dm.received} Unit(s)</td>
                            <td className="px-4 py-3.5 align-middle font-extrabold text-amber-600">{dm.remaining} Unit(s)</td>
                            <td className="px-4 py-3.5 align-middle">
                              {dm.remaining === 0 ? (
                                <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-bold text-[10px]">Optimal Supply</Badge>
                              ) : isShortage ? (
                                <Badge className="bg-red-50 text-red-600 border-red-200 font-bold text-[10px] animate-pulse">Critical Shortage</Badge>
                              ) : (
                                <Badge className="bg-blue-50 text-[#0F75BC] border-blue-200 font-bold text-[10px]">Stock Sufficient</Badge>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {/* Subtab: Hospital Inventory Analytics */}
            {analyticsSubtab === "inventory" && (
              <div className="space-y-4">
                <Card className="p-6 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                  <h4 className="font-extrabold text-base text-slate-900 tracking-tight flex items-center gap-2">
                    <Package className="w-5 h-5 text-[#0F75BC]" />
                    <span>Hospital Blood Stock Distribution by Facility</span>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {hospitals.map((hosp) => {
                      const hospInv = inventory.filter((inv) => inv.hospitalId === hosp.id);
                      const totalAvail = hospInv.reduce((sum, inv) => sum + (inv.available || 0), 0);
                      const totalRes = hospInv.reduce((sum, inv) => sum + (inv.reserved || 0), 0);

                      return (
                        <Card key={hosp.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <h5 className="font-extrabold text-slate-900 text-sm">{hosp.name}</h5>
                            <Badge className="bg-blue-50 text-[#0F75BC] border-blue-200 font-bold text-[10px]">
                              {totalAvail} Units
                            </Badge>
                          </div>
                          <p className="text-[11px] text-slate-500 font-medium">{hosp.city}, {hosp.state}</p>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {hospInv.map((inv) => (
                              <Badge
                                key={inv.bloodGroup}
                                className={`text-[10px] font-bold px-2 py-0.5 ${
                                  inv.available > 0
                                    ? "bg-white text-slate-800 border-slate-200"
                                    : "bg-red-50 text-red-600 border-red-200"
                                }`}
                              >
                                {inv.bloodGroup}: {inv.available || 0}
                              </Badge>
                            ))}
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </Card>
              </div>
            )}

            {/* Subtab: Fulfillment Reports */}
            {analyticsSubtab === "fulfillment" && (
              <div className="space-y-4">
                <Card className="p-6 bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                  <h4 className="font-extrabold text-base text-slate-900 tracking-tight flex items-center gap-2">
                    <CheckCheck className="w-5 h-5 text-emerald-600" />
                    <span>Fulfillment Performance & Response Records</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                      <span className="text-[10px] font-bold uppercase text-emerald-800">Total Fulfillments</span>
                      <h4 className="text-2xl font-extrabold text-emerald-700 mt-1">{fulfillments.length}</h4>
                      <p className="text-[10px] text-emerald-600 mt-0.5">Recorded transfusions</p>
                    </div>

                    <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
                      <span className="text-[10px] font-bold uppercase text-[#0F75BC]">Total Units Fulfilled</span>
                      <h4 className="text-2xl font-extrabold text-[#0F75BC] mt-1">{stats.bloodUnitsFulfilled ?? 0}</h4>
                      <p className="text-[10px] text-blue-600 mt-0.5">Transfused to patients</p>
                    </div>

                    <div className="p-4 rounded-xl bg-purple-50 border border-purple-200">
                      <span className="text-[10px] font-bold uppercase text-purple-800">Avg Units per Patient</span>
                      <h4 className="text-2xl font-extrabold text-purple-700 mt-1">
                        {fulfillments.length > 0
                          ? (stats.bloodUnitsFulfilled / fulfillments.length).toFixed(1)
                          : "1.0"}
                      </h4>
                      <p className="text-[10px] text-purple-600 mt-0.5">Units / transfusion</p>
                    </div>
                  </div>
                </Card>
              </div>
            )}
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {/* 10. USER FEEDBACK & COMPLAINTS TAB */}
        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {activeTab === "feedback" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">User Feedback & Complaints Management</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Review feedback submissions from donors and hospitals, provide administrator responses, and update statuses.
                </p>
              </div>
            </div>

            <Card className="shadow-sm border-slate-200 rounded-2xl bg-white overflow-hidden">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[900px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold tracking-wider text-[11px]">
                      <tr>
                        <th className="px-4 py-3.5">User / Hospital</th>
                        <th className="px-4 py-3.5">Rating</th>
                        <th className="px-4 py-3.5">Category</th>
                        <th className="px-4 py-3.5">Message</th>
                        <th className="px-4 py-3.5">Date</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-4 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {feedback.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="text-center py-8 text-slate-400 font-medium">
                            No feedback submissions found.
                          </td>
                        </tr>
                      ) : (
                        feedback.map((fb) => (
                          <tr key={fb.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-4 py-3.5 align-middle">
                              <p className="font-extrabold text-slate-900">{fb.name || "Anonymous User"}</p>
                              <p className="text-slate-400 text-[10px]">{fb.email || "No email"}</p>
                            </td>

                            <td className="px-4 py-3.5 align-middle">
                              <div className="flex items-center text-amber-400">
                                {Array.from({ length: 5 }).map((_, i) => (
                                  <Star
                                    key={i}
                                    className={`w-3.5 h-3.5 ${i < (fb.rating || 0) ? "fill-current" : "text-slate-200"}`}
                                  />
                                ))}
                              </div>
                            </td>

                            <td className="px-4 py-3.5 align-middle font-bold text-slate-700">
                              {fb.category || "General"}
                            </td>

                            <td className="px-4 py-3.5 align-middle max-w-xs truncate text-slate-700 font-medium">
                              {fb.message}
                            </td>

                            <td className="px-4 py-3.5 align-middle font-mono text-slate-500">
                              {fb.createdAt ? new Date(fb.createdAt).toLocaleDateString() : "Recent"}
                            </td>

                            <td className="px-4 py-3.5 align-middle">{getStatusBadge(fb.status || "new")}</td>

                            <td className="px-4 py-3.5 align-middle text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setSelectedFeedback(fb);
                                  setFeedbackResponseText(fb.adminResponse || "");
                                  setFeedbackStatusUpdate(fb.status === "new" ? "reviewed" : fb.status || "reviewed");
                                }}
                                className="h-7 px-3 text-xs font-bold border-slate-200 text-[#0F75BC] hover:bg-blue-50"
                              >
                                Respond / Review
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {/* 11. ADMIN AUDIT LOGS TAB */}
        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {activeTab === "audit_logs" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">Administrator Audit Logs</h3>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  Complete immutable administrative action records for governance and compliance.
                </p>
              </div>
            </div>

            {/* Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  type="text"
                  placeholder="Search audit action, target, admin name..."
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  className="pl-9 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-semibold"
                />
              </div>

              <select
                value={auditTargetFilter}
                onChange={(e) => setAuditTargetFilter(e.target.value)}
                className="h-10 px-3 text-xs font-bold rounded-xl bg-slate-50 border border-slate-200 text-slate-700 outline-none"
              >
                <option value="All">All Target Types</option>
                <option value="Hospital">Hospital</option>
                <option value="Donor">Donor</option>
                <option value="BloodRequest">Blood Request</option>
                <option value="Inventory">Inventory</option>
                <option value="UserAccount">User Account</option>
                <option value="Settings">Settings</option>
              </select>
            </div>

            <Card className="shadow-sm border-slate-200 rounded-2xl bg-white overflow-hidden">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[950px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold tracking-wider text-[11px]">
                      <tr>
                        <th className="px-4 py-3.5">Timestamp</th>
                        <th className="px-4 py-3.5">Administrator</th>
                        <th className="px-4 py-3.5">Action</th>
                        <th className="px-4 py-3.5">Target Type & Entity</th>
                        <th className="px-4 py-3.5">State Transition (Prev ➔ New)</th>
                        <th className="px-4 py-3.5">Details & Rationale</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {auditLogs
                        .filter((log) => {
                          const q = auditSearch.toLowerCase().trim();
                          const matchesQ =
                            !q ||
                            (log.action || "").toLowerCase().includes(q) ||
                            (log.targetName || "").toLowerCase().includes(q) ||
                            (log.adminName || "").toLowerCase().includes(q) ||
                            (log.details || "").toLowerCase().includes(q);

                          const matchesTarget = auditTargetFilter === "All" || log.targetType === auditTargetFilter;
                          return matchesQ && matchesTarget;
                        })
                        .map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-4 py-3.5 align-middle font-mono text-slate-500 whitespace-nowrap">
                              {new Date(log.timestamp).toLocaleString()}
                            </td>
                            <td className="px-4 py-3.5 align-middle font-extrabold text-slate-900">
                              {log.adminName}
                            </td>
                            <td className="px-4 py-3.5 align-middle">
                              <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-bold text-xs">
                                {log.action}
                              </Badge>
                            </td>
                            <td className="px-4 py-3.5 align-middle">
                              <p className="font-extrabold text-slate-900">{log.targetName}</p>
                              <p className="text-[10px] font-mono text-slate-400">{log.targetType}</p>
                            </td>
                            <td className="px-4 py-3.5 align-middle font-mono text-xs">
                              {log.previousValue && log.newValue ? (
                                <span>
                                  <span className="text-slate-500 line-through">{log.previousValue}</span> ➔{" "}
                                  <span className="text-emerald-600 font-bold">{log.newValue}</span>
                                </span>
                              ) : log.newValue ? (
                                <span className="text-emerald-600 font-bold">{log.newValue}</span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="px-4 py-3.5 align-middle text-slate-600 font-medium max-w-xs">
                              {log.details}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {/* 12. ADMIN SETTINGS & USER ACCOUNTS TAB */}
        {/* ═════════════════════════════════════════════════════════════════════════════ */}
        {activeTab === "settings" && (
          <div className="space-y-8">
            <div>
              <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">System Governance & User Account Management</h3>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Manage administrative user access, oversee hospital and donor accounts with strict role separation, and configure AI settings.
              </p>
            </div>

            {/* Admin Accounts Management */}
            <Card className="shadow-sm border-slate-200 rounded-2xl bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-base text-slate-900 tracking-tight flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#0F75BC]" />
                    <span>Authorized Administrator Accounts</span>
                  </h4>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">Strict role separation: Admin accounts cannot be converted to Hospital/Donor accounts.</p>
                </div>
                <Button
                  size="sm"
                  onClick={() => setCreatingAdmin(true)}
                  className="bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-extrabold text-xs h-9 px-4 rounded-xl gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Create Admin</span>
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                    <tr>
                      <th className="px-4 py-2.5">Name</th>
                      <th className="px-4 py-2.5">Username</th>
                      <th className="px-4 py-2.5">Email</th>
                      <th className="px-4 py-2.5">Role</th>
                      <th className="px-4 py-2.5">Created At</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {userAccounts.admins.map((admin) => (
                      <tr key={admin.id}>
                        <td className="px-4 py-3 font-extrabold text-slate-900">{admin.name}</td>
                        <td className="px-4 py-3 font-mono text-slate-700">{admin.username}</td>
                        <td className="px-4 py-3 text-slate-600">{admin.email}</td>
                        <td className="px-4 py-3">
                          <Badge className="bg-blue-50 text-[#0F75BC] border-blue-200 font-extrabold text-[10px]">
                            {admin.id === "admin_root" ? "ROOT ADMIN" : "ADMIN"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-400">
                          {admin.createdAt ? new Date(admin.createdAt).toLocaleDateString() : "Primary"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {admin.id !== "admin_root" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setDeletingAdmin(admin)}
                              className="h-7 px-2.5 text-xs font-bold border-red-200 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5 mr-1" />
                              Delete
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            {/* AI Assistant Configuration */}
            <Card className="shadow-sm border-slate-200 rounded-2xl bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-base text-slate-900 tracking-tight flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-amber-500" />
                    <span>AI Assistant & Medical Chatbot Global Settings</span>
                  </h4>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">Toggle and configure the MediFind AI blood donation assistant.</p>
                </div>
                <label className="flex items-center gap-2 cursor-pointer font-bold text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={aiEnabled}
                    onChange={(e) => setAiEnabled(e.target.checked)}
                    className="w-4 h-4 rounded text-[#0F75BC]"
                  />
                  <span>AI Assistant Enabled</span>
                </label>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 uppercase">System Prompt Instructions</label>
                <textarea
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Enter system prompt for AI medical assistant..."
                  className="w-full min-h-[120px] p-3 text-xs font-mono rounded-xl bg-slate-50 border border-slate-200 text-slate-800 outline-none focus:ring-2 focus:ring-[#0F75BC]"
                />
              </div>

              <div className="flex justify-end">
                <Button
                  onClick={handleSaveAISettings}
                  className="bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-extrabold text-xs h-10 px-6 rounded-xl cursor-pointer"
                >
                  Save AI Settings
                </Button>
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* ═════════════════════════════════════════════════════════════════════════════ */}
      {/* DIALOGS & ACTION MODALS */}
      {/* ═════════════════════════════════════════════════════════════════════════════ */}

      {/* 1. Hospital Details Modal */}
      <Dialog open={!!selectedHospital} onOpenChange={(open) => !open && setSelectedHospital(null)}>
        <DialogContent className="sm:max-w-lg rounded-2xl bg-white p-6">
          <DialogHeader className="pb-3 border-b border-slate-100">
            <DialogTitle className="text-lg font-bold text-slate-900">Hospital Facility Details</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Administrative profile for {selectedHospital?.name}
            </DialogDescription>
          </DialogHeader>
          {selectedHospital && (
            <div className="space-y-3 pt-2 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Hospital ID</span>
                  <p className="font-mono font-bold text-slate-800 mt-0.5">{selectedHospital.id}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Status</span>
                  <div className="mt-0.5">{getStatusBadge(selectedHospital.status || "Verified")}</div>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Email</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{selectedHospital.email || "N/A"}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Phone</span>
                  <p className="font-mono font-semibold text-slate-800 mt-0.5">{selectedHospital.phone || "N/A"}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Location</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{selectedHospital.city}, {selectedHospital.state}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Address</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{selectedHospital.address || "Main campus"}</p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 2. Reject Hospital Modal */}
      <AlertDialog open={!!rejectingHospital} onOpenChange={(open) => !open && setRejectingHospital(null)}>
        <AlertDialogContent className="rounded-2xl bg-white p-6 max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-bold text-slate-900">Reject Hospital Application</AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-500">
              Provide a reason for rejecting the application for {rejectingHospital?.name}. Historical record will be preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="py-2 space-y-2 text-xs">
            <label className="font-bold text-slate-700 uppercase text-[10px]">Rejection Reason</label>
            <Input
              type="text"
              placeholder="e.g. License verification failed or documentation incomplete"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              className="h-10 text-xs bg-slate-50 border-slate-200 rounded-xl"
            />
          </div>
          <AlertDialogFooter className="mt-3">
            <AlertDialogCancel className="text-xs h-9 rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmRejectHospital}
              className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs h-9 rounded-xl"
            >
              Confirm Rejection
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 3. Suspend Hospital Modal */}
      <AlertDialog open={!!suspendingHospital} onOpenChange={(open) => !open && setSuspendingHospital(null)}>
        <AlertDialogContent className="rounded-2xl bg-white p-6 max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-bold text-slate-900">Suspend Hospital</AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-500">
              Are you sure you want to suspend {suspendingHospital?.name}? The hospital will not be able to create or accept new blood requests, but all historical records are preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-3">
            <AlertDialogCancel className="text-xs h-9 rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmSuspendHospital}
              className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs h-9 rounded-xl"
            >
              Confirm Suspension
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 4. Edit Hospital Modal */}
      <Dialog open={!!editingHospital} onOpenChange={(open) => !open && setEditingHospital(null)}>
        <DialogContent className="sm:max-w-lg rounded-2xl bg-white p-6">
          <DialogHeader className="pb-3 border-b border-slate-100">
            <DialogTitle className="text-lg font-bold text-slate-900">Edit Hospital Administrative Info</DialogTitle>
          </DialogHeader>
          {editingHospital && (
            <form onSubmit={handleEditHospitalSubmit} className="space-y-3 pt-2 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Hospital Name</label>
                <Input
                  value={editingHospital.name}
                  onChange={(e) => setEditingHospital({ ...editingHospital, name: e.target.value })}
                  required
                  className="h-10 text-xs bg-slate-50 border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Phone Number</label>
                <Input
                  value={editingHospital.phone}
                  onChange={(e) => setEditingHospital({ ...editingHospital, phone: e.target.value })}
                  required
                  className="h-10 text-xs bg-slate-50 border-slate-200 rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">City</label>
                  <Input
                    value={editingHospital.city}
                    onChange={(e) => setEditingHospital({ ...editingHospital, city: e.target.value })}
                    required
                    className="h-10 text-xs bg-slate-50 border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">State</label>
                  <Input
                    value={editingHospital.state}
                    onChange={(e) => setEditingHospital({ ...editingHospital, state: e.target.value })}
                    required
                    className="h-10 text-xs bg-slate-50 border-slate-200 rounded-xl"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setEditingHospital(null)} className="h-9">
                  Cancel
                </Button>
                <Button type="submit" size="sm" className="bg-[#0F75BC] text-white font-bold h-9">
                  Save Changes
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* 5. Donor Details Modal */}
      <Dialog open={!!selectedDonor} onOpenChange={(open) => !open && setSelectedDonor(null)}>
        <DialogContent className="sm:max-w-lg rounded-2xl bg-white p-6">
          <DialogHeader className="pb-3 border-b border-slate-100">
            <DialogTitle className="text-lg font-bold text-slate-900">Donor Profile & Donation Records</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Full record for {selectedDonor?.name}
            </DialogDescription>
          </DialogHeader>
          {selectedDonor && (
            <div className="space-y-3 pt-2 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Donor ID</span>
                  <p className="font-mono font-bold text-slate-800 mt-0.5">{selectedDonor.id}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Blood Group</span>
                  <div className="mt-0.5">{getBloodGroupBadge(selectedDonor.bloodGroup)}</div>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Phone</span>
                  <p className="font-mono font-semibold text-slate-800 mt-0.5">{selectedDonor.phone || "N/A"}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Available Units</span>
                  <p className="font-bold text-emerald-600 mt-0.5">{selectedDonor.availableUnits ?? 1} Unit(s)</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Associated Hospital</span>
                  <p className="font-semibold text-slate-800 mt-0.5">{selectedDonor.preferredHospitalName || "Any Nearest"}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Registration Date</span>
                  <p className="font-mono text-slate-600 mt-0.5">
                    {selectedDonor.registeredAt ? new Date(selectedDonor.registeredAt).toLocaleDateString() : "Recent"}
                  </p>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 6. Suspend Donor Modal */}
      <AlertDialog open={!!suspendingDonor} onOpenChange={(open) => !open && setSuspendingDonor(null)}>
        <AlertDialogContent className="rounded-2xl bg-white p-6 max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-bold text-slate-900">Suspend Donor Account</AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-500">
              Are you sure you want to suspend {suspendingDonor?.name}? This donor will no longer appear in matching lists, but all historical donation records are preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-3">
            <AlertDialogCancel className="text-xs h-9 rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmSuspendDonor}
              className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs h-9 rounded-xl"
            >
              Confirm Suspension
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* 7. Blood Request Details & Multi-Hospital Modal (Section 6) */}
      <Dialog open={!!selectedRequest} onOpenChange={(open) => !open && setSelectedRequest(null)}>
        <DialogContent className="sm:max-w-xl rounded-2xl bg-white p-6">
          <DialogHeader className="pb-3 border-b border-slate-100">
            <DialogTitle className="text-lg font-bold text-slate-900">
              Blood Request & Multi-Hospital Allocations
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Request ID: {selectedRequest?.id} • Patient: {selectedRequest?.patientName}
            </DialogDescription>
          </DialogHeader>
          {selectedRequest && (
            <div className="space-y-4 pt-2 text-xs">
              {/* Patient Core Summary */}
              <div className="grid grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Patient</span>
                  <p className="font-extrabold text-slate-900 mt-0.5">{selectedRequest.patientName || "Patient"}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Blood Group</span>
                  <div className="mt-0.5">{getBloodGroupBadge(selectedRequest.bloodGroup)}</div>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Total Units Required</span>
                  <p className="font-extrabold text-slate-900 mt-0.5">{selectedRequest.unitsRequired} Unit(s)</p>
                </div>
              </div>

              {/* Multi-Hospital Allocations Breakdown (Section 6) */}
              <div className="space-y-2">
                <h5 className="font-extrabold text-xs text-slate-900 uppercase tracking-wider">
                  Participating Hospital Allocations
                </h5>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                      <tr>
                        <th className="px-3 py-2">Hospital Name</th>
                        <th className="px-3 py-2">Requested</th>
                        <th className="px-3 py-2">Provided</th>
                        <th className="px-3 py-2">Remaining</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {Array.isArray(selectedRequest.hospitalResponses) && selectedRequest.hospitalResponses.length > 0 ? (
                        selectedRequest.hospitalResponses.map((hr: any, i: number) => {
                          const reqU = Number(hr.unitsOffered) || Number(selectedRequest.unitsRequired) || 1;
                          const provU = Number(hr.unitsFulfilled) || 0;
                          return (
                            <tr key={i}>
                              <td className="px-3 py-2 font-bold text-slate-900">{hr.name || "Network Hospital"}</td>
                              <td className="px-3 py-2 font-semibold text-slate-700">{reqU} Unit(s)</td>
                              <td className="px-3 py-2 font-bold text-emerald-600">{provU} Unit(s)</td>
                              <td className="px-3 py-2 font-bold text-amber-600">{Math.max(0, reqU - provU)} Unit(s)</td>
                              <td className="px-3 py-2">{getStatusBadge(hr.responseStatus || "Pending")}</td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td className="px-3 py-2 font-bold text-slate-900">{selectedRequest.requestingHospitalName || selectedRequest.hospitalName}</td>
                          <td className="px-3 py-2 font-semibold text-slate-700">{selectedRequest.unitsRequired} Unit(s)</td>
                          <td className="px-3 py-2 font-bold text-emerald-600">{selectedRequest.unitsReceived || 0} Unit(s)</td>
                          <td className="px-3 py-2 font-bold text-amber-600">
                            {Math.max(0, (Number(selectedRequest.unitsRequired) || 1) - (Number(selectedRequest.unitsReceived) || 0))} Unit(s)
                          </td>
                          <td className="px-3 py-2">{getStatusBadge(selectedRequest.status)}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 7b. Patient Details Modal */}
      <Dialog open={!!selectedPatient} onOpenChange={(open) => !open && setSelectedPatient(null)}>
        <DialogContent className="sm:max-w-xl rounded-2xl bg-white p-6">
          <DialogHeader className="pb-3 border-b border-slate-100">
            <DialogTitle className="text-lg font-bold text-slate-900">
              Patient Blood Requirement Details
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Patient: {selectedPatient?.patientName} • Case ID: {selectedPatient?.id}
            </DialogDescription>
          </DialogHeader>
          {selectedPatient && (
            <div className="space-y-4 pt-2 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Blood Group</span>
                  <div className="mt-0.5">{getBloodGroupBadge(selectedPatient.bloodGroup)}</div>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Age / Gender</span>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {selectedPatient.patientAge ? `${selectedPatient.patientAge} yrs` : "—"} / {selectedPatient.patientGender || "—"}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Units Required</span>
                  <p className="font-extrabold text-slate-900 mt-0.5">{selectedPatient.unitsRequired} Unit(s)</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Fulfillment Status</span>
                  <div className="mt-0.5">{getStatusBadge(selectedPatient.fulfillmentStatus)}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Requesting Hospital</span>
                  <p className="font-bold text-slate-900 mt-0.5">{selectedPatient.requestingHospital}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Location / Address</span>
                  <p className="text-slate-700 mt-0.5">{selectedPatient.address}</p>
                </div>
                <div className="col-span-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Clinical Reason / Indication</span>
                  <p className="text-slate-700 italic mt-0.5">"{selectedPatient.reason}"</p>
                </div>
              </div>

              {/* Multi-Hospital Response Breakdown for this Patient */}
              <div className="space-y-2">
                <h5 className="font-extrabold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-[#0F75BC]" />
                  <span>Hospital Allocation Breakdown</span>
                </h5>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                      <tr>
                        <th className="px-3 py-2">Hospital</th>
                        <th className="px-3 py-2">Requested</th>
                        <th className="px-3 py-2">Fulfilled</th>
                        <th className="px-3 py-2">Remaining</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {Array.isArray(selectedPatient.hospitalResponses) && selectedPatient.hospitalResponses.length > 0 ? (
                        selectedPatient.hospitalResponses.map((hr: any, i: number) => {
                          const reqU = Number(hr.unitsOffered) || selectedPatient.unitsRequired;
                          const provU = Number(hr.unitsFulfilled) || (hr.responseStatus === "Fulfilled" ? reqU : 0);
                          return (
                            <tr key={i}>
                              <td className="px-3 py-2 font-bold text-slate-900">{hr.name || "Network Hospital"}</td>
                              <td className="px-3 py-2 font-semibold text-slate-700">{reqU} Unit(s)</td>
                              <td className="px-3 py-2 font-bold text-emerald-600">{provU} Unit(s)</td>
                              <td className="px-3 py-2 font-bold text-amber-600">{Math.max(0, reqU - provU)} Unit(s)</td>
                              <td className="px-3 py-2">{getStatusBadge(hr.responseStatus || (provU >= reqU ? "Fulfilled" : "Pending"))}</td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td className="px-3 py-2 font-bold text-slate-900">{selectedPatient.requestingHospital}</td>
                          <td className="px-3 py-2 font-semibold text-slate-700">{selectedPatient.unitsRequired} Unit(s)</td>
                          <td className="px-3 py-2 font-bold text-emerald-600">{selectedPatient.unitsReceived} Unit(s)</td>
                          <td className="px-3 py-2 font-bold text-amber-600">{selectedPatient.unitsRemaining} Unit(s)</td>
                          <td className="px-3 py-2">{getStatusBadge(selectedPatient.fulfillmentStatus)}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 8. Change Request Status Modal */}
      <Dialog open={!!statusChangeRequest} onOpenChange={(open) => !open && setStatusChangeRequest(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl bg-white p-6">
          <DialogHeader className="pb-3 border-b border-slate-100">
            <DialogTitle className="text-lg font-bold text-slate-900">Change Request Status</DialogTitle>
          </DialogHeader>
          {statusChangeRequest && (
            <div className="space-y-3 pt-2 text-xs">
              <p className="font-medium text-slate-600">
                Update status for Request #{statusChangeRequest.id} (Patient: {statusChangeRequest.patientName})
              </p>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Select New Status</label>
                <select
                  value={newRequestStatus}
                  onChange={(e) => setNewRequestStatus(e.target.value)}
                  className="w-full h-10 px-3 text-xs font-bold rounded-xl bg-slate-50 border border-slate-200 text-slate-800"
                >
                  <option value="Active">Active</option>
                  <option value="Pending">Pending</option>
                  <option value="Partially Fulfilled">Partially Fulfilled</option>
                  <option value="Fulfilled">Fulfilled</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="No Longer Required">No Longer Required</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button variant="outline" size="sm" onClick={() => setStatusChangeRequest(null)} className="h-9">
                  Cancel
                </Button>
                <Button onClick={handleUpdateRequestStatusSubmit} size="sm" className="bg-[#0F75BC] text-white font-bold h-9">
                  Update Status
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 9. Adjust Inventory Modal */}
      <Dialog open={!!adjustingStock} onOpenChange={(open) => !open && setAdjustingStock(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl bg-white p-6">
          <DialogHeader className="pb-3 border-b border-slate-100">
            <DialogTitle className="text-lg font-bold text-slate-900">Adjust Blood Stock (Audit Logged)</DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              {adjustingStock?.hospitalName} — Blood Group {adjustingStock?.bloodGroup}
            </DialogDescription>
          </DialogHeader>
          {adjustingStock && (
            <form onSubmit={handleAdjustStockSubmit} className="space-y-3 pt-2 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Available Units in Stock</label>
                <Input
                  type="number"
                  min={0}
                  value={newStockAvailable}
                  onChange={(e) => setNewStockAvailable(parseInt(e.target.value) || 0)}
                  required
                  className="h-10 text-xs bg-slate-50 border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Reserved Units</label>
                <Input
                  type="number"
                  min={0}
                  value={newStockReserved}
                  onChange={(e) => setNewStockReserved(parseInt(e.target.value) || 0)}
                  required
                  className="h-10 text-xs bg-slate-50 border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Adjustment Reason (Audit Requirement)</label>
                <Input
                  type="text"
                  placeholder="e.g. Physical inventory count reconciliation"
                  value={stockAdjustmentReason}
                  onChange={(e) => setStockAdjustmentReason(e.target.value)}
                  className="h-10 text-xs bg-slate-50 border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="outline" size="sm" onClick={() => setAdjustingStock(null)} className="h-9">
                  Cancel
                </Button>
                <Button type="submit" size="sm" className="bg-[#0F75BC] text-white font-bold h-9">
                  Save Stock & Log Audit
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* 10. Respond to Feedback Modal */}
      <Dialog open={!!selectedFeedback} onOpenChange={(open) => !open && setSelectedFeedback(null)}>
        <DialogContent className="sm:max-w-lg rounded-2xl bg-white p-6">
          <DialogHeader className="pb-3 border-b border-slate-100">
            <DialogTitle className="text-lg font-bold text-slate-900">Feedback Review & Administrator Response</DialogTitle>
          </DialogHeader>
          {selectedFeedback && (
            <div className="space-y-3 pt-2 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                <p className="font-bold text-slate-900">{selectedFeedback.name || "User"} ({selectedFeedback.email || "No email"})</p>
                <p className="text-slate-700 italic">"{selectedFeedback.message}"</p>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Update Status</label>
                <select
                  value={feedbackStatusUpdate}
                  onChange={(e) => setFeedbackStatusUpdate(e.target.value as any)}
                  className="w-full h-10 px-3 text-xs font-bold rounded-xl bg-slate-50 border border-slate-200 text-slate-800"
                >
                  <option value="new">New</option>
                  <option value="reviewed">Reviewed</option>
                  <option value="planned">Planned</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Administrator Response Note</label>
                <textarea
                  value={feedbackResponseText}
                  onChange={(e) => setFeedbackResponseText(e.target.value)}
                  placeholder="Enter administrator response message..."
                  className="w-full min-h-[80px] p-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-800 outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <Button variant="outline" size="sm" onClick={() => setSelectedFeedback(null)} className="h-9">
                  Cancel
                </Button>
                <Button onClick={handleFeedbackResponseSubmit} size="sm" className="bg-[#0F75BC] text-white font-bold h-9">
                  Save Response
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* 11. Create Admin Account Modal */}
      <Dialog open={creatingAdmin} onOpenChange={setCreatingAdmin}>
        <DialogContent className="sm:max-w-md rounded-2xl bg-white p-6">
          <DialogHeader className="pb-3 border-b border-slate-100">
            <DialogTitle className="text-lg font-bold text-slate-900">Create Administrator Account</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateAdminSubmit} className="space-y-3 pt-2 text-xs">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Admin Full Name</label>
              <Input
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                required
                className="h-10 text-xs bg-slate-50 border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Username</label>
              <Input
                value={newAdminUsername}
                onChange={(e) => setNewAdminUsername(e.target.value)}
                required
                className="h-10 text-xs bg-slate-50 border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Email Address</label>
              <Input
                type="email"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                required
                className="h-10 text-xs bg-slate-50 border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Password</label>
              <Input
                type="password"
                value={newAdminPassword}
                onChange={(e) => setNewAdminPassword(e.target.value)}
                required
                className="h-10 text-xs bg-slate-50 border-slate-200 rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="outline" size="sm" onClick={() => setCreatingAdmin(false)} className="h-9">
                Cancel
              </Button>
              <Button type="submit" size="sm" className="bg-[#0F75BC] text-white font-bold h-9">
                Create Admin
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* 12. Delete Admin Modal */}
      <AlertDialog open={!!deletingAdmin} onOpenChange={(open) => !open && setDeletingAdmin(null)}>
        <AlertDialogContent className="rounded-2xl bg-white p-6 max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg font-bold text-slate-900">Delete Administrator</AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-slate-500">
              Are you sure you want to permanently remove admin account "{deletingAdmin?.name}" ({deletingAdmin?.username})?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-3">
            <AlertDialogCancel className="text-xs h-9 rounded-xl">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAdminSubmit}
              className="bg-red-600 hover:bg-red-700 text-white font-bold text-xs h-9 rounded-xl"
            >
              Confirm Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
}
