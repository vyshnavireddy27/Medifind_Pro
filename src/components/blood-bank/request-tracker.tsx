import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Activity,
  Droplets,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Building2,
  User,
  Phone,
  Mail,
  Smartphone,
  Calendar,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  ShieldCheck,
  FileText,
  RotateCcw,
  PlusCircle,
  ArrowRight,
  ExternalLink,
  XCircle,
  HeartPulse,
  Info,
  AlertCircle,
  Layers,
  MapPin,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import {
  getAllBloodRequests,
  getCommunicationLogs,
  isToday,
  type BloodRequest,
  type HospitalResponse,
  type BloodCommunicationLog,
  type CommunicationLog,
} from "@/lib/blood-bank.functions";

// Safe date/time formatter: e.g. "24 Sept 2026, 02:06 PM"
function formatDateTime(dateStr?: string | Date | null): string {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return String(dateStr);
  }
}

// Format date only: e.g. "24 Sept 2026"
function formatDateOnly(dateStr?: string | Date | null): string {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return String(dateStr);
  }
}

// ── Status Calculations ────────────────────────────────────────────────────────

export function computeOverallRequestStatus(req: BloodRequest): {
  statusText: string;
  badgeClass: string;
  isFulfilled: boolean;
  isPartiallyFulfilled: boolean;
  isEmergency: boolean;
} {
  const isEmergency = req.priority === "Emergency" || req.priority === "Critical";
  const unitsReq = req.unitsRequired || 0;
  const unitsRec = req.unitsReceived || 0;

  if (req.status === "Cancelled") {
    return {
      statusText: "Cancelled",
      badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
      isFulfilled: false,
      isPartiallyFulfilled: false,
      isEmergency,
    };
  }

  if (req.status === "Expired") {
    return {
      statusText: "Expired",
      badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
      isFulfilled: false,
      isPartiallyFulfilled: false,
      isEmergency,
    };
  }

  if (unitsRec >= unitsReq && unitsReq > 0) {
    return {
      statusText: isEmergency ? "Emergency — Fulfilled" : "Fully Fulfilled",
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200 font-extrabold",
      isFulfilled: true,
      isPartiallyFulfilled: false,
      isEmergency,
    };
  }

  if (unitsRec > 0 && unitsRec < unitsReq) {
    return {
      statusText: "Partially Fulfilled",
      badgeClass: "bg-amber-50 text-amber-700 border-amber-200 font-bold",
      isFulfilled: false,
      isPartiallyFulfilled: true,
      isEmergency,
    };
  }

  // unitsRec === 0
  if (isEmergency) {
    return {
      statusText: "Emergency — Pending",
      badgeClass: "bg-red-50 text-red-700 border-red-200 font-extrabold",
      isFulfilled: false,
      isPartiallyFulfilled: false,
      isEmergency: true,
    };
  }

  return {
    statusText: "Pending",
    badgeClass: "bg-blue-50 text-[#0F75BC] border-blue-200 font-bold",
    isFulfilled: false,
    isPartiallyFulfilled: false,
    isEmergency: false,
  };
}

export function computeHospitalRequestStatus(
  hr: HospitalResponse,
  req: BloodRequest
): {
  statusText: string;
  badgeClass: string;
} {
  const isOverallFull =
    req.status === "Fulfilled" ||
    (req.unitsReceived !== undefined && req.unitsReceived >= req.unitsRequired && req.unitsRequired > 0);

  const requestedUnits = hr.unitsOffered || req.unitsRequired || 0;
  const receivedUnits =
    hr.unitsFulfilled !== undefined
      ? hr.unitsFulfilled
      : hr.responseStatus === "Fulfilled"
        ? requestedUnits
        : 0;

  // 1. If this hospital fulfilled all units requested from it:
  if (
    hr.responseStatus === "Fulfilled" ||
    (receivedUnits >= requestedUnits && requestedUnits > 0)
  ) {
    return {
      statusText: "Fulfilled",
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200 font-extrabold",
    };
  }

  // 2. If another hospital fulfilled the patient's complete requirement and this hospital supplied 0 units:
  if (
    hr.responseStatus === "No Longer Required" ||
    hr.responseStatus === "Request Fulfilled – No Further Action Required" ||
    (isOverallFull && receivedUnits === 0)
  ) {
    return {
      statusText: "No Longer Required",
      badgeClass: "bg-slate-100 text-slate-500 border-slate-200 font-semibold",
    };
  }

  // 3. If hospital supplied some but not all requested units:
  if (
    (receivedUnits > 0 && receivedUnits < requestedUnits) ||
    hr.responseStatus === "Partially Fulfilled" ||
    hr.contactStatus === "Partially Fulfilled"
  ) {
    return {
      statusText: "Partially Fulfilled",
      badgeClass: "bg-amber-50 text-amber-700 border-amber-200 font-bold",
    };
  }

  // 4. If hospital declined / rejected:
  if (
    hr.responseStatus === "Rejected" ||
    hr.responseStatus === "Blood Not Available" ||
    hr.contactStatus === "Declined"
  ) {
    return {
      statusText: "Declined",
      badgeClass: "bg-red-50 text-red-600 border-red-200 font-semibold",
    };
  }

  // 5. If hospital dispatched:
  if (
    hr.responseStatus === "Blood Dispatched" ||
    hr.contactStatus === "Dispatched"
  ) {
    return {
      statusText: "Dispatched",
      badgeClass: "bg-purple-50 text-purple-700 border-purple-200 font-bold",
    };
  }

  // 6. If hospital accepted:
  if (
    hr.responseStatus === "Accepted" ||
    hr.responseStatus === "Blood Available" ||
    hr.contactStatus === "Accepted"
  ) {
    return {
      statusText: "Accepted",
      badgeClass: "bg-teal-50 text-teal-700 border-teal-200 font-bold",
    };
  }

  // 7. If hospital has not supplied any units:
  return {
    statusText: "Requested",
    badgeClass: "bg-blue-50 text-[#0F75BC] border-blue-200 font-extrabold",
  };
}

