import { useState, useEffect } from "react";
import {
  MessageSquare,
  Search,
  RefreshCw,
  Mail,
  PhoneCall,
  Bell,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Building2,
  FileText,
  Eye,
  Filter,
  ExternalLink,
  ShieldCheck,
  Check,
  Copy,
  Calendar,
  RotateCcw,
  Smartphone,
  Send,
  User,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import {
  getCommunicationLogs,
  deleteCommunicationLog,
  isToday,
  getTodayDateHeader,
  type BloodCommunicationLog,
} from "@/lib/blood-bank.functions";
import { toast } from "sonner";

export function RecentCommunications({ hospitalSession }: { hospitalSession?: any }) {
  const [logs, setLogs] = useState<BloodCommunicationLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState("All");
  const [filterStatus, setFilterStatus] = useState("All");
  const [datePreset, setDatePreset] = useState("Today");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [logToDelete, setLogToDelete] = useState<BloodCommunicationLog | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedLog, setSelectedLog] = useState<BloodCommunicationLog | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const data = await getCommunicationLogs();
      if (Array.isArray(data)) {
        // Sort newest first
        data.sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
        setLogs(data);
      }
    } catch (err) {
      console.error("[RecentCommunications] Failed to load logs:", err);
      toast.error("Failed to load hospital communication logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [hospitalSession]);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleConfirmDelete = async () => {
    if (!logToDelete) return;
    setIsDeleting(true);
    try {
      const result = await deleteCommunicationLog({ data: { id: logToDelete.id } });
      if (result.success) {
        setLogs((prev) => prev.filter((n) => n.id !== logToDelete.id));
        toast.success("Communication record deleted successfully.");
      } else {
        toast.error("Failed to delete communication record.");
      }
    } catch {
      toast.error("Error deleting communication record.");
    } finally {
      setIsDeleting(false);
      setLogToDelete(null);
    }
  };

  const commIcon = (log: BloodCommunicationLog) => {
    if (log.type === "SMS Alert" || log.notificationType === "emergency") {
      return <PhoneCall className="w-4 h-4 text-amber-600" />;
    }
    if (log.type === "Email" || (log.emailRecipient && log.emailRecipient !== "Unavailable")) {
      return <Mail className="w-4 h-4 text-blue-600" />;
    }
    if (log.notificationType === "closure") {
      return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
    }
    return <Bell className="w-4 h-4 text-[#0F75BC]" />;
  };

  const statusBadge = (status?: string) => {
    switch (status) {
      case "Fulfilled":
      case "Completed":
        return (
          <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-extrabold text-xs sm:text-sm px-3 py-1 rounded-full shadow-2xs">
            Fulfilled
          </Badge>
        );
      case "Partially Fulfilled":
      case "Partially Received":
        return (
          <Badge className="bg-amber-50 text-amber-700 border border-amber-200 font-extrabold text-xs sm:text-sm px-3 py-1 rounded-full shadow-2xs">
            Partially Fulfilled
          </Badge>
        );
      case "No Longer Needed":
      case "No Longer Required":
        return (
          <Badge className="bg-slate-100 text-slate-700 border border-slate-200 font-extrabold text-xs sm:text-sm px-3 py-1 rounded-full shadow-2xs">
            No Longer Needed
          </Badge>
        );
      case "Not Fulfilled":
        return (
          <Badge className="bg-slate-100 text-slate-600 border border-slate-200 font-extrabold text-xs sm:text-sm px-3 py-1 rounded-full shadow-2xs">
            Not Fulfilled
          </Badge>
        );
      case "Active":
      case "Requested":
      case "In Progress":
        return (
          <Badge className="bg-sky-50 text-sky-700 border border-sky-200 font-extrabold text-xs sm:text-sm px-3 py-1 rounded-full shadow-2xs">
            Active
          </Badge>
        );
      case "Accepted":
        return (
          <Badge className="bg-teal-50 text-teal-700 border border-teal-200 font-extrabold text-xs sm:text-sm px-3 py-1 rounded-full shadow-2xs">
            Accepted
          </Badge>
        );
      case "Sent":
      case "Delivered":
        return (
          <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-extrabold text-xs sm:text-sm px-3 py-1 rounded-full shadow-2xs">
            {status}
          </Badge>
        );
      case "Failed":
        return (
          <Badge className="bg-red-50 text-red-600 border border-red-200 font-extrabold text-xs sm:text-sm px-3 py-1 rounded-full shadow-2xs">
            Failed
          </Badge>
        );
      case "Pending":
        return (
          <Badge className="bg-amber-50 text-amber-700 border border-amber-200 font-extrabold text-xs sm:text-sm px-3 py-1 rounded-full shadow-2xs">
            Pending
          </Badge>
        );
      case "Cancelled":
        return (
          <Badge className="bg-slate-100 text-slate-600 border border-slate-200 font-extrabold text-xs sm:text-sm px-3 py-1 rounded-full shadow-2xs">
            Cancelled
          </Badge>
        );
      default:
        return (
          <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-extrabold text-xs sm:text-sm px-3 py-1 rounded-full shadow-2xs">
            {status || "Active"}
          </Badge>
        );
    }
  };

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return "N/A";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleString("en-IN", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return dateStr;
    }
  };

  const isWithinDateFilter = (
    logTimestamp?: string,
    preset = "All",
    from = "",
    to = "",
  ): boolean => {
    if (preset === "All" && !from && !to) return true;
    if (!logTimestamp) return false;
    const d = new Date(logTimestamp);
    if (isNaN(d.getTime())) return false;

    const now = new Date();

    if (preset === "Today") {
      return isToday(logTimestamp);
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
    filterType !== "All" ||
    filterStatus !== "All" ||
    datePreset !== "All" ||
    fromDate !== "" ||
    toDate !== "";

  const handleClearFilters = () => {
    setSearchQuery("");
    setFilterType("All");
    setFilterStatus("All");
    setDatePreset("All");
    setFromDate("");
    setToDate("");
  };

  const filteredLogs = logs.filter((log) => {
    const hosp = (log.hospitalName || log.requestingHospitalName || "").toLowerCase();
    const type = (log.type || log.notificationType || "").toLowerCase();
    const reqId = (log.requestId || "").toLowerCase();
    const msg = (log.details || log.message || log.errorInfo || "").toLowerCase();
    const patient = (log.patientName || "").toLowerCase();
    const bg = (log.bloodGroup || "").toLowerCase();
    const reqBg = (log.requestedBloodGroup || "").toLowerCase();
    const recBg = (log.receivedBloodGroup || log.givenBloodGroup || "").toLowerCase();
    const donor = (log.donorName || log.donor || "").toLowerCase();
    const stat = (log.status || "").toLowerCase();
    const q = searchQuery.toLowerCase().trim();

    const matchesSearch =
      !q ||
      hosp.includes(q) ||
      type.includes(q) ||
      reqId.includes(q) ||
      msg.includes(q) ||
      patient.includes(q) ||
      bg.includes(q) ||
      reqBg.includes(q) ||
      recBg.includes(q) ||
      donor.includes(q) ||
      stat.includes(q);

    const matchesType =
      filterType === "All" ||
      (log.type && log.type.toLowerCase().includes(filterType.toLowerCase())) ||
      (log.notificationType && log.notificationType.toLowerCase().includes(filterType.toLowerCase())) ||
      (filterType.toLowerCase() === "blood request" &&
        (log.requestId ||
          log.type?.toLowerCase().includes("request") ||
          log.notificationType?.toLowerCase().includes("request") ||
          log.action?.toLowerCase().includes("request")));

    const reqUnits = log.requestedUnits ?? (log.units !== undefined ? log.units : 1);
    const recUnits = typeof log.receivedUnits === "number"
      ? log.receivedUnits
      : log.status === "Completed" || log.status === "Fulfilled" || log.notificationType === "closure"
        ? reqUnits
        : 0;

    const statusComputed = ((): string => {
      if (log.status === "Cancelled") return "Cancelled";
      if (log.status === "Failed") return "Failed";
      if (recUnits >= reqUnits && reqUnits > 0) return "Fulfilled";
      if (recUnits > 0 && recUnits < reqUnits) return "Partially Fulfilled";
      if (recUnits === 0 && (log.status === "Not Fulfilled" || log.status === "Active" || log.status === "Requested")) return "Not Fulfilled";
      if (log.status === "Fulfilled" || log.status === "Completed") return "Fulfilled";
      return log.status || "Active";
    })();

    const matchesStatus =
      filterStatus === "All" ||
      (filterStatus === "Fulfilled" && (statusComputed === "Fulfilled" || log.status === "Fulfilled" || log.status === "Completed" || recUnits >= reqUnits)) ||
      (filterStatus === "Completed" && (statusComputed === "Fulfilled" || log.status === "Fulfilled" || log.status === "Completed" || recUnits >= reqUnits)) ||
      (filterStatus === "Partially Fulfilled" && (statusComputed === "Partially Fulfilled" || (recUnits > 0 && recUnits < reqUnits))) ||
      (filterStatus === "Not Fulfilled" && (statusComputed === "Not Fulfilled" || (recUnits === 0 && log.status !== "Failed" && log.status !== "Cancelled"))) ||
      (filterStatus === "Active" && (statusComputed === "Active" || log.status === "Active" || log.status === "Requested")) ||
      (filterStatus === "Sent" && (log.deliveryStatus === "Delivered" || log.status === "Delivered" || log.deliveryStatus === "Sent" || log.status === "Sent")) ||
      (filterStatus === "Pending" && (log.status === "Pending" || log.deliveryStatus === "Pending")) ||
      (filterStatus === "Failed" && (log.status === "Failed" || log.deliveryStatus === "Failed")) ||
      (log.deliveryStatus && log.deliveryStatus.toLowerCase() === filterStatus.toLowerCase()) ||
      (log.status && log.status.toLowerCase() === filterStatus.toLowerCase());

    const matchesDate = isWithinDateFilter(log.timestamp, datePreset, fromDate, toDate);

    return matchesSearch && matchesType && matchesStatus && matchesDate;
  });

  const totalLogs = logs.length;
  const sentCount = logs.filter((l) => l.deliveryStatus === "Sent" || l.status === "Sent").length;
  const failedCount = logs.filter((l) => l.deliveryStatus === "Failed" || l.status === "Failed").length;
  const urgentCount = logs.filter((l) => l.priority === "Emergency" || l.priority === "Critical" || l.priority === "Urgent").length;

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
            <MessageSquare className="w-8 h-8 text-[#0F75BC]" />
            Recent Hospital Communications
          </h2>
          <p className="text-base text-slate-500 font-medium mt-1">
            Complete history of hospital-to-hospital coordination notices, blood availability queries, and emergency alerts.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            onClick={fetchLogs}
            disabled={loading}
            className="h-11 px-4 rounded-xl border-slate-200 font-bold text-slate-700 hover:bg-slate-50 shadow-xs gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#0F75BC]" : ""}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <Card className="shadow-lg shadow-slate-200/40 border border-slate-100 rounded-2xl overflow-hidden bg-white hover:-translate-y-0.5 transition-all">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Communications</p>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1">{totalLogs}</h3>
              <p className="text-[11px] font-semibold text-slate-400 mt-1">All coordination records</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0F75BC] shrink-0">
              <MessageSquare className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-lg shadow-slate-200/40 border border-slate-100 rounded-2xl overflow-hidden bg-white hover:-translate-y-0.5 transition-all">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Delivered / Sent</p>
              <h3 className="text-3xl font-extrabold text-emerald-600 mt-1">{sentCount}</h3>
              <p className="text-[11px] font-semibold text-emerald-600 mt-1">Confirmed delivery</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-lg shadow-slate-200/40 border border-slate-100 rounded-2xl overflow-hidden bg-white hover:-translate-y-0.5 transition-all">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">High Priority Alerts</p>
              <h3 className="text-3xl font-extrabold text-amber-600 mt-1">{urgentCount}</h3>
              <p className="text-[11px] font-semibold text-amber-600 mt-1">Emergency requests</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-lg shadow-slate-200/40 border border-slate-100 rounded-2xl overflow-hidden bg-white hover:-translate-y-0.5 transition-all">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Failed / Undelivered</p>
              <h3 className="text-3xl font-extrabold text-red-600 mt-1">{failedCount}</h3>
              <p className="text-[11px] font-semibold text-red-500 mt-1">Action required</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center text-red-600 shrink-0">
              <Clock className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Records Container */}
      <Card className="shadow-xl shadow-slate-200/40 border border-slate-100 rounded-[2.25rem] bg-white overflow-hidden">
        <CardContent className="p-6 md:p-8 space-y-6">
          {/* Search & Filter Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-slate-100">
            <div className="relative flex-1 min-w-[260px] max-w-md">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                type="text"
                placeholder="Search patient, hospital, blood group, status, message..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-11 rounded-xl bg-slate-50 border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-[#0F75BC]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Type Filter */}
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="h-11 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#0F75BC] cursor-pointer"
                title="Filter by Communication Type"
              >
                <option value="All">All Types</option>
                <option value="Blood Request">Blood Request</option>
                <option value="Email">Email</option>
                <option value="SMS">SMS Alert</option>
                <option value="In-App">In-App Notification</option>
                <option value="emergency">Emergency Alert</option>
              </select>

              {/* Status Filter */}
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="h-11 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#0F75BC] cursor-pointer"
                title="Filter by Status"
              >
                <option value="All">All Statuses</option>
                <option value="Fulfilled">Fulfilled</option>
                <option value="Partially Fulfilled">Partially Fulfilled</option>
                <option value="Not Fulfilled">Not Fulfilled</option>
                <option value="Active">Active</option>
                <option value="Sent">Sent / Delivered</option>
                <option value="Failed">Failed</option>
                <option value="Pending">Pending</option>
              </select>

              {/* Date Quick Option Dropdown */}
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
                className="h-11 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#0F75BC] cursor-pointer"
                title="Filter by Date"
              >
                <option value="All">All Dates</option>
                <option value="Today">Today</option>
                <option value="Yesterday">Yesterday</option>
                <option value="Last 7 Days">Last 7 Days</option>
                <option value="Last 30 Days">Last 30 Days</option>
                <option value="Custom Range">Custom Range</option>
              </select>

              {/* Custom Date Range Calendar Pickers (From / To) */}
              {datePreset === "Custom Range" && (
                <div className="flex flex-wrap items-center gap-2 animate-in fade-in-0 duration-150">
                  <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 h-11">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">From</span>
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className="bg-transparent text-xs font-bold text-slate-700 outline-none cursor-pointer"
                      title="From Date"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 h-11">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">To</span>
                    <input
                      type="date"
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="bg-transparent text-xs font-bold text-slate-700 outline-none cursor-pointer"
                      title="To Date"
                    />
                  </div>
                </div>
              )}

              {/* Clear Filters Button */}
              {isFilterActive && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClearFilters}
                  className="h-11 px-3 text-xs font-bold text-red-600 hover:text-red-700 hover:bg-red-50 rounded-xl gap-1.5 cursor-pointer transition-colors"
                  title="Reset all filters"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Clear Filters</span>
                </Button>
              )}
            </div>
          </div>

          {/* Day-Wise Communications Container */}
          {loading ? (
            <div className="w-full border border-slate-200/80 rounded-2xl bg-white p-12 text-center text-slate-500 font-medium">
              <div className="flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 rounded-full border-2 border-[#0F75BC] border-t-transparent animate-spin" />
                <p className="text-sm font-semibold">Loading day-wise communications...</p>
              </div>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="w-full border border-slate-200/80 rounded-2xl bg-white p-12 text-center text-slate-400 font-medium">
              <div className="flex flex-col items-center justify-center gap-2 max-w-md mx-auto">
                <MessageSquare className="w-10 h-10 text-slate-300" />
                <p className="text-base font-bold text-slate-700">No Communications Found</p>
                <p className="text-xs text-slate-500">
                  {isFilterActive
                    ? "No communications match your current filter criteria."
                    : "No hospital communications recorded yet. When blood requests are dispatched, alerts will appear here."}
                </p>
                {isFilterActive && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleClearFilters}
                    className="mt-3 text-xs font-bold rounded-xl border-slate-200 text-[#0F75BC] hover:bg-blue-50"
                  >
                    Clear Filters
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {(() => {
                // Group filtered logs by calendar day
                const dayMap = new Map<
                  string,
                  { dateLabel: string; rawDate: Date; items: BloodCommunicationLog[] }
                >();

                filteredLogs.forEach((log) => {
                  const d = new Date(log.timestamp);
                  const isVal = !isNaN(d.getTime());
                  const isLogToday = isToday(log.timestamp);
                  const dateKey = isVal
                    ? isLogToday
                      ? getTodayDateHeader()
                      : d.toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                    : "Recent Activity";

                  if (!dayMap.has(dateKey)) {
                    dayMap.set(dateKey, {
                      dateLabel: dateKey,
                      rawDate: isVal ? d : new Date(0),
                      items: [],
                    });
                  }
                  dayMap.get(dateKey)!.items.push(log);
                });

                const dayGroups = Array.from(dayMap.values());
                dayGroups.sort((a, b) => b.rawDate.getTime() - a.rawDate.getTime());

                return dayGroups.map((group) => {
                  // Sort items within this day newest first
                  const sortedItems = [...group.items].sort(
                    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
                  );

                  return (
                    <div
                      key={group.dateLabel}
                      className="border border-slate-200/80 rounded-2xl bg-white overflow-hidden shadow-xs"
                    >
                      {/* Day Header */}
                      <div className="px-5 py-3 bg-slate-50/90 border-b border-slate-200/80 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-[#0F75BC]" />
                          <h4 className="font-extrabold text-sm text-slate-900">
                            {group.dateLabel}
                          </h4>
                        </div>
                        <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-bold text-xs px-2.5 py-0.5 rounded-full">
                          {sortedItems.length} Communication{sortedItems.length > 1 ? "s" : ""}
                        </Badge>
                      </div>

                      {/* Day Table */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm border-collapse min-w-[1000px]">
                          <thead className="bg-slate-50/75 border-b border-slate-200 text-xs sm:text-sm font-extrabold text-slate-600 uppercase tracking-wider">
                            <tr>
                              <th className="px-4 py-3.5">Patient Name</th>
                              <th className="px-4 py-3.5">Hospital Name</th>
                              <th className="px-4 py-3.5">Required Group</th>
                              <th className="px-4 py-3.5">Given Group</th>
                              <th className="px-4 py-3.5 whitespace-nowrap">Units</th>
                              <th className="px-4 py-3.5">Time</th>
                              <th className="px-4 py-3.5">Donor / Provider</th>
                              <th className="px-4 py-3.5">Communication / Action</th>
                              <th className="px-4 py-3.5 text-right">Status</th>
                              <th className="px-4 py-3.5 text-center">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {sortedItems.map((log) => {
                              const hospitalDisplayName =
                                log.supplyingHospitalName || log.fulfilledByHospitalName || log.hospitalName || "Network Hospital";
                              const timeStr = log.timestamp
                                ? new Date(log.timestamp).toLocaleTimeString("en-IN", {
                                    hour: "numeric",
                                    minute: "2-digit",
                                    hour12: true,
                                  }).toLowerCase()
                                : "—";
                              const patientDisplayName =
                                log.patientName || "Patient";

                              const reqBlood = log.requestedBloodGroup || log.bloodGroup || "—";
                              const givenBlood = log.givenBloodGroup || log.receivedBloodGroup || (log.status === "Fulfilled" || log.status === "Completed" ? reqBlood : "—");
                              const reqUnits = log.requestedUnits ?? (log.units !== undefined ? log.units : 1);
                              const recUnits = typeof log.receivedUnits === "number"
                                ? log.receivedUnits
                                : (log.status === "Completed" || log.status === "Fulfilled" || log.notificationType === "closure"
                                    ? reqUnits
                                    : 0);

                              const hospitalSpecificUnits = log.units !== undefined ? log.units : (log.requestedUnits || 1);

                              const isFullyFulfilled = recUnits >= reqUnits && reqUnits > 0;
                              const isPartiallyFulfilled = recUnits > 0 && recUnits < reqUnits;

                              const donorDisplayName =
                                log.donorName ||
                                log.donor ||
                                "Provider";

                              const commActionText = ((): string => {
                                if (log.action && log.action !== "Blood coordination communication" && !log.action.toLowerCase().includes("email") && !log.action.toLowerCase().includes("sms")) {
                                  return log.action;
                                }
                                if (log.communication && log.communication !== "Blood coordination communication" && !log.communication.toLowerCase().includes("email") && !log.communication.toLowerCase().includes("sms")) {
                                  return log.communication;
                                }
                                if (log.status === "Fulfilled" || log.status === "Completed" || log.notificationType === "closure" || isFullyFulfilled) {
                                  return "Blood request fulfilled";
                                }
                                if (log.status === "Partially Fulfilled" || isPartiallyFulfilled) {
                                  return "Blood request partially fulfilled";
                                }
                                if (log.status === "Accepted") {
                                  return "Blood request accepted";
                                }
                                return "Blood request submitted";
                              })();

                              const statusComputed = ((): string => {
                                if (log.status === "Cancelled") return "Cancelled";
                                if (log.status === "Failed") return "Failed";
                                if (log.status === "No Longer Needed" || log.status === "No Longer Required") return "No Longer Needed";
                                if (log.status === "Pending") return "Pending";
                                if (log.status === "Fulfilled" || log.status === "Completed" || isFullyFulfilled) return "Fulfilled";
                                if (log.status === "Partially Fulfilled" || isPartiallyFulfilled) return "Partially Fulfilled";
                                if (recUnits === 0 && (log.status === "Not Fulfilled" || log.status === "Active" || log.status === "Requested")) return "Not Fulfilled";
                                return log.status || "Active";
                              })();

                              return (
                                <tr
                                  key={log.id}
                                  className="hover:bg-slate-50/80 transition-colors"
                                >
                                  {/* 1. Patient Name */}
                                  <td className="px-4 py-4 align-middle whitespace-nowrap">
                                    <div className="flex items-center gap-2.5">
                                      <div className="w-9 h-9 rounded-full bg-blue-50 text-[#0F75BC] flex items-center justify-center font-bold text-sm shrink-0 border border-blue-100">
                                        <User className="w-4.5 h-4.5" />
                                      </div>
                                      <span className="font-extrabold text-slate-900 text-sm sm:text-base">
                                        {patientDisplayName}
                                      </span>
                                    </div>
                                  </td>

                                  {/* 2. Hospital Name */}
                                  <td className="px-4 py-4 align-middle">
                                    <div className="font-bold text-slate-800 text-sm sm:text-base flex items-center gap-1.5 flex-wrap">
                                      <Building2 className="w-4 h-4 text-[#0F75BC] shrink-0" />
                                      <span>{hospitalDisplayName}</span>
                                    </div>
                                  </td>

                                  {/* 3. Required Group */}
                                  <td className="px-4 py-4 align-middle whitespace-nowrap">
                                    <Badge className="bg-red-50 text-red-700 border-red-200 font-black text-xs sm:text-sm px-3 py-1 shadow-2xs">
                                      {reqBlood}
                                    </Badge>
                                  </td>

                                  {/* 4. Given Group */}
                                  <td className="px-4 py-4 align-middle whitespace-nowrap">
                                    {givenBlood && givenBlood !== "—" ? (
                                      <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 font-black text-xs sm:text-sm px-3 py-1 shadow-2xs">
                                        {givenBlood}
                                      </Badge>
                                    ) : (
                                      <span className="font-bold text-xs sm:text-sm text-slate-400">
                                        —
                                      </span>
                                    )}
                                  </td>

                                  {/* 5. Units */}
                                  <td className="px-4 py-4 align-middle whitespace-nowrap">
                                    <span className="font-extrabold text-xs sm:text-sm text-slate-900 bg-slate-100 px-3 py-1 rounded-lg">
                                      {hospitalSpecificUnits} {hospitalSpecificUnits === 1 ? "Unit" : "Units"}
                                    </span>
                                  </td>

                                  {/* 6. Time */}
                                  <td className="px-4 py-4 align-middle whitespace-nowrap">
                                    <span className="font-bold text-xs sm:text-sm text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg">
                                      {timeStr}
                                    </span>
                                  </td>

                                  {/* 7. Donor / Provider */}
                                  <td className="px-4 py-4 align-middle whitespace-nowrap">
                                    <span className="font-extrabold text-xs sm:text-sm text-slate-900">
                                      {donorDisplayName}
                                    </span>
                                  </td>

                                  {/* 8. Communication / Action */}
                                  <td className="px-4 py-4 align-middle">
                                    <span className="font-bold text-xs sm:text-sm text-slate-800 flex items-center gap-2">
                                      <span className="w-2 h-2 rounded-full bg-[#0F75BC] shrink-0" />
                                      {commActionText}
                                    </span>
                                  </td>

                                  {/* 9. Status */}
                                  <td className="px-4 py-4 align-middle whitespace-nowrap text-right">
                                    {statusBadge(statusComputed)}
                                  </td>

                                  {/* 10. Actions */}
                                  <td className="px-4 py-4 align-middle whitespace-nowrap text-center">
                                    <div className="flex items-center justify-center gap-1.5">
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setSelectedLog(log)}
                                        className="h-8 px-3 rounded-lg text-xs font-bold border-blue-200 text-[#0F75BC] hover:bg-blue-50 shadow-2xs gap-1.5 cursor-pointer"
                                        title="View Details"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                        <span>View</span>
                                      </Button>
                                      <Button
                                        variant="outline"
                                        size="icon"
                                        onClick={() => setLogToDelete(log)}
                                        className="h-8 w-8 rounded-lg border-red-200 text-red-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                        title="Delete Record"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </Button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Communication Log Detail Dialog */}
      <Dialog open={!!selectedLog} onOpenChange={(open) => !open && setSelectedLog(null)}>
        <DialogContent className="max-w-2xl rounded-3xl p-6 md:p-8 bg-white max-h-[90vh] overflow-y-auto">
          {selectedLog && (
            <div className="space-y-6">
              <DialogHeader className="pb-4 border-b border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 border border-blue-100 rounded-full text-[#0F75BC] text-xs font-bold">
                    {commIcon(selectedLog)}
                    <span>{selectedLog.action || selectedLog.communication || selectedLog.type || "Blood Coordination Notice"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedLog.priority && (
                      <Badge className={
                        selectedLog.priority === "Emergency" || selectedLog.priority === "Critical"
                          ? "bg-red-50 text-red-700 border-red-200 font-bold text-xs"
                          : selectedLog.priority === "Urgent"
                            ? "bg-amber-50 text-amber-700 border-amber-200 font-bold text-xs"
                            : "bg-blue-50 text-[#0F75BC] border-blue-200 font-bold text-xs"
                      }>
                        {selectedLog.priority} Priority
                      </Badge>
                    )}
                    {statusBadge(
                      selectedLog.status === "Fulfilled" || selectedLog.status === "Completed" || (selectedLog.receivedUnits !== undefined && selectedLog.requestedUnits !== undefined && selectedLog.receivedUnits >= selectedLog.requestedUnits && selectedLog.requestedUnits > 0)
                        ? "Fulfilled"
                        : (selectedLog.receivedUnits !== undefined && selectedLog.requestedUnits !== undefined && selectedLog.receivedUnits > 0 && selectedLog.receivedUnits < selectedLog.requestedUnits)
                          ? "Partially Fulfilled"
                          : (selectedLog.deliveryStatus || selectedLog.status)
                    )}
                  </div>
                </div>
                <DialogTitle className="text-2xl font-extrabold text-slate-900 mt-3">
                  {selectedLog.hospitalName || "Hospital Notice"}
                </DialogTitle>
                <DialogDescription className="text-slate-500 font-medium text-xs mt-1">
                  {selectedLog.patientName && (
                    <span className="text-slate-800 font-bold mr-2">
                      Patient: {selectedLog.patientName}
                    </span>
                  )}
                  Dispatched from <span className="font-bold text-slate-700">{selectedLog.requestingHospitalName || "Requesting Hospital"}</span> on {formatDateTime(selectedLog.timestamp)}
                </DialogDescription>
              </DialogHeader>

              {/* Dual Channels Dispatch (Email + SMS) */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Simultaneous Communication Channels
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* 1. Email Channel Card */}
                  <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-100/90 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-bold text-blue-900">
                        <Mail className="w-4 h-4 text-[#0F75BC]" />
                        <span>Hospital Email</span>
                      </div>
                      <Badge className={
                        selectedLog.emailStatus === "Sent" || (!selectedLog.emailStatus && selectedLog.emailRecipient && selectedLog.emailRecipient !== "Unavailable")
                          ? "bg-blue-100/80 text-blue-800 border-blue-200 font-bold text-[10px]"
                          : selectedLog.emailStatus === "Failed"
                            ? "bg-red-100 text-red-700 border-red-200 font-bold text-[10px]"
                            : "bg-slate-100 text-slate-600 border-slate-200 font-bold text-[10px]"
                      }>
                        {selectedLog.emailStatus || (selectedLog.emailRecipient && selectedLog.emailRecipient !== "Unavailable" ? "Sent" : "Unavailable")}
                      </Badge>
                    </div>

                    <div className="text-xs space-y-1">
                      <span className="text-slate-400 font-bold uppercase text-[9px] block">Registered Email</span>
                      <span className="font-semibold text-slate-800 break-all block">
                        {selectedLog.emailRecipient || "Unavailable in database"}
                      </span>
                    </div>

                    {selectedLog.emailMessage && (
                      <div className="pt-2 border-t border-blue-100/80">
                        <span className="text-slate-400 font-bold uppercase text-[9px] block mb-1">Email Body Preview</span>
                        <div className="bg-white/90 p-2.5 rounded-xl border border-blue-100 text-[11px] text-slate-700 font-mono whitespace-pre-wrap max-h-32 overflow-y-auto leading-relaxed">
                          {selectedLog.emailMessage}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 2. SMS Alert Card */}
                  <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-100/90 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                        <Smartphone className="w-4 h-4 text-emerald-600" />
                        <span>Hospital Phone (SMS)</span>
                      </div>
                      <Badge className={
                        selectedLog.smsStatus === "Sent" || (!selectedLog.smsStatus && selectedLog.smsRecipient && selectedLog.smsRecipient !== "Unavailable")
                          ? "bg-emerald-100/80 text-emerald-800 border-emerald-200 font-bold text-[10px]"
                          : selectedLog.smsStatus === "Failed"
                            ? "bg-red-100 text-red-700 border-red-200 font-bold text-[10px]"
                            : "bg-slate-100 text-slate-600 border-slate-200 font-bold text-[10px]"
                      }>
                        {selectedLog.smsStatus || (selectedLog.smsRecipient && selectedLog.smsRecipient !== "Unavailable" ? "Sent" : "Unavailable")}
                      </Badge>
                    </div>

                    <div className="text-xs space-y-1">
                      <span className="text-slate-400 font-bold uppercase text-[9px] block">Registered Phone</span>
                      <span className="font-semibold text-slate-800 block">
                        {selectedLog.smsRecipient || "Unavailable in database"}
                      </span>
                    </div>

                    {selectedLog.smsMessage && (
                      <div className="pt-2 border-t border-emerald-100/80">
                        <span className="text-slate-400 font-bold uppercase text-[9px] block mb-1">Exact SMS Delivered</span>
                        <div className="bg-white/90 p-2.5 rounded-xl border border-emerald-100 text-[11px] text-slate-800 whitespace-pre-wrap max-h-32 overflow-y-auto leading-relaxed shadow-xs">
                          {selectedLog.smsMessage}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Notice Details if neither body is present */}
              {!selectedLog.emailMessage && !selectedLog.smsMessage && selectedLog.details && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <span className="font-bold text-slate-500 uppercase text-[10px] block">Notice Details</span>
                  <p className="text-sm font-semibold text-slate-800 leading-relaxed">
                    {selectedLog.details || selectedLog.message || selectedLog.errorInfo || "No additional message body provided."}
                  </p>
                </div>
              )}

              {/* Metadata Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs sm:text-sm">
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-400 font-extrabold uppercase block text-[10px] tracking-wider">Patient Name</span>
                  <span className="font-extrabold text-slate-900 truncate block text-sm sm:text-base" title={selectedLog.patientName || "Patient"}>
                    {selectedLog.patientName || "Patient"}
                  </span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-400 font-extrabold uppercase block text-[10px] tracking-wider">Hospital Name</span>
                  <span className="font-bold text-slate-800 truncate block text-sm sm:text-base" title={selectedLog.hospitalName}>
                    {selectedLog.hospitalName || selectedLog.requestingHospitalName || "Network Hospital"}
                  </span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-400 font-extrabold uppercase block text-[10px] tracking-wider">Required Group</span>
                  <span className="font-black text-red-600 text-sm sm:text-base truncate block">
                    {selectedLog.requestedBloodGroup || selectedLog.bloodGroup || "—"}
                  </span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-400 font-extrabold uppercase block text-[10px] tracking-wider">Given Group</span>
                  <span className="font-black text-emerald-700 text-sm sm:text-base truncate block">
                    {selectedLog.givenBloodGroup || selectedLog.receivedBloodGroup || (selectedLog.status === "Fulfilled" || selectedLog.status === "Completed" ? (selectedLog.requestedBloodGroup || selectedLog.bloodGroup) : "—")}
                  </span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-400 font-extrabold uppercase block text-[10px] tracking-wider">Units</span>
                  <span className="font-extrabold text-slate-900 text-sm sm:text-base truncate block">
                    {(selectedLog.receivedUnits !== undefined && selectedLog.receivedUnits > 0 ? selectedLog.receivedUnits : (selectedLog.requestedUnits !== undefined ? selectedLog.requestedUnits : (selectedLog.units !== undefined ? selectedLog.units : 1)))} {((selectedLog.receivedUnits !== undefined && selectedLog.receivedUnits > 0 ? selectedLog.receivedUnits : (selectedLog.requestedUnits !== undefined ? selectedLog.requestedUnits : (selectedLog.units !== undefined ? selectedLog.units : 1))) === 1) ? "Unit" : "Units"}
                  </span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-400 font-extrabold uppercase block text-[10px] tracking-wider">Time</span>
                  <span className="font-bold text-slate-700 text-xs sm:text-sm truncate block">
                    {formatDateTime(selectedLog.timestamp)}
                  </span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-400 font-extrabold uppercase block text-[10px] tracking-wider">Donor / Provider</span>
                  <span className="font-extrabold text-slate-900 text-sm sm:text-base truncate block" title={selectedLog.donorName || selectedLog.donor || "Hospital Blood Bank"}>
                    {selectedLog.donorName || selectedLog.donor || (selectedLog.status === "Fulfilled" || selectedLog.status === "Completed" ? (selectedLog.hospitalName || "Hospital Blood Bank") : "—")}
                  </span>
                </div>
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                  <span className="text-slate-400 font-extrabold uppercase block text-[10px] tracking-wider">Communication</span>
                  <span className="font-bold text-[#0F75BC] text-xs sm:text-sm truncate block">
                    {selectedLog.action || selectedLog.communication || selectedLog.type || "Blood request fulfilled"}
                  </span>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  onClick={() => setSelectedLog(null)}
                  className="bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold rounded-xl px-6 h-11 cursor-pointer"
                >
                  Close Record
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!logToDelete} onOpenChange={(open) => !open && setLogToDelete(null)}>
        <AlertDialogContent className="rounded-3xl p-6 md:p-8 bg-white max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-xl font-extrabold text-slate-900">
              Delete Communication Record
            </AlertDialogTitle>
            <AlertDialogDescription className="text-slate-600 text-sm font-medium mt-1">
              Are you sure you want to remove this communication record? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-4 flex gap-3">
            <AlertDialogCancel disabled={isDeleting} className="rounded-xl border-slate-200 font-bold">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? "Deleting..." : "Delete Record"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
