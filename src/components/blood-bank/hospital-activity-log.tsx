import { useState, useEffect, useMemo } from "react";
import { 
  ClipboardList, Droplets, Mail, Search, RefreshCw, Download, FileText, 
  CheckCircle2, Clock, AlertCircle, XCircle, ArrowUpRight, Filter, Calendar,
  ShieldCheck, UserCheck, Activity, Send, LogIn, LogOut, Package, RefreshCw as RotateCw, Edit, AlertTriangle
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { getHospitalActivityLogs, HospitalActivityLog, ActivityType, ActivityStatus } from "@/lib/blood-bank.functions";

type HospitalActivityLogProps = {
  hospitalSession: any;
};

const ALL_ACTIVITY_TYPES: ActivityType[] = [
  "Hospital Login",
  "Hospital Logout",
  "Blood Request Created",
  "Blood Request Updated",
  "Blood Request Accepted",
  "Blood Request Completed",
  "Blood Stock Updated",
  "Donor Contacted",
  "Email Notification Sent",
  "SMS Notification Sent",
  "Inventory Modified",
  "Hospital Profile Updated",
  "Emergency Request Raised",
  "Emergency Request Fulfilled",
];

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export function HospitalActivityLogComponent({ hospitalSession }: HospitalActivityLogProps) {
  const [logs, setLogs] = useState<HospitalActivityLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedDateRange, setSelectedDateRange] = useState<string>("all");
  const [selectedActivityType, setSelectedActivityType] = useState<string>("all");
  const [selectedBloodGroup, setSelectedBloodGroup] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");

  const fetchLogs = async (showToast = false) => {
    if (showToast) setRefreshing(true);
    else setLoading(true);
    try {
      const fetchedLogs = await getHospitalActivityLogs({
        data: { hospitalId: hospitalSession?.id },
      });
      setLogs(Array.isArray(fetchedLogs) ? fetchedLogs : []);
      if (showToast) {
        toast.success("Activity logs refreshed", { duration: 2500 });
      }
    } catch (err) {
      console.error("Failed to load activity logs:", err);
      if (showToast) {
        toast.error("Failed to refresh logs", { duration: 2500 });
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [hospitalSession?.id]);

  // Filter logic
  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      // 1. Search term (description, requestId, performedBy, activityType, bloodGroup)
      if (searchTerm.trim() !== "") {
        const query = searchTerm.toLowerCase();
        const matchDesc = log.description?.toLowerCase().includes(query);
        const matchReq = log.requestId?.toLowerCase().includes(query);
        const matchUser = log.performedBy?.toLowerCase().includes(query);
        const matchType = log.activityType?.toLowerCase().includes(query);
        const matchBg = log.bloodGroup?.toLowerCase().includes(query);
        if (!matchDesc && !matchReq && !matchUser && !matchType && !matchBg) {
          return false;
        }
      }

      // 2. Activity Type
      if (selectedActivityType !== "all" && log.activityType !== selectedActivityType) {
        return false;
      }

      // 3. Blood Group
      if (selectedBloodGroup !== "all" && log.bloodGroup !== selectedBloodGroup) {
        return false;
      }

      // 4. Status
      if (selectedStatus !== "all" && log.status !== selectedStatus) {
        return false;
      }

      // 5. Date Range
      if (selectedDateRange !== "all") {
        const logDate = new Date(log.timestamp).getTime();
        const now = Date.now();
        if (selectedDateRange === "today") {
          const startOfToday = new Date().setHours(0, 0, 0, 0);
          if (logDate < startOfToday) return false;
        } else if (selectedDateRange === "7days") {
          const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
          if (logDate < sevenDaysAgo) return false;
        } else if (selectedDateRange === "30days") {
          const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
          if (logDate < thirtyDaysAgo) return false;
        }
      }

      return true;
    });
  }, [logs, searchTerm, selectedDateRange, selectedActivityType, selectedBloodGroup, selectedStatus]);

  // Dashboard Summary Card Calculations
  const stats = useMemo(() => {
    const totalLogs = filteredLogs.length;
    const reqsCreated = filteredLogs.filter(
      (l) => l.activityType === "Blood Request Created" || l.activityType === "Emergency Request Raised"
    ).length;
    const stockUpdates = filteredLogs.filter(
      (l) => l.activityType === "Blood Stock Updated" || l.activityType === "Inventory Modified"
    ).length;
    const notificationsSent = filteredLogs.filter(
      (l) =>
        l.activityType === "Email Notification Sent" ||
        l.activityType === "SMS Notification Sent" ||
        l.activityType === "Donor Contacted"
    ).length;

    return { totalLogs, reqsCreated, stockUpdates, notificationsSent };
  }, [filteredLogs]);

  // CSV Export
  const exportToCSV = () => {
    if (filteredLogs.length === 0) {
      toast.error("No activity logs available to export.");
      return;
    }

    const headers = ["Date & Time", "Activity Type", "Description", "Blood Group", "Units", "Request ID", "Performed By", "Status"];
    const rows = filteredLogs.map((log) => [
      `"${new Date(log.timestamp).toLocaleString("en-IN")}"`,
      `"${log.activityType}"`,
      `"${log.description?.replace(/"/g, '""') || ""}"`,
      `"${log.bloodGroup || "-"}"`,
      `"${log.units !== undefined ? log.units : "-"}"`,
      `"${log.requestId || "-"}"`,
      `"${log.performedBy || "-"}"`,
      `"${log.status}"`,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Hospital_Activity_Logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV export downloaded successfully");
  };

  // PDF Export (Print format)
  const exportToPDF = () => {
    if (filteredLogs.length === 0) {
      toast.error("No activity logs available to export.");
      return;
    }

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.error("Please allow popups to generate PDF report.");
      return;
    }

    const hospitalName = hospitalSession?.name || "Hospital Administration";
    const dateStr = new Date().toLocaleString("en-IN");

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Hospital Activity Logs Report - ${hospitalName}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #1e293b; }
            .header { border-bottom: 2px solid #0F75BC; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: center; }
            .title { font-size: 24px; font-weight: bold; color: #0F75BC; margin: 0; }
            .subtitle { font-size: 14px; color: #64748b; margin-top: 4px; }
            .summary { display: flex; gap: 16px; margin-bottom: 24px; }
            .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; flex: 1; }
            .card-val { font-size: 20px; font-weight: bold; color: #0f172a; }
            .card-lbl { font-size: 12px; color: #64748b; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
            th { background: #f1f5f9; text-align: left; padding: 10px; border-bottom: 2px solid #cbd5e1; font-weight: bold; }
            td { padding: 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
            .badge { display: inline-block; padding: 4px 8px; border-radius: 4px; font-weight: bold; font-size: 10px; }
            .badge-success { background: #dcfce7; color: #15803d; }
            .badge-pending { background: #fef3c7; color: #b45309; }
            .badge-processing { background: #dbeafe; color: #1d4ed8; }
            .badge-failed { background: #fee2e2; color: #b91c1c; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="title">MediFind Hospital Activity Logs</h1>
              <div class="subtitle">${hospitalName} | Generated: ${dateStr}</div>
            </div>
          </div>
          <div class="summary">
            <div class="card"><div class="card-val">${stats.totalLogs}</div><div class="card-lbl">Total Logs</div></div>
            <div class="card"><div class="card-val">${stats.reqsCreated}</div><div class="card-lbl">Requests Created</div></div>
            <div class="card"><div class="card-val">${stats.stockUpdates}</div><div class="card-lbl">Stock Updates</div></div>
            <div class="card"><div class="card-val">${stats.notificationsSent}</div><div class="card-lbl">Notifications Sent</div></div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>Activity Type</th>
                <th>Description</th>
                <th>Blood Group</th>
                <th>Units</th>
                <th>Request ID</th>
                <th>Performed By</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${filteredLogs
                .map(
                  (log) => `
                <tr>
                  <td style="white-space:nowrap">${new Date(log.timestamp).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</td>
                  <td><strong>${log.activityType}</strong></td>
                  <td>${log.description}</td>
                  <td>${log.bloodGroup || "-"}</td>
                  <td>${log.units !== undefined ? `${log.units} Units` : "-"}</td>
                  <td style="font-family:monospace">${log.requestId || "-"}</td>
                  <td>${log.performedBy}</td>
                  <td><span class="badge badge-${log.status.toLowerCase()}">${log.status}</span></td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  // Helper for Status Badges
  const renderStatusBadge = (status: ActivityStatus) => {
    switch (status) {
      case "Success":
        return (
          <Badge className="bg-emerald-500 text-white border-none font-semibold text-xs px-2.5 py-1 gap-1.5 inline-flex items-center w-fit shadow-2xs rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
            Success
          </Badge>
        );
      case "Pending":
        return (
          <Badge className="bg-amber-500 text-white border-none font-semibold text-xs px-2.5 py-1 gap-1.5 inline-flex items-center w-fit shadow-2xs rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
            Pending
          </Badge>
        );
      case "Processing":
        return (
          <Badge className="bg-[#0F75BC] text-white border-none font-semibold text-xs px-2.5 py-1 gap-1.5 inline-flex items-center w-fit shadow-2xs rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-spin"></span>
            Processing
          </Badge>
        );
      case "Failed":
        return (
          <Badge className="bg-red-500 text-white border-none font-semibold text-xs px-2.5 py-1 gap-1.5 inline-flex items-center w-fit shadow-2xs rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
            Failed
          </Badge>
        );
      default:
        return (
          <Badge className="bg-slate-100 text-slate-700 border-none font-semibold text-xs px-2.5 py-1 rounded-full">
            {status}
          </Badge>
        );
    }
  };

  // Helper for Category Icons
  const getActivityIcon = (type: ActivityType) => {
    switch (type) {
      case "Hospital Login":
        return <LogIn className="w-4 h-4 text-emerald-500" />;
      case "Hospital Logout":
        return <LogOut className="w-4 h-4 text-slate-400" />;
      case "Blood Request Created":
      case "Emergency Request Raised":
        return <Droplets className="w-4 h-4 text-red-500" />;
      case "Blood Request Updated":
      case "Blood Request Accepted":
      case "Blood Request Completed":
      case "Emergency Request Fulfilled":
        return <CheckCircle2 className="w-4 h-4 text-blue-500" />;
      case "Blood Stock Updated":
      case "Inventory Modified":
        return <Package className="w-4 h-4 text-amber-500" />;
      case "Email Notification Sent":
      case "SMS Notification Sent":
      case "Donor Contacted":
        return <Mail className="w-4 h-4 text-purple-500" />;
      case "Hospital Profile Updated":
        return <UserCheck className="w-4 h-4 text-indigo-500" />;
      default:
        return <Activity className="w-4 h-4 text-primary" />;
    }
  };

  return (
    <div className="space-y-[40px] pb-12 animate-in fade-in duration-300">
      {/* Header Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-2">
        <div>
          <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
            <ClipboardList className="w-9 h-9 text-[#0F75BC]" />
            Hospital Activity Logs
          </h2>
          <p className="text-base text-slate-500 mt-1 font-semibold">
            Complete audit trail of all hospital operations, blood requests, stock updates, and notifications across the MediFind Network.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Button
            variant="outline"
            onClick={() => fetchLogs(true)}
            disabled={refreshing}
            className="h-11 px-4 rounded-xl border-slate-200 font-extrabold text-sm hover:bg-slate-50 gap-2 cursor-pointer shadow-2xs"
          >
            <RotateCw className={`w-4 h-4 text-[#0F75BC] ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>

          <Button
            onClick={exportToCSV}
            className="h-11 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-sm gap-2 shadow-md cursor-pointer transition-all hover:scale-[1.02] active:scale-95"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </Button>

          <Button
            variant="outline"
            onClick={exportToPDF}
            className="h-11 px-4 rounded-xl border-blue-200 text-[#0F75BC] hover:bg-blue-50 font-extrabold text-sm gap-2 shadow-2xs cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            Print / PDF
          </Button>
        </div>
      </div>

      {/* DASHBOARD SUMMARY CARDS (4 CARDS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Total Activity Logs */}
        <Card className="shadow-lg shadow-slate-200/50 dark:shadow-none border-slate-100 dark:border-border rounded-[1.5rem] bg-white dark:bg-card p-6 overflow-hidden relative group hover:border-primary/40 transition-all">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 dark:text-muted-foreground">
                Total Activity Logs
              </span>
              <div className="text-3xl font-black text-slate-900 dark:text-foreground tracking-tight">
                📋 {stats.totalLogs}
              </div>
            </div>
            <div className="w-13 h-13 rounded-2xl bg-blue-50 dark:bg-blue-950/60 flex items-center justify-center text-[#0F75BC] dark:text-blue-400 group-hover:scale-110 transition-transform">
              <ClipboardList className="w-6 h-6" />
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-muted-foreground mt-3 font-semibold flex items-center gap-1">
            <span className="text-emerald-500 font-bold">100% Real</span> Database audit records
          </p>
        </Card>

        {/* Card 2: Blood Requests Created */}
        <Card className="shadow-lg shadow-slate-200/50 dark:shadow-none border-slate-100 dark:border-border rounded-[1.5rem] bg-white dark:bg-card p-6 overflow-hidden relative group hover:border-red-500/40 transition-all">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 dark:text-muted-foreground">
                Blood Requests Created
              </span>
              <div className="text-3xl font-black text-slate-900 dark:text-foreground tracking-tight">
                🩸 {stats.reqsCreated}
              </div>
            </div>
            <div className="w-13 h-13 rounded-2xl bg-red-50 dark:bg-red-950/60 flex items-center justify-center text-red-600 dark:text-red-400 group-hover:scale-110 transition-transform">
              <Droplets className="w-6 h-6" />
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-muted-foreground mt-3 font-semibold">
            Normal &amp; Emergency network requests
          </p>
        </Card>

        {/* Card 3: Blood Stock Updates */}
        <Card className="shadow-lg shadow-slate-200/50 dark:shadow-none border-slate-100 dark:border-border rounded-[1.5rem] bg-white dark:bg-card p-6 overflow-hidden relative group hover:border-amber-500/40 transition-all">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 dark:text-muted-foreground">
                Blood Stock Updates
              </span>
              <div className="text-3xl font-black text-slate-900 dark:text-foreground tracking-tight">
                📦 {stats.stockUpdates}
              </div>
            </div>
            <div className="w-13 h-13 rounded-2xl bg-amber-50 dark:bg-amber-950/60 flex items-center justify-center text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform">
              <Package className="w-6 h-6" />
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-muted-foreground mt-3 font-semibold">
            Physical hospital inventory changes
          </p>
        </Card>

        {/* Card 4: Notifications Sent */}
        <Card className="shadow-lg shadow-slate-200/50 dark:shadow-none border-slate-100 dark:border-border rounded-[1.5rem] bg-white dark:bg-card p-6 overflow-hidden relative group hover:border-purple-500/40 transition-all">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 dark:text-muted-foreground">
                Notifications Sent
              </span>
              <div className="text-3xl font-black text-slate-900 dark:text-foreground tracking-tight">
                📧 {stats.notificationsSent}
              </div>
            </div>
            <div className="w-13 h-13 rounded-2xl bg-purple-50 dark:bg-purple-950/60 flex items-center justify-center text-purple-600 dark:text-purple-400 group-hover:scale-110 transition-transform">
              <Mail className="w-6 h-6" />
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-muted-foreground mt-3 font-semibold">
            Automated Email &amp; SMS alerts
          </p>
        </Card>
      </div>

      {/* FILTER & CONTROL BAR */}
      <Card className="shadow-lg shadow-slate-200/30 dark:shadow-none border-slate-100 dark:border-border rounded-[2rem] bg-white dark:bg-card overflow-hidden">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-border pb-3">
            <span className="text-sm font-extrabold text-slate-900 dark:text-foreground flex items-center gap-2">
              <Filter className="w-4 h-4 text-primary" /> Filter Activity Logs
            </span>
            {(searchTerm || selectedDateRange !== "all" || selectedActivityType !== "all" || selectedBloodGroup !== "all" || selectedStatus !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchTerm("");
                  setSelectedDateRange("all");
                  setSelectedActivityType("all");
                  setSelectedBloodGroup("all");
                  setSelectedStatus("all");
                }}
                className="h-8 text-xs font-bold text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                Reset Filters
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {/* Search Input */}
            <div className="relative col-span-1 sm:col-span-2 md:col-span-1 lg:col-span-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search activity, ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 h-11 rounded-xl bg-slate-50 dark:bg-background border-slate-200 dark:border-border text-sm font-semibold focus:ring-2 focus:ring-primary"
              />
            </div>

            {/* Date Range Select */}
            <div>
              <select
                value={selectedDateRange}
                onChange={(e) => setSelectedDateRange(e.target.value)}
                className="w-full h-11 rounded-xl bg-slate-50 dark:bg-background border border-slate-200 dark:border-border px-3.5 text-sm font-semibold text-slate-700 dark:text-foreground outline-none focus:ring-2 focus:ring-primary cursor-pointer"
              >
                <option value="all">📅 Date: All Time</option>
                <option value="today">Today</option>
                <option value="7days">Last 7 Days</option>
                <option value="30days">Last 30 Days</option>
              </select>
            </div>

            {/* Activity Type Select */}
            <div>
              <select
                value={selectedActivityType}
                onChange={(e) => setSelectedActivityType(e.target.value)}
                className="w-full h-11 rounded-xl bg-slate-50 dark:bg-background border border-slate-200 dark:border-border px-3.5 text-sm font-semibold text-slate-700 dark:text-foreground outline-none focus:ring-2 focus:ring-primary cursor-pointer truncate"
              >
                <option value="all">⚡ All Activity Types</option>
                {ALL_ACTIVITY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            {/* Blood Group Select */}
            <div>
              <select
                value={selectedBloodGroup}
                onChange={(e) => setSelectedBloodGroup(e.target.value)}
                className="w-full h-11 rounded-xl bg-slate-50 dark:bg-background border border-slate-200 dark:border-border px-3.5 text-sm font-semibold text-slate-700 dark:text-foreground outline-none focus:ring-2 focus:ring-primary cursor-pointer"
              >
                <option value="all">🩸 All Blood Groups</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Select */}
            <div>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full h-11 rounded-xl bg-slate-50 dark:bg-background border border-slate-200 dark:border-border px-3.5 text-sm font-semibold text-slate-700 dark:text-foreground outline-none focus:ring-2 focus:ring-primary cursor-pointer"
              >
                <option value="all">🏷️ All Statuses</option>
                <option value="Success">🟢 Success</option>
                <option value="Pending">🟡 Pending</option>
                <option value="Processing">🔵 Processing</option>
                <option value="Failed">🔴 Failed</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* TWO COMPLETELY SEPARATE VERTICAL SECTIONS WITH 40PX SPACING */}
      <div className="space-y-10 w-full">
        {/* SECTION 1 — ACTIVITY RECORDS */}
        <div className="w-full space-y-4">
          <Card className="shadow-xl shadow-slate-200/40 border border-slate-100 rounded-[2.25rem] overflow-hidden bg-white w-full">
            <CardContent className="p-0">
              <div className="px-7 py-6 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-50/80 to-blue-50/20">
                <div>
                  <h3 className="font-extrabold text-2xl text-slate-900 tracking-tight">Activity Records</h3>
                  <p className="text-sm text-slate-500 font-semibold mt-1">
                    Showing {filteredLogs.length} of {logs.length} logged activities
                  </p>
                </div>
              </div>

              {/* Full-Width Activity Records HTML Table */}
              <div className="w-full overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse min-w-[800px]">
                  <thead className="bg-slate-50/90 border-b border-slate-200/80">
                    <tr>
                      <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap">
                        Date &amp; Time
                      </th>
                      <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap">
                        Activity Type
                      </th>
                      <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal">
                        Description
                      </th>
                      <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap">
                        Group
                      </th>
                      <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap">
                        Units
                      </th>
                      <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap">
                        Request ID
                      </th>
                      <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap">
                        Performed By
                      </th>
                      <th className="px-3.5 py-3 font-bold text-sm text-slate-900 tracking-normal whitespace-nowrap text-right">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {loading ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                          <div className="flex items-center justify-center gap-2">
                            <RotateCw className="w-5 h-5 animate-spin text-[#0F75BC]" />
                            <span className="font-semibold text-sm">Loading database logs...</span>
                          </div>
                        </td>
                      </tr>
                    ) : filteredLogs.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                          <ClipboardList className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                          <p className="font-bold text-base text-slate-700">No activity logs found</p>
                          <p className="text-sm text-slate-400 mt-1">Try adjusting your search terms or filter criteria.</p>
                        </td>
                      </tr>
                    ) : (
                      filteredLogs.map((log) => {
                        const dateFormatted = new Date(log.timestamp).toLocaleString("en-IN", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        });

                        return (
                          <tr key={log.id} className="hover:bg-slate-50/80 transition-colors group">
                            {/* Date & Time */}
                            <td className="px-3.5 py-3 font-medium text-xs text-slate-600 whitespace-nowrap align-middle">
                              {dateFormatted}
                            </td>

                            {/* Activity Type */}
                            <td className="px-3.5 py-3 align-middle whitespace-nowrap">
                              <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
                                {getActivityIcon(log.activityType)}
                                <span>{log.activityType}</span>
                              </div>
                            </td>

                            {/* Description */}
                            <td className="px-3.5 py-3 font-medium text-sm text-slate-800 align-middle">
                              {log.description}
                            </td>

                            {/* Blood Group */}
                            <td className="px-3.5 py-3 align-middle whitespace-nowrap">
                              {log.bloodGroup ? (
                                <Badge variant="outline" className="font-bold text-xs text-red-600 bg-red-50 border-red-200 px-2 py-0.5">
                                  {log.bloodGroup}
                                </Badge>
                              ) : (
                                <span className="text-slate-300">-</span>
                              )}
                            </td>

                            {/* Units */}
                            <td className="px-3.5 py-3 font-bold text-sm text-slate-800 align-middle whitespace-nowrap">
                              {log.units !== undefined ? `${log.units} Units` : "-"}
                            </td>

                            {/* Request ID */}
                            <td className="px-3.5 py-3 align-middle whitespace-nowrap font-mono text-xs">
                              {log.requestId ? (
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold border border-slate-200">
                                  {log.requestId}
                                </span>
                              ) : (
                                <span className="text-slate-300">-</span>
                              )}
                            </td>

                            {/* Performed By */}
                            <td className="px-3.5 py-3 font-medium text-sm text-slate-600 align-middle whitespace-nowrap">
                              {log.performedBy || hospitalSession?.name || "Hospital Admin"}
                            </td>

                            {/* Status Badge */}
                            <td className="px-3.5 py-3 align-middle text-right whitespace-nowrap">
                              {renderStatusBadge(log.status)}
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

        {/* SECTION 2 — RECENT ACTIVITY (VERTICALLY BELOW ACTIVITY RECORDS WITH EXACT 40PX SPACING) */}
        <div className="w-full space-y-4">
          <Card className="shadow-xl shadow-slate-200/40 border border-slate-100 rounded-[2.25rem] overflow-hidden bg-white w-full">
            <CardContent className="p-7 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-extrabold text-2xl text-slate-900 flex items-center gap-3">
                    <Clock className="w-6 h-6 text-[#0F75BC]" />
                    Recent Activity
                  </h3>
                  <p className="text-sm text-slate-500 font-semibold mt-1">
                    Live chronological event feed across hospital operations
                  </p>
                </div>
              </div>

              {/* Full Width Vertical Timeline List */}
              <div className="space-y-3.5 relative before:absolute before:inset-0 before:left-4 before:w-0.5 before:bg-slate-100">
                {filteredLogs.slice(0, 10).map((log, index) => {
                  const timeFormatted = new Date(log.timestamp).toLocaleTimeString("en-IN", {
                    hour: "2-digit",
                    minute: "2-digit",
                  });
                  const dateFormatted = new Date(log.timestamp).toLocaleDateString("en-IN", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  });

                  return (
                    <div key={log.id || index} className="relative flex items-start gap-4 group w-full">
                      {/* Timeline Dot */}
                      <div className="w-8 h-8 rounded-full bg-white border-2 border-[#0F75BC] text-[#0F75BC] flex items-center justify-center shrink-0 shadow-xs z-10 group-hover:scale-110 transition-transform mt-0.5">
                        {getActivityIcon(log.activityType)}
                      </div>

                      {/* Content Card spanning full width */}
                      <div className="flex-1 bg-slate-50/70 p-3.5 md:p-4 rounded-2xl border border-slate-100 group-hover:border-blue-200 transition-all space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <span className="font-bold text-base text-slate-900">
                              {log.activityType}
                            </span>
                            {log.bloodGroup && (
                              <Badge className="bg-red-50 text-red-600 border border-red-200 font-semibold text-xs px-2 py-0.5">
                                {log.bloodGroup}
                              </Badge>
                            )}
                          </div>
                          <span className="text-xs font-medium text-slate-500">
                            {dateFormatted} at {timeFormatted}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 leading-normal">
                          {log.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-500 font-medium">
                          <span>Performed by: <strong className="text-slate-800">{log.performedBy || hospitalSession?.name || "Hospital Admin"}</strong></span>
                          {log.units !== undefined && <span>Units: <strong className="text-slate-800">{log.units}</strong></span>}
                          {log.requestId && <span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-slate-700">Req: {log.requestId}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {filteredLogs.length === 0 && (
                  <p className="text-sm text-center text-slate-400 py-6 font-medium">No timeline events to show</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