export function getHospitalCommunicationDetails(
  req: BloodRequest,
  hospitalId: string,
  hospitalName: string,
  allCommLogs: BloodCommunicationLog[]
): {
  emailStatus: "Sent" | "Failed" | "Unavailable" | "Not Sent";
  smsStatus: "Sent" | "Failed" | "Unavailable" | "Not Sent";
  lastCommunication: string;
  lastUpdated: string;
} {
  const normHospName = (hospitalName || "").toLowerCase().trim();

  // Find communication logs for this request and hospital
  const matchingCommLogs = allCommLogs.filter(
    (l) =>
      l.requestId === req.id &&
      (l.hospitalId === hospitalId ||
        (normHospName && l.hospitalName?.toLowerCase().trim() === normHospName))
  );

  // Also check request.communicationHistory
  const reqHistory = (req.communicationHistory || []).filter(
    (h) =>
      h.hospitalId === hospitalId ||
      (normHospName && h.hospitalName?.toLowerCase().trim() === normHospName)
  );

  let emailStatus: "Sent" | "Failed" | "Unavailable" | "Not Sent" = "Not Sent";
  let smsStatus: "Sent" | "Failed" | "Unavailable" | "Not Sent" = "Not Sent";

  // Check email status
  const emailLog = matchingCommLogs.find(
    (l) => l.emailStatus || l.type === "Email" || (l.emailRecipient && l.emailRecipient !== "Unavailable")
  );
  if (emailLog) {
    if (emailLog.emailStatus === "Sent") emailStatus = "Sent";
    else if (emailLog.emailStatus === "Failed") emailStatus = "Failed";
    else if (emailLog.emailStatus === "Unavailable") emailStatus = "Unavailable";
    else if (emailLog.deliveryStatus === "Sent" || emailLog.status === "Sent" || emailLog.status === "Completed") emailStatus = "Sent";
    else if (emailLog.deliveryStatus === "Failed" || emailLog.status === "Failed") emailStatus = "Failed";
  } else {
    const historyEmail = reqHistory.find(
      (h) => h.type === "Email" || h.details?.toLowerCase().includes("email")
    );
    if (historyEmail) {
      if (historyEmail.status === "Sent" || historyEmail.status === "Completed") emailStatus = "Sent";
      else if (historyEmail.status === "Failed" || historyEmail.details?.includes("Status: Failed") || historyEmail.details?.includes("Unavailable")) emailStatus = "Failed";
    }
  }

  // Check SMS status
  const smsLog = matchingCommLogs.find(
    (l) => l.smsStatus || l.type === "SMS Alert" || (l.smsRecipient && l.smsRecipient !== "Unavailable")
  );
  if (smsLog) {
    if (smsLog.smsStatus === "Sent") smsStatus = "Sent";
    else if (smsLog.smsStatus === "Failed") smsStatus = "Failed";
    else if (smsLog.smsStatus === "Unavailable") smsStatus = "Unavailable";
    else if (smsLog.deliveryStatus === "Sent" || smsLog.status === "Sent" || smsLog.status === "Completed") smsStatus = "Sent";
    else if (smsLog.deliveryStatus === "Failed" || smsLog.status === "Failed") smsStatus = "Failed";
  } else {
    const historySms = reqHistory.find(
      (h) => h.type === "SMS Alert" || h.details?.toLowerCase().includes("sms")
    );
    if (historySms) {
      if (historySms.status === "Sent" || historySms.status === "Completed") smsStatus = "Sent";
      else if (historySms.status === "Failed" || historySms.details?.includes("Status: Failed") || historySms.details?.includes("Unavailable")) smsStatus = "Failed";
    }
  }

  // Last communication timestamp
  const allTimestamps: number[] = [];
  matchingCommLogs.forEach((l) => {
    if (l.timestamp) {
      const t = new Date(l.timestamp).getTime();
      if (!isNaN(t)) allTimestamps.push(t);
    }
  });
  reqHistory.forEach((h) => {
    if (h.timestamp) {
      const t = new Date(h.timestamp).getTime();
      if (!isNaN(t)) allTimestamps.push(t);
    }
  });

  const lastCommTimestamp =
    allTimestamps.length > 0
      ? new Date(Math.max(...allTimestamps)).toISOString()
      : req.createdAt;
  const lastUpdatedTimestamp = req.updatedAt || req.createdAt;

  return {
    emailStatus,
    smsStatus,
    lastCommunication: lastCommTimestamp,
    lastUpdated: lastUpdatedTimestamp,
  };
}

// ── Normalizes Hospital Responses ─────────────────────────────────────────────
function normalizeHospitalResponses(req: BloodRequest): HospitalResponse[] {
  if (Array.isArray(req.hospitalResponses) && req.hospitalResponses.length > 0) {
    return req.hospitalResponses;
  }

  // Fallback if request only had donorHospitalId or hospitalName
  const targetId = req.donorHospitalId || "hosp_target";
  const targetName = req.hospitalName || "Partner Hospital";
  const targetAddr = req.hospitalLocation || req.city || "";
  const unitsReq = req.unitsRequired || 1;
  const unitsRec = req.unitsReceived || 0;

  return [
    {
      hospitalId: targetId,
      name: targetName,
      address: targetAddr,
      city: req.city,
      lat: 20.0,
      lng: 77.0,
      distance: 0,
      contactStatus: req.status === "Fulfilled" ? "Received" : "Notification Sent",
      responseStatus: req.status === "Fulfilled" ? "Fulfilled" : "Pending",
      unitsOffered: unitsReq,
      unitsFulfilled: unitsRec,
      lastContactTime: req.updatedAt || req.createdAt,
    },
  ];
}

type RequestTrackerProps = {
  hospitalSession?: any;
  onCreateRequestClick?: () => void;
};

export function RequestTracker({ hospitalSession, onCreateRequestClick }: RequestTrackerProps) {
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [communicationLogs, setCommunicationLogs] = useState<BloodCommunicationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [filterBloodGroup, setFilterBloodGroup] = useState("All");
  const [filterPriority, setFilterPriority] = useState("All");
  const [filterRequestStatus, setFilterRequestStatus] = useState("All");
  const [filterFulfillmentStatus, setFilterFulfillmentStatus] = useState("All");
  const [datePreset, setDatePreset] = useState("All Dates");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Expand state (set of expanded request IDs)
  const [expandedRequestIds, setExpandedRequestIds] = useState<Set<string>>(new Set());

  // Copy tracking state
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Quick lookup input state
  const [quickLookupId, setQuickLookupId] = useState("");

  // ── Data Fetching ─────────────────────────────────────────────────────────
  const fetchData = useCallback(
    async (showLoadingSpinner = true) => {
      if (showLoadingSpinner) {
        setIsRefreshing(true);
      }
      try {
        const [allReqsRes, logsRes] = await Promise.allSettled([
          getAllBloodRequests(),
          getCommunicationLogs(),
        ]);

        const allReqs: BloodRequest[] =
          allReqsRes.status === "fulfilled" && Array.isArray(allReqsRes.value)
            ? allReqsRes.value
            : [];

        const allLogs: BloodCommunicationLog[] =
          logsRes.status === "fulfilled" && Array.isArray(logsRes.value)
            ? logsRes.value
            : [];

        // Filter requests created by or associated with this hospital
        const myRequests = allReqs.filter((r) => {
          if (!hospitalSession) return true;
          const matchId =
            (hospitalSession.id && r.requestingHospitalId === hospitalSession.id) ||
            (hospitalSession.id && r.hospitalId === hospitalSession.id);
          const matchName =
            hospitalSession.name &&
            r.hospitalName &&
            r.hospitalName.toLowerCase().trim() === hospitalSession.name.toLowerCase().trim();
          const matchReqName =
            hospitalSession.name &&
            r.requestingHospitalName &&
            r.requestingHospitalName.toLowerCase().trim() === hospitalSession.name.toLowerCase().trim();
          const matchEmail =
            hospitalSession.email &&
            r.hospitalEmail &&
            r.hospitalEmail.toLowerCase().trim() === hospitalSession.email.toLowerCase().trim();

          return matchId || matchName || matchReqName || matchEmail;
        });

        // Sort newest first
        const displayList = myRequests.length > 0 ? myRequests : allReqs;
        displayList.sort((a, b) => {
          const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return tB - tA;
        });

        setRequests(displayList);
        setCommunicationLogs(allLogs);
      } catch (err) {
        console.error("[RequestTracker] Failed to load track request data:", err);
      } finally {
        setLoading(false);
        setIsRefreshing(false);
      }
    },
    [hospitalSession]
  );

  useEffect(() => {
    fetchData(true);
  }, [hospitalSession]);

  // Real-time Background Polling (every 4 seconds for live reactive status updates)
  useEffect(() => {
    const interval = setInterval(() => {
      fetchData(false);
    }, 4000);
    return () => clearInterval(interval);
  }, [fetchData]);

  // ── Expansion Handlers ───────────────────────────────────────────────────
  const toggleExpand = (reqId: string) => {
    setExpandedRequestIds((prev) => {
      const next = new Set(prev);
      if (next.has(reqId)) {
        next.delete(reqId);
      } else {
        next.add(reqId);
      }
      return next;
    });
  };

  const handleCopyId = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    toast.success("Request ID copied to clipboard!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleQuickLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const id = quickLookupId.trim();
    if (!id) return;
    setSearchQuery(id);
    // Expand the found request automatically
    const match = requests.find((r) => r.id.toLowerCase() === id.toLowerCase());
    if (match) {
      setExpandedRequestIds((prev) => new Set(prev).add(match.id));
      toast.success(`Found Request #${match.id}`);
    } else {
      toast.info(`Searching for "${id}"...`);
    }
  };

  // ── Date Filter Calculation ──────────────────────────────────────────────
  const isWithinDateFilter = (
    timestamp?: string,
    preset = "All Dates",
    from = "",
    to = ""
  ): boolean => {
    if (preset === "All Dates" || preset === "All") {
      if (!from && !to) return true;
    }
    if (!timestamp) return false;
    const d = new Date(timestamp);
    if (isNaN(d.getTime())) return false;

    const now = new Date();

    if (preset === "Today") {
      return isToday(timestamp);
    }

    if (preset === "Yesterday") {
      const yest = new Date(now);
      yest.setDate(yest.getDate() - 1);
      return (
        d.getFullYear() === yest.getFullYear() &&
        d.getMonth() === yest.getMonth() &&
        d.getDate() === yest.getDate()
      );
    }

    if (preset === "Last 7 Days") {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      return d.getTime() >= start.getTime() && d.getTime() <= end.getTime();
    }

    if (preset === "Last 30 Days") {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      return d.getTime() >= start.getTime() && d.getTime() <= end.getTime();
    }

    if (preset === "Custom Range" || from || to) {
      if (from) {
        const [fYear, fMonth, fDay] = from.split("-").map(Number);
        const start = new Date(fYear, fMonth - 1, fDay, 0, 0, 0, 0);
        if (d.getTime() < start.getTime()) return false;
      }
      if (to) {
        const [tYear, tMonth, tDay] = to.split("-").map(Number);
        const end = new Date(tYear, tMonth - 1, tDay, 23, 59, 59, 999);
        if (d.getTime() > end.getTime()) return false;
      }
      return true;
    }

    return true;
  };

  const isFilterActive =
    searchQuery.trim() !== "" ||
    filterBloodGroup !== "All" ||
    filterPriority !== "All" ||
    filterRequestStatus !== "All" ||
    filterFulfillmentStatus !== "All" ||
    datePreset !== "All Dates" ||
    fromDate !== "" ||
    toDate !== "";

  const handleClearFilters = () => {
    setSearchQuery("");
    setFilterBloodGroup("All");
    setFilterPriority("All");
    setFilterRequestStatus("All");
    setFilterFulfillmentStatus("All");
    setDatePreset("All Dates");
    setFromDate("");
    setToDate("");
    setQuickLookupId("");
  };

  // ── Multi-Filter Logic ────────────────────────────────────────────────────
  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      const q = searchQuery.toLowerCase().trim();

      // Search matching: Patient Name, Request ID, Hospital Name (including hospitalResponses), Blood Group
      const patientNameStr = (req.patientName || req.patientRef || "").toLowerCase();
      const reqIdStr = (req.id || "").toLowerCase();
      const bloodGroupStr = (req.bloodGroup || "").toLowerCase();
      const reqHospStr = (req.hospitalName || req.requestingHospitalName || "").toLowerCase();

      const responsesHospMatch = Array.isArray(req.hospitalResponses)
        ? req.hospitalResponses.some((h) => (h.name || "").toLowerCase().includes(q))
        : false;

      const matchesSearch =
        !q ||
        patientNameStr.includes(q) ||
        reqIdStr.includes(q) ||
        bloodGroupStr.includes(q) ||
        reqHospStr.includes(q) ||
        responsesHospMatch;

      // Blood Group filter
      const matchesBloodGroup =
        filterBloodGroup === "All" || req.bloodGroup === filterBloodGroup;

      // Priority filter
      const matchesPriority =
        filterPriority === "All" ||
        req.priority?.toLowerCase() === filterPriority.toLowerCase();

      // Status calculation
      const overall = computeOverallRequestStatus(req);

      // Request Status filter
      let matchesRequestStatus = true;
      if (filterRequestStatus !== "All") {
        if (filterRequestStatus === "Fully Fulfilled") {
          matchesRequestStatus = overall.isFulfilled;
        } else if (filterRequestStatus === "Partially Fulfilled") {
          matchesRequestStatus = overall.isPartiallyFulfilled;
        } else if (filterRequestStatus === "Pending") {
          matchesRequestStatus =
            overall.statusText === "Pending" || overall.statusText === "Emergency — Pending";
        } else if (filterRequestStatus === "Emergency — Pending") {
          matchesRequestStatus = overall.statusText === "Emergency — Pending";
        } else if (filterRequestStatus === "Emergency — Fulfilled") {
          matchesRequestStatus = overall.statusText === "Emergency — Fulfilled";
        } else if (filterRequestStatus === "Cancelled") {
          matchesRequestStatus = req.status === "Cancelled";
        } else if (filterRequestStatus === "Expired") {
          matchesRequestStatus = req.status === "Expired";
        }
      }

      // Fulfillment Status filter
      let matchesFulfillmentStatus = true;
      if (filterFulfillmentStatus !== "All") {
        if (filterFulfillmentStatus === "Fully Fulfilled") {
          matchesFulfillmentStatus = overall.isFulfilled;
        } else if (filterFulfillmentStatus === "Partially Fulfilled") {
          matchesFulfillmentStatus = overall.isPartiallyFulfilled;
        } else if (filterFulfillmentStatus === "Not Fulfilled") {
          matchesFulfillmentStatus = !overall.isFulfilled && !overall.isPartiallyFulfilled;
        }
      }

      // Date Filter
      const matchesDate = isWithinDateFilter(req.createdAt, datePreset, fromDate, toDate);

      return (
        matchesSearch &&
        matchesBloodGroup &&
        matchesPriority &&
        matchesRequestStatus &&
        matchesFulfillmentStatus &&
        matchesDate
      );
    });
  }, [
    requests,
    searchQuery,
    filterBloodGroup,
    filterPriority,
    filterRequestStatus,
    filterFulfillmentStatus,
    datePreset,
    fromDate,
    toDate,
  ]);

  // ── KPI Summary Counts ────────────────────────────────────────────────────
  const totalCount = requests.length;
  const fullyFulfilledCount = requests.filter((r) => computeOverallRequestStatus(r).isFulfilled).length;
  const partiallyFulfilledCount = requests.filter((r) => computeOverallRequestStatus(r).isPartiallyFulfilled).length;
  const emergencyPendingCount = requests.filter((r) => {
    const o = computeOverallRequestStatus(r);
    return o.isEmergency && !o.isFulfilled;
  }).length;

  if (loading && requests.length === 0) {
    return (
      <div className="flex h-96 items-center justify-center flex-col gap-4">
        <RefreshCw className="h-10 w-10 animate-spin text-[#0F75BC]" />
        <p className="text-base text-slate-500 font-semibold">Loading Blood Requests Tracker...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-300 pb-16">
      {/* ── 1. Page Header ─────────────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200/80 dark:border-border">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-900/50 flex items-center justify-center text-[#0F75BC] shrink-0 shadow-xs">
            <Activity className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-3xl md:text-4xl font-black text-slate-900 dark:text-foreground tracking-tight">
              Track Requests
            </h1>
            <p className="text-slate-500 dark:text-muted-foreground text-sm md:text-base font-medium mt-0.5">
              Monitor your blood requests and hospital responses.
            </p>
          </div>
        </div>

        {/* Live sync badge + refresh action */}
        <div className="flex items-center gap-3 self-start md:self-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <span>Live Auto-Sync Active</span>
          </div>

          <Button
            variant="outline"
            onClick={() => fetchData(true)}
            disabled={isRefreshing}
            className="h-10 px-4 rounded-xl border-slate-200 dark:border-border font-bold text-slate-700 dark:text-foreground hover:bg-slate-50 dark:hover:bg-accent shadow-xs gap-2 cursor-pointer transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin text-[#0F75BC]" : ""}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* ── 2. KPI Summary Cards ───────────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Total Requests */}
        <Card className="shadow-lg shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[1.75rem] overflow-hidden bg-white dark:bg-card hover:-translate-y-0.5 transition-all duration-200">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-muted-foreground">
                Total Blood Requests
              </p>
              <h3 className="text-3xl font-extrabold text-slate-900 dark:text-foreground mt-1">
                {totalCount}
              </h3>
              <p className="text-[11px] font-semibold text-slate-400 mt-1">Created patient requests</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center text-[#0F75BC] shrink-0">
              <FileText className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        {/* Fully Fulfilled */}
        <Card className="shadow-lg shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[1.75rem] overflow-hidden bg-white dark:bg-card hover:-translate-y-0.5 transition-all duration-200">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-muted-foreground">
                Fully Fulfilled
              </p>
              <h3 className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">
                {fullyFulfilledCount}
              </h3>
              <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-1">100% units received</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-100 dark:border-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        {/* Partially Fulfilled */}
        <Card className="shadow-lg shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[1.75rem] overflow-hidden bg-white dark:bg-card hover:-translate-y-0.5 transition-all duration-200">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-muted-foreground">
                Partially Fulfilled
              </p>
              <h3 className="text-3xl font-extrabold text-amber-600 dark:text-amber-400 mt-1">
                {partiallyFulfilledCount}
              </h3>
              <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 mt-1">Some units received</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-100 dark:border-amber-900/40 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
              <Clock className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        {/* Emergency / Pending */}
        <Card className="shadow-lg shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[1.75rem] overflow-hidden bg-white dark:bg-card hover:-translate-y-0.5 transition-all duration-200">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-muted-foreground">
                Emergency Pending
              </p>
              <h3 className="text-3xl font-extrabold text-red-600 dark:text-red-400 mt-1">
                {emergencyPendingCount}
              </h3>
              <p className="text-[11px] font-semibold text-red-500 mt-1">High priority active cases</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-950/60 border border-red-100 dark:border-red-900/40 flex items-center justify-center text-red-600 dark:text-red-400 shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── 3. Search + Unified Filter Controls ─────────────────────────────── */}
      <Card className="shadow-xl shadow-slate-200/40 dark:shadow-none border border-slate-100 dark:border-border/80 rounded-[2.25rem] bg-white dark:bg-card overflow-hidden">
        <CardContent className="p-6 md:p-8 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-slate-100 dark:border-border/80">
            {/* Search Field */}
            <div className="relative flex-1 min-w-[280px] max-w-xl">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                type="text"
                placeholder="Search by Patient Name, Request ID, Hospital Name, or Blood Group..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-11 rounded-xl bg-slate-50 dark:bg-muted/40 border-slate-200 dark:border-border text-sm font-semibold focus:ring-2 focus:ring-[#0F75BC]"
              />
            </div>

            {/* Quick Request ID Direct Lookup */}
            <form onSubmit={handleQuickLookup} className="flex items-center gap-2">
              <Input
                type="text"
                placeholder="Quick ID (e.g. req_123)"
                value={quickLookupId}
                onChange={(e) => setQuickLookupId(e.target.value)}
                className="h-11 w-44 rounded-xl bg-slate-50 dark:bg-muted/40 border-slate-200 dark:border-border text-xs font-semibold focus:ring-2 focus:ring-[#0F75BC]"
              />
              <Button
                type="submit"
                variant="outline"
                className="h-11 px-4 rounded-xl border-blue-200 text-[#0F75BC] font-bold text-xs hover:bg-blue-50 dark:hover:bg-blue-950/40 shrink-0 cursor-pointer"
              >
                Lookup
              </Button>
            </form>
          </div>

          {/* Unified Filter Dropdowns */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Blood Group Filter */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-muted/40 border border-slate-200 dark:border-border rounded-xl px-2.5 h-11">
              <Droplets className="w-3.5 h-3.5 text-red-500 shrink-0" />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Group</span>
              <select
                value={filterBloodGroup}
                onChange={(e) => setFilterBloodGroup(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-700 dark:text-foreground outline-none cursor-pointer pr-2"
                title="Filter by Blood Group"
              >
                <option value="All">All Blood Groups</option>
                {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            {/* Priority Filter */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-muted/40 border border-slate-200 dark:border-border rounded-xl px-2.5 h-11">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Priority</span>
              <select
                value={filterPriority}
                onChange={(e) => setFilterPriority(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-700 dark:text-foreground outline-none cursor-pointer pr-2"
                title="Filter by Priority"
              >
                <option value="All">All Priorities</option>
                <option value="Emergency">Emergency</option>
                <option value="Critical">Critical</option>
                <option value="Urgent">Urgent</option>
                <option value="Routine">Routine</option>
                <option value="Normal">Normal</option>
              </select>
            </div>

            {/* Request Status Filter */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-muted/40 border border-slate-200 dark:border-border rounded-xl px-2.5 h-11">
              <Activity className="w-3.5 h-3.5 text-[#0F75BC] shrink-0" />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Status</span>
              <select
                value={filterRequestStatus}
                onChange={(e) => setFilterRequestStatus(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-700 dark:text-foreground outline-none cursor-pointer pr-2"
                title="Filter by Request Status"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending / Not Fulfilled</option>
                <option value="Partially Fulfilled">Partially Fulfilled</option>
                <option value="Fully Fulfilled">Fully Fulfilled</option>
                <option value="Emergency — Pending">Emergency — Pending</option>
                <option value="Emergency — Fulfilled">Emergency — Fulfilled</option>
                <option value="Cancelled">Cancelled</option>
                <option value="Expired">Expired</option>
              </select>
            </div>

            {/* Fulfillment Status Filter */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-muted/40 border border-slate-200 dark:border-border rounded-xl px-2.5 h-11">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Fulfillment</span>
              <select
                value={filterFulfillmentStatus}
                onChange={(e) => setFilterFulfillmentStatus(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-700 dark:text-foreground outline-none cursor-pointer pr-2"
                title="Filter by Fulfillment Status"
              >
                <option value="All">All Fulfillment</option>
                <option value="Fully Fulfilled">Fully Fulfilled</option>
                <option value="Partially Fulfilled">Partially Fulfilled</option>
                <option value="Not Fulfilled">Not Fulfilled</option>
              </select>
            </div>

            {/* Date Preset Filter */}
            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-muted/40 border border-slate-200 dark:border-border rounded-xl px-2.5 h-11">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Date</span>
              <select
                value={datePreset}
                onChange={(e) => {
                  const val = e.target.value;
                  setDatePreset(val);
                  if (val !== "Custom Range") {
                    setFromDate("");
                    setToDate("");
                  }
                }}
                className="bg-transparent text-xs font-bold text-slate-700 dark:text-foreground outline-none cursor-pointer pr-2"
                title="Filter by Date Range"
              >
                <option value="All Dates">All Dates</option>
                <option value="Today">Today</option>
                <option value="Yesterday">Yesterday</option>
                <option value="Last 7 Days">Last 7 Days</option>
                <option value="Last 30 Days">Last 30 Days</option>
                <option value="Custom Range">Custom Range</option>
              </select>
            </div>

            {/* Custom Date Pickers (when Custom Range is selected) */}
            {datePreset === "Custom Range" && (
              <div className="flex flex-wrap items-center gap-2 animate-in fade-in-0 duration-150">
                <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-muted/40 border border-slate-200 dark:border-border rounded-xl px-2.5 h-11">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">From</span>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="bg-transparent text-xs font-bold text-slate-700 dark:text-foreground outline-none cursor-pointer"
                    title="From Date"
                  />
                </div>
                <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-muted/40 border border-slate-200 dark:border-border rounded-xl px-2.5 h-11">
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">To</span>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="bg-transparent text-xs font-bold text-slate-700 dark:text-foreground outline-none cursor-pointer"
                    title="To Date"
                  />
                </div>
              </div>
            )}

            {/* Reset All Filters Button */}
            {isFilterActive && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearFilters}
                className="h-11 px-3 text-xs font-bold text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl gap-1.5 cursor-pointer transition-colors"
                title="Reset all active filters"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear Filters</span>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* ── 4. Request List / Table ────────────────────────────────────────── */}
      {filteredRequests.length === 0 ? (
        <Card className="shadow-lg shadow-slate-200/50 dark:shadow-none border border-dashed border-slate-300 dark:border-border rounded-[2.25rem] bg-white dark:bg-card p-12 text-center">
          <CardContent className="space-y-4 max-w-md mx-auto p-0">
            <div className="w-16 h-16 rounded-3xl bg-blue-50 dark:bg-blue-950 text-[#0F75BC] flex items-center justify-center mx-auto shadow-inner">
              <Droplets className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-black text-slate-900 dark:text-foreground">
              No Blood Requests Found
            </h3>
            <p className="text-slate-500 dark:text-muted-foreground text-sm font-medium">
              {isFilterActive
                ? "No blood requests match your active search and filter criteria. Try clearing some filters."
                : "No blood requests recorded yet. Create a blood request to begin coordinating and tracking with partner hospitals."}
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              {isFilterActive && (
                <Button
                  variant="outline"
                  onClick={handleClearFilters}
                  className="rounded-xl border-slate-200 font-bold text-xs"
                >
                  Clear Filters
                </Button>
              )}
              {onCreateRequestClick && (
                <Button
                  onClick={onCreateRequestClick}
                  className="bg-[#0F75BC] hover:bg-[#0A5A91] text-white font-extrabold rounded-xl px-6 py-2.5 shadow-md gap-2"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Create Blood Request</span>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-muted-foreground">
              Showing {filteredRequests.length} of {requests.length} Patient Request{requests.length > 1 ? "s" : ""}
            </p>
            <span className="text-xs text-slate-400 font-medium">
              Click &ldquo;View Details&rdquo; on any request to view hospital responses &amp; communication
            </span>
          </div>

          {filteredRequests.map((req) => {
            const isExpanded = expandedRequestIds.has(req.id);
            const overall = computeOverallRequestStatus(req);
            const unitsReq = req.unitsRequired || 1;
            const unitsRec = req.unitsReceived || 0;
            const unitsRem = Math.max(0, unitsReq - unitsRec);
            const patientDisplayName = req.patientName || req.patientRef || "Patient";
            const hospitalResponsesList = normalizeHospitalResponses(req);

            const isEmergency = req.priority === "Emergency" || req.priority === "Critical";
            const isUrgent = req.priority === "Urgent";

            const progressPct = Math.min(100, Math.round((unitsRec / unitsReq) * 100));

            return (
              <Card
                key={req.id}
                className={`border rounded-[2rem] bg-white dark:bg-card overflow-hidden shadow-md transition-all duration-200 ${
                  isExpanded
                    ? "ring-2 ring-[#0F75BC]/40 shadow-xl border-blue-200 dark:border-blue-900"
                    : "border-slate-200/80 dark:border-border/80 hover:shadow-lg"
                }`}
              >
                {/* ── Main Request Row / Summary ────────────────────────── */}
                <div className="p-6 md:p-7">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    {/* Left: Patient Name, Blood Group, Request ID, Priority */}
                    <div className="flex items-start gap-4 min-w-[240px]">
                      {/* Blood Group Circle */}
                      <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-950/60 border-2 border-red-200 dark:border-red-900/60 flex flex-col items-center justify-center text-red-600 dark:text-red-400 shrink-0 shadow-xs">
                        <Droplets className="w-4 h-4 text-red-500 mb-0.5" />
                        <span className="text-sm font-black leading-none">{req.bloodGroup}</span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-xl font-black text-slate-900 dark:text-foreground tracking-tight">
                            {patientDisplayName}
                          </h3>

                          {/* Priority Badge */}
                          <Badge
                            className={`text-xs px-2.5 py-0.5 rounded-full ${
                              isEmergency
                                ? "bg-red-600 text-white border-transparent font-extrabold shadow-2xs"
                                : isUrgent
                                  ? "bg-amber-500 text-white border-transparent font-extrabold"
                                  : "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 font-bold"
                            }`}
                          >
                            {req.priority}
                          </Badge>
                        </div>

                        {/* Request ID + Copy */}
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-muted-foreground font-mono">
                          <span>Request ID:</span>
                          <span className="font-bold text-slate-800 dark:text-foreground bg-slate-100 dark:bg-muted px-2 py-0.5 rounded-md">
                            {req.id}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => handleCopyId(req.id, e)}
                            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-foreground rounded cursor-pointer"
                            title="Copy Request ID"
                          >
                            {copiedId === req.id ? (
                              <Check className="w-3.5 h-3.5 text-green-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>

                        <div className="text-xs text-slate-500 font-medium">
                          Required by:{" "}
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            {formatDateTime(req.requiredBy)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Middle: Units Breakdown (Required, Received, Remaining) + Progress */}
                    <div className="flex-1 max-w-lg space-y-2">
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-muted/40 border border-slate-100 dark:border-border/60">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                            Units Required
                          </span>
                          <span className="text-base font-black text-slate-900 dark:text-foreground">
                            {unitsReq} Unit{unitsReq > 1 ? "s" : ""}
                          </span>
                        </div>

                        <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/40">
                          <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
                            Units Received
                          </span>
                          <span className="text-base font-black text-emerald-700 dark:text-emerald-300">
                            {unitsRec} Unit{unitsRec > 1 ? "s" : ""}
                          </span>
                        </div>

                        <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/40">
                          <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider block">
                            Units Remaining
                          </span>
                          <span className="text-base font-black text-amber-700 dark:text-amber-300">
                            {unitsRem} Unit{unitsRem > 1 ? "s" : ""}
                          </span>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-bold">
                          <span className="text-slate-500 dark:text-muted-foreground">
                            Fulfillment Progress:
                          </span>
                          <span
                            className={
                              progressPct === 100
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-[#0F75BC]"
                            }
                          >
                            {progressPct}% ({unitsRec}/{unitsReq} Units)
                          </span>
                        </div>
                        <div className="w-full bg-slate-100 dark:bg-muted rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-500 rounded-full ${
                              progressPct === 100
                                ? "bg-emerald-500"
                                : progressPct > 0
                                  ? "bg-amber-500"
                                  : "bg-blue-400"
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Right: Overall Status Badge + View Details Action */}
                    <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-3 shrink-0">
                      <Badge className={`text-xs px-3 py-1 rounded-full ${overall.badgeClass}`}>
                        {overall.statusText}
                      </Badge>

                      <Button
                        variant={isExpanded ? "default" : "outline"}
                        onClick={() => toggleExpand(req.id)}
                        className={`h-10 px-4 rounded-xl font-extrabold text-xs shadow-xs gap-2 cursor-pointer transition-all ${
                          isExpanded
                            ? "bg-[#0F75BC] hover:bg-[#0A5A91] text-white"
                            : "border-blue-200 text-[#0F75BC] hover:bg-blue-50 dark:hover:bg-blue-950/40"
                        }`}
                      >
                        <Eye className="w-4 h-4" />
                        <span>{isExpanded ? "Hide Details" : "View Details"}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* ── Expanded Request Details ──────────────────────────── */}
                {isExpanded && (
                  <div className="border-t border-slate-100 dark:border-border/80 bg-slate-50/60 dark:bg-muted/20 p-6 md:p-8 space-y-8 animate-in fade-in-0 duration-200">
                    {/* Header for expanded view */}
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-border/80">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-5 h-5 text-[#0F75BC]" />
                        <h4 className="font-extrabold text-base text-slate-900 dark:text-foreground">
                          Request Details &amp; Network Status — {req.id}
                        </h4>
                      </div>
                      <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 text-xs font-bold">
                        {hospitalResponsesList.length} Contacted Hospital{hospitalResponsesList.length > 1 ? "s" : ""}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {/* Section 1: PATIENT INFORMATION */}
                      <div className="p-5 rounded-2xl bg-white dark:bg-card border border-slate-200/80 dark:border-border/80 space-y-3.5 shadow-xs">
                        <div className="flex items-center gap-2 text-slate-900 dark:text-foreground font-black text-xs uppercase tracking-wider border-b border-slate-100 dark:border-border/60 pb-2">
                          <User className="w-4 h-4 text-[#0F75BC]" />
                          <span>PATIENT INFORMATION</span>
                        </div>
                        <div className="space-y-2.5 text-xs">
                          <div>
                            <span className="text-slate-400 font-bold block uppercase text-[10px]">Patient Name</span>
                            <span className="font-black text-slate-900 dark:text-foreground text-sm">
                              {patientDisplayName}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="text-slate-400 font-bold block uppercase text-[10px]">Age</span>
                              <span className="font-bold text-slate-700 dark:text-slate-300">
                                {req.patientAge ? `${req.patientAge} years` : "—"}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-400 font-bold block uppercase text-[10px]">Gender</span>
                              <span className="font-bold text-slate-700 dark:text-slate-300">
                                {req.patientGender || "—"}
                              </span>
                            </div>
                          </div>
                          <div>
                            <span className="text-slate-400 font-bold block uppercase text-[10px]">Address</span>
                            <span className="font-medium text-slate-700 dark:text-slate-300 leading-relaxed block">
                              {req.patientAddress ||
                                [req.patientAddressLine, req.patientCity, req.patientState, req.patientPincode]
                                  .filter(Boolean)
                                  .join(", ") ||
                                "Recorded by clinical coordinator"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Section 2: BLOOD REQUIREMENT */}
                      <div className="p-5 rounded-2xl bg-white dark:bg-card border border-slate-200/80 dark:border-border/80 space-y-3.5 shadow-xs">
                        <div className="flex items-center gap-2 text-slate-900 dark:text-foreground font-black text-xs uppercase tracking-wider border-b border-slate-100 dark:border-border/60 pb-2">
                          <Droplets className="w-4 h-4 text-red-500" />
                          <span>BLOOD REQUIREMENT</span>
                        </div>
                        <div className="space-y-2.5 text-xs">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="text-slate-400 font-bold block uppercase text-[10px]">Blood Group</span>
                              <span className="font-black text-red-600 text-base">{req.bloodGroup}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 font-bold block uppercase text-[10px]">Units Required</span>
                              <span className="font-extrabold text-slate-900 dark:text-foreground text-sm">
                                {unitsReq} Unit{unitsReq > 1 ? "s" : ""}
                              </span>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <span className="text-slate-400 font-bold block uppercase text-[10px]">Priority</span>
                              <span className="font-bold text-slate-700 dark:text-slate-300">{req.priority}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 font-bold block uppercase text-[10px]">Required By</span>
                              <span className="font-bold text-slate-700 dark:text-slate-300">
                                {formatDateOnly(req.requiredBy)}
                              </span>
                            </div>
                          </div>
                          <div>
                            <span className="text-slate-400 font-bold block uppercase text-[10px]">Reason for Requirement</span>
                            <span className="font-medium text-slate-700 dark:text-slate-300 leading-relaxed block">
                              {req.reason || "Clinical transfusion requirement"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Section 3: REQUEST INFORMATION */}
                      <div className="p-5 rounded-2xl bg-white dark:bg-card border border-slate-200/80 dark:border-border/80 space-y-3.5 shadow-xs">
                        <div className="flex items-center gap-2 text-slate-900 dark:text-foreground font-black text-xs uppercase tracking-wider border-b border-slate-100 dark:border-border/60 pb-2">
                          <FileText className="w-4 h-4 text-[#0F75BC]" />
                          <span>REQUEST INFORMATION</span>
                        </div>
                        <div className="space-y-2.5 text-xs">
                          <div>
                            <span className="text-slate-400 font-bold block uppercase text-[10px]">Request ID</span>
                            <div className="flex items-center gap-1 mt-0.5">
                              <span className="font-mono font-bold text-slate-900 dark:text-foreground text-xs bg-slate-100 dark:bg-muted px-2 py-0.5 rounded">
                                {req.id}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => handleCopyId(req.id, e)}
                                className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                                title="Copy ID"
                              >
                                {copiedId === req.id ? (
                                  <Check className="w-3 h-3 text-green-600" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                              </button>
                            </div>
                          </div>
                          <div>
                            <span className="text-slate-400 font-bold block uppercase text-[10px]">Request Date &amp; Time</span>
                            <span className="font-bold text-slate-700 dark:text-slate-300">
                              {formatDateTime(req.createdAt)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 font-bold block uppercase text-[10px]">Overall Request Status</span>
                            <div className="mt-1">
                              <Badge className={`text-xs px-2.5 py-0.5 rounded-full ${overall.badgeClass}`}>
                                {overall.statusText}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* ── Section 4: HOSPITAL REQUESTS ───────────────────── */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-slate-900 dark:text-foreground font-black text-xs uppercase tracking-wider">
                          <Building2 className="w-4 h-4 text-[#0F75BC]" />
                          <span>HOSPITAL REQUESTS (Under Request ID: {req.id})</span>
                        </div>
                        <span className="text-xs text-slate-400 font-medium">
                          Separate partner hospital dispatches
                        </span>
                      </div>

                      <div className="border border-slate-200/80 dark:border-border/80 rounded-2xl bg-white dark:bg-card overflow-hidden shadow-xs">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-sm border-collapse min-w-[750px]">
                            <thead className="bg-slate-50/90 dark:bg-muted/40 border-b border-slate-200/80 dark:border-border/80 text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                              <tr>
                                <th className="px-4 py-3">Hospital Name</th>
                                <th className="px-4 py-3">Units Requested</th>
                                <th className="px-4 py-3">Units Received</th>
                                <th className="px-4 py-3">Units Remaining</th>
                                <th className="px-4 py-3 text-right">Hospital Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-border/60 bg-white dark:bg-card">
                              {hospitalResponsesList.map((hr, hIdx) => {
                                const hospStatus = computeHospitalRequestStatus(hr, req);
                                const hRequestedUnits = hr.unitsOffered || req.unitsRequired || 0;
                                const hReceivedUnits =
                                  hr.unitsFulfilled !== undefined
                                    ? hr.unitsFulfilled
                                    : hr.responseStatus === "Fulfilled"
                                      ? hRequestedUnits
                                      : 0;
                                const hRemainingUnits = Math.max(0, hRequestedUnits - hReceivedUnits);

                                return (
                                  <tr key={hr.hospitalId || hIdx} className="hover:bg-slate-50/60 transition-colors">
                                    {/* Hospital Name */}
                                    <td className="px-4 py-3.5 align-middle">
                                      <div className="space-y-0.5">
                                        <span className="font-extrabold text-slate-900 dark:text-foreground text-sm block">
                                          {hr.name}
                                        </span>
                                        {hr.address && (
                                          <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
                                            <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                            {hr.address}{hr.city ? `, ${hr.city}` : ""}
                                          </span>
                                        )}
                                      </div>
                                    </td>

                                    {/* Units Requested */}
                                    <td className="px-4 py-3.5 align-middle font-bold text-slate-800 dark:text-foreground">
                                      {hRequestedUnits} Unit{hRequestedUnits > 1 ? "s" : ""}
                                    </td>

                                    {/* Units Received */}
                                    <td className="px-4 py-3.5 align-middle font-bold text-emerald-600 dark:text-emerald-400">
                                      {hReceivedUnits} Unit{hReceivedUnits > 1 ? "s" : ""}
                                    </td>

                                    {/* Units Remaining */}
                                    <td className="px-4 py-3.5 align-middle font-bold text-amber-600 dark:text-amber-400">
                                      {hRemainingUnits} Unit{hRemainingUnits > 1 ? "s" : ""}
                                    </td>

                                    {/* Hospital Status */}
                                    <td className="px-4 py-3.5 align-middle text-right">
                                      <Badge className={`text-xs px-2.5 py-0.5 rounded-full ${hospStatus.badgeClass}`}>
                                        {hospStatus.statusText}
                                      </Badge>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>

                    {/* ── Section 5: COMMUNICATION STATUS ─────────────────── */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-slate-900 dark:text-foreground font-black text-xs uppercase tracking-wider">
                          <Mail className="w-4 h-4 text-[#0F75BC]" />
                          <span>COMMUNICATION STATUS (Per Hospital Request)</span>
                        </div>
                        <span className="text-xs text-slate-400 font-medium">
                          Verified SMS &amp; Email Delivery Status
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {hospitalResponsesList.map((hr, hIdx) => {
                          const commDetails = getHospitalCommunicationDetails(
                            req,
                            hr.hospitalId,
                            hr.name,
                            communicationLogs
                          );

                          return (
                            <div
                              key={hr.hospitalId || hIdx}
                              className="p-5 rounded-2xl bg-white dark:bg-card border border-slate-200/80 dark:border-border/80 space-y-3 shadow-xs"
                            >
                              <div className="flex items-center justify-between border-b border-slate-100 dark:border-border/60 pb-2.5">
                                <span className="font-extrabold text-slate-900 dark:text-foreground text-sm">
                                  {hr.name}
                                </span>
                                <span className="text-[11px] font-semibold text-slate-400">
                                  {hr.city || req.city}
                                </span>
                              </div>

                              <div className="grid grid-cols-2 gap-3 text-xs">
                                {/* Email Status */}
                                <div className="space-y-1">
                                  <span className="text-slate-400 font-bold block uppercase text-[10px]">
                                    Email Status
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <Mail className="w-3.5 h-3.5 text-[#0F75BC]" />
                                    {commDetails.emailStatus === "Sent" ? (
                                      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-extrabold text-[11px] px-2 py-0.5">
                                        ✓ Sent
                                      </Badge>
                                    ) : commDetails.emailStatus === "Failed" ? (
                                      <Badge className="bg-red-50 text-red-600 border-red-200 font-bold text-[11px] px-2 py-0.5">
                                        Failed
                                      </Badge>
                                    ) : (
                                      <Badge className="bg-slate-100 text-slate-600 border-slate-200 font-medium text-[11px] px-2 py-0.5">
                                        {commDetails.emailStatus}
                                      </Badge>
                                    )}
                                  </div>
                                </div>

                                {/* SMS Status */}
                                <div className="space-y-1">
                                  <span className="text-slate-400 font-bold block uppercase text-[10px]">
                                    SMS Status
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <Smartphone className="w-3.5 h-3.5 text-emerald-600" />
                                    {commDetails.smsStatus === "Sent" ? (
                                      <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-extrabold text-[11px] px-2 py-0.5">
                                        ✓ Sent
                                      </Badge>
                                    ) : commDetails.smsStatus === "Failed" ? (
                                      <Badge className="bg-red-50 text-red-600 border-red-200 font-bold text-[11px] px-2 py-0.5">
                                        Failed
                                      </Badge>
                                    ) : (
                                      <Badge className="bg-slate-100 text-slate-600 border-slate-200 font-medium text-[11px] px-2 py-0.5">
                                        {commDetails.smsStatus}
                                      </Badge>
                                    )}
                                  </div>
                                </div>

                                {/* Last Communication */}
                                <div className="space-y-0.5">
                                  <span className="text-slate-400 font-bold block uppercase text-[10px]">
                                    Last Communication
                                  </span>
                                  <span className="font-bold text-slate-700 dark:text-slate-300 text-[11px]">
                                    {formatDateTime(commDetails.lastCommunication)}
                                  </span>
                                </div>

                                {/* Last Updated */}
                                <div className="space-y-0.5">
                                  <span className="text-slate-400 font-bold block uppercase text-[10px]">
                                    Last Updated
                                  </span>
                                  <span className="font-bold text-slate-700 dark:text-slate-300 text-[11px]">
                                    {formatDateTime(commDetails.lastUpdated)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Chronological Communication Log Timeline */}
                      {req.communicationHistory && req.communicationHistory.length > 0 && (
                        <div className="mt-4 p-5 rounded-2xl bg-white dark:bg-card border border-slate-200/80 dark:border-border/80 space-y-3">
                          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-bold text-xs uppercase tracking-wider border-b border-slate-100 dark:border-border/60 pb-2">
                            <Clock className="w-3.5 h-3.5 text-[#0F75BC]" />
                            <span>Activity &amp; Communication History ({req.communicationHistory.length} Events)</span>
                          </div>

                          <div className="space-y-3">
                            {req.communicationHistory.map((log: CommunicationLog, index: number) => (
                              <div key={index} className="flex gap-3 text-xs">
                                <div className="flex flex-col items-center mt-1">
                                  <div className="w-2 h-2 rounded-full bg-[#0F75BC]" />
                                  {index < req.communicationHistory!.length - 1 && (
                                    <div className="w-px h-full bg-slate-200 dark:bg-border mt-1" />
                                  )}
                                </div>
                                <div className="pb-2 flex-1">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-extrabold text-slate-900 dark:text-foreground">
                                      {log.hospitalName || "Network Notice"} — {log.type}
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-semibold">
                                      {formatDateTime(log.timestamp)}
                                    </span>
                                  </div>
                                  <p className="text-slate-600 dark:text-muted-foreground text-xs mt-0.5 leading-relaxed">
                                    {log.details}
                                  </p>
                                  <Badge
                                    variant="outline"
                                    className="mt-1 text-[10px] font-bold uppercase tracking-wider"
                                  >
                                    {log.status}
                                  </Badge>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
