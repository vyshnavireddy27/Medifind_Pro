import { useState, useEffect, useCallback } from "react";
import {
  Droplets,
  Users,
  CheckCircle2,
  CheckCircle,
  AlertTriangle,
  Activity,
  RefreshCw,
  Filter,
  Search,
  ChevronUp,
  ChevronDown,
  Bell,
  Eye,
  PhoneCall,
  Mail,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  getBloodDashboard,
  updateRequestStatus,
  deleteBloodRequest,
  updateDonorContactStatus,
  deleteCommunicationLog,
  type BloodRequest,
  type BloodDonorInventoryEntry,
  type BloodCommunicationLog,
  type BloodDonor,
} from "@/lib/blood-bank.functions";
import { CoordinationPanel } from "./coordination-panel";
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
import { toast } from "sonner";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const PRIORITIES = ["All", "Critical", "Emergency", "Urgent", "Normal"];
const STATUSES = [
  "All",
  "Pending",
  "Searching",
  "Hospital Contacted",
  "Donor Contacted",
  "Partially Fulfilled",
  "Blood Found",
  "Fulfilled",
  "Cancelled",
  "Expired",
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function donorInventoryStatus(entry: BloodDonorInventoryEntry): { label: string; color: string } {
  if (entry.availableDonors >= 5)
    return { label: "Available", color: "text-green-600 bg-green-50 border-green-200" };
  if (entry.availableDonors >= 1)
    return { label: "Low Availability", color: "text-yellow-600 bg-yellow-50 border-yellow-200" };
  if (entry.registeredDonors >= 1)
    return { label: "No Match", color: "text-orange-600 bg-orange-50 border-orange-200" };
  return { label: "No Donors", color: "text-red-600 bg-primary/5 border-primary/20" };
}

function priorityBadge(p: string) {
  switch (p) {
    case "Critical":
      return "bg-primary text-primary-foreground";
    case "Emergency":
      return "bg-orange-500 text-white";
    case "Urgent":
      return "bg-yellow-500 text-white";
    default:
      return "bg-blue-100 text-blue-700";
  }
}

function statusBadge(s: string) {
  switch (s) {
    case "Fulfilled":
      return "bg-green-100 text-green-700";
    case "Blood Found":
      return "bg-emerald-100 text-emerald-700";
    case "Cancelled":
    case "Expired":
      return "bg-gray-100 text-gray-600";
    case "Searching":
    case "Hospital Contacted":
    case "Donor Contacted":
      return "bg-blue-100 text-blue-700";
    default:
      return "bg-yellow-100 text-yellow-700";
  }
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

// ─── Summary card ─────────────────────────────────────────────────────────────

function SummaryCard({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: number | string;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <Card className="shadow-sm hover:shadow-md border border-slate-200/80 rounded-2xl bg-slate-50/60 hover:bg-white transition-all duration-300 h-full">
      <CardContent className="p-5 flex flex-col justify-between h-full space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-bold uppercase tracking-wider text-slate-500 truncate max-w-[120px]">
            {label}
          </span>
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-2xs ${color}`}>
            <Icon className="h-5 w-5" />
          </div>
        </div>
        <div>
          <p className="text-3xl font-extrabold text-slate-900 tracking-tight">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Blood inventory grid ─────────────────────────────────────────────────────

const BLOOD_COMPATIBILITY: Record<
  import("@/lib/blood-bank.functions").BloodGroup,
  { donateTo: string[]; receiveFrom: string[] }
> = {
  "A+": { donateTo: ["A+", "AB+"], receiveFrom: ["A+", "A-", "O+", "O-"] },
  "A-": { donateTo: ["A+", "A-", "AB+", "AB-"], receiveFrom: ["A-", "O-"] },
  "B+": { donateTo: ["B+", "AB+"], receiveFrom: ["B+", "B-", "O+", "O-"] },
  "B-": { donateTo: ["B+", "B-", "AB+", "AB-"], receiveFrom: ["B-", "O-"] },
  "AB+": { donateTo: ["AB+"], receiveFrom: ["All Blood Groups"] },
  "AB-": { donateTo: ["AB+", "AB-"], receiveFrom: ["A-", "B-", "AB-", "O-"] },
  "O+": { donateTo: ["O+", "A+", "B+", "AB+"], receiveFrom: ["O+", "O-"] },
  "O-": { donateTo: ["All Blood Groups"], receiveFrom: ["O- Only"] },
};

function InventoryGrid({ inventory }: { inventory: BloodDonorInventoryEntry[] }) {
  return (
    <div className="p-8 md:p-10 rounded-[2.25rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/40 space-y-8">
      <div>
        <h3 className="text-2xl font-extrabold text-slate-900 flex items-center gap-3">
          <Droplets className="w-7 h-7 text-[#0F75BC] animate-pulse" />
          Blood Inventory &amp; Compatibility
        </h3>
        <p className="text-base text-slate-500 font-medium mt-1">Real-time availability breakdown and blood group transfer compatibility matrix.</p>
      </div>

      <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-4">
        {BLOOD_GROUPS.map((bg) => {
          const entry = inventory.find((i) => i.bloodGroup === bg) ?? {
            bloodGroup: bg as import("@/lib/blood-bank.functions").BloodGroup,
            registeredDonors: 0,
            availableDonors: 0,
            activeRequests: 0,
            lastUpdated: "",
          };
          const { label, color } = donorInventoryStatus(entry);
          const compatibility = BLOOD_COMPATIBILITY[bg as import("@/lib/blood-bank.functions").BloodGroup];
          
          return (
            <Card
              key={bg}
              className="bg-slate-50/60 border border-slate-200/80 rounded-2xl shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col justify-between"
            >
              <CardContent className="p-6 flex flex-col justify-between h-full space-y-5">
                {/* Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🩸</span>
                    <span className="text-2xl font-black tracking-tight text-slate-900">{bg}</span>
                  </div>
                  <Badge className={`text-xs px-2.5 py-1 font-bold ${
                    entry.availableDonors > 0 
                      ? "bg-emerald-500/10 text-emerald-600 border border-emerald-200" 
                      : "bg-slate-100 text-slate-500 border border-slate-200"
                  }`}>
                    {entry.availableDonors > 0 ? "Available" : "No Donors"}
                  </Badge>
                </div>

                {/* Available Donors Count */}
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-extrabold tracking-tight text-slate-900">
                    {entry.availableDonors}
                  </span>
                  <span className="text-sm text-slate-500 font-semibold">available donors</span>
                </div>

                <div className="h-px bg-slate-200/70" />

                {/* Compatibility Info */}
                <div className="space-y-4 text-sm">
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Can Donate To:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {compatibility.donateTo.map((target) => (
                        <Badge
                          key={target}
                          variant="secondary"
                          className="text-xs font-bold px-2.5 py-0.5 bg-blue-50 text-[#0F75BC] border border-blue-100 rounded-lg"
                        >
                          {target}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Can Receive From:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {compatibility.receiveFrom.map((source) => (
                        <Badge
                          key={source}
                          variant="outline"
                          className="text-xs font-bold px-2.5 py-0.5 border border-slate-200 text-slate-700 bg-white rounded-lg"
                        >
                          {source}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Detailed table */}
      <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50/90 border-b border-slate-200/80">
            <tr>
              {[
                "Blood Group",
                "Registered Donors",
                "Available Donors",
                "Active Requests",
                "Status",
              ].map((h) => (
                <th key={h} className="px-5 py-4 font-extrabold text-[15px] text-slate-900 tracking-normal whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {BLOOD_GROUPS.map((bg) => {
              const entry = inventory.find((i) => i.bloodGroup === bg) ?? {
                bloodGroup: bg as import("@/lib/blood-bank.functions").BloodGroup,
                registeredDonors: 0,
                availableDonors: 0,
                activeRequests: 0,
                lastUpdated: "",
              };
              const { label, color } = donorInventoryStatus(entry);
              return (
                <tr key={bg} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-5 py-4 font-extrabold text-[#0F75BC] text-[15px] align-middle">{bg}</td>
                  <td className="px-5 py-4 font-semibold text-slate-800 text-[15px] align-middle">{entry.registeredDonors}</td>
                  <td className="px-5 py-4 font-semibold text-slate-800 text-[15px] align-middle">{entry.availableDonors}</td>
                  <td className="px-5 py-4 font-semibold text-slate-800 text-[15px] align-middle">{entry.activeRequests}</td>
                  <td className="px-5 py-4 align-middle">
                    <Badge className={`text-xs font-bold px-3 py-1 ${color}`}>{label}</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Emergency alerts banner ──────────────────────────────────────────────────

function EmergencyBanner({ requests }: { requests: BloodRequest[] }) {
  const emergency = requests.filter(
    (r) =>
      (r.priority === "Emergency" || r.priority === "Critical") &&
      !["Fulfilled", "Cancelled", "Expired"].includes(r.status),
  );
  if (emergency.length === 0) return null;
  return (
    <div className="p-6 md:p-8 rounded-[2rem] border border-red-300/80 bg-red-50/60 dark:bg-red-950/30 shadow-md shadow-red-100/30 dark:shadow-none">
      <div className="flex items-center gap-2 mb-4">
        <AlertTriangle className="h-5 w-5 text-red-600 animate-pulse" />
        <span className="font-bold text-red-600 dark:text-red-400">
          {emergency.length} Active Emergency / Critical Blood Request
          {emergency.length > 1 ? "s" : ""}
        </span>
      </div>
      <div className="space-y-3">
        {emergency.map((r) => (
          <div
            key={r.id}
            className="flex flex-wrap items-center gap-3 rounded-xl bg-white/70 dark:bg-red-900/30 px-5 py-3.5 border border-primary/20"
          >
            <Badge className={priorityBadge(r.priority)}>{r.priority}</Badge>
            <span className="font-bold text-red-600 dark:text-red-300">{r.bloodGroup}</span>
            <span className="text-sm">{r.unitsRequired} units</span>
            <span className="text-sm font-medium">{r.hospitalName}</span>
            <span className="text-xs text-muted-foreground">{r.city}</span>
            <Badge className={`ml-auto text-xs ${statusBadge(r.status)}`}>{r.status}</Badge>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Requests table ───────────────────────────────────────────────────────────

function RequestsTable({
  requests,
  donors = [],
  hospitalSession,
  onStatusUpdate,
  onManageRequest,
}: {
  requests: BloodRequest[];
  donors?: BloodDonor[];
  hospitalSession?: any;
  onStatusUpdate: () => void;
  onManageRequest: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [filterBG, setFilterBG] = useState("All");
  const [filterPriority, setFilterPriority] = useState("All");
  const [filterStatus, setFilterStatus] = useState("All");
  const [sortField, setSortField] = useState<"createdAt" | "priority">("createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [updating, setUpdating] = useState<string | null>(null);
  const [requestToDelete, setRequestToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [viewingDonor, setViewingDonor] = useState<BloodDonor | null>(null);

  const handleUpdateDonorStatus = async (
    donorId: string,
    status: "Not Contacted" | "Contacted" | "Accepted" | "Declined",
  ) => {
    try {
      const res = await updateDonorContactStatus({ data: { donorId, contactStatus: status } });
      if (res.success) {
        onStatusUpdate();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const filtered = requests.filter((r) => {
    if (filterBG !== "All" && r.bloodGroup !== filterBG) return false;
    if (filterPriority !== "All" && r.priority !== filterPriority) return false;
    if (filterStatus !== "All") {
      if (filterStatus === "Pending") {
        if (["Fulfilled", "Blood Found", "Cancelled", "Expired"].includes(r.status)) return false;
      } else if (filterStatus === "Fulfilled") {
        if (r.status !== "Fulfilled" && r.status !== "Blood Found") return false;
      } else {
        if (r.status !== filterStatus) return false;
      }
    }
    if (search) {
      const q = search.toLowerCase();
      return (
        r.hospitalName.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        r.bloodGroup.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const dashboardDonors = (donors || []).sort(
    (a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime(),
  );

  const filteredDonors = dashboardDonors.filter((d) => {
    if (d.deleted) return false;
    const units = d.availableUnits !== undefined ? Number(d.availableUnits) : (d.available ? 1 : 0);
    if (units <= 0 || d.available === false || d.status === "inactive") return false;
    if (filterBG !== "All" && d.bloodGroup !== filterBG) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        d.name.toLowerCase().includes(q) ||
        d.city.toLowerCase().includes(q) ||
        d.phone.includes(q) ||
        d.email.toLowerCase().includes(q) ||
        d.preferredHospitalName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const aVal =
      sortField === "createdAt" ? new Date(a.createdAt).getTime() : priorityWeight(a.priority);
    const bVal =
      sortField === "createdAt" ? new Date(b.createdAt).getTime() : priorityWeight(b.priority);
    return sortDir === "desc" ? bVal - aVal : aVal - bVal;
  });

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  const markFulfilled = async (requestId: string) => {
    setUpdating(requestId);
    try {
      await updateRequestStatus({
        data: {
          requestId,
          status: "Fulfilled",
          fulfilledByType: "Hospital",
          fulfilledByName: "Coordinated via MediFind",
        },
      });
      onStatusUpdate();
    } catch (e) {
      console.error(e);
    } finally {
      setUpdating(null);
    }
  };

  const markSearching = async (requestId: string) => {
    setUpdating(requestId);
    try {
      await updateRequestStatus({ data: { requestId, status: "Searching" } });
      onStatusUpdate();
    } catch (e) {
      console.error(e);
    } finally {
      setUpdating(null);
    }
  };

  const confirmDelete = async () => {
    if (!requestToDelete) return;
    setIsDeleting(true);
    try {
      await deleteBloodRequest({ data: { requestId: requestToDelete } });
      setRequestToDelete(null);
      onStatusUpdate();
    } catch (e) {
      console.error(e);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search hospital, city, request ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 rounded-xl"
          />
        </div>
        <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
        <select
          value={filterBG}
          onChange={(e) => setFilterBG(e.target.value)}
          className="rounded-lg border border-input px-3 py-2 text-sm bg-background"
        >
          <option>All</option>
          {BLOOD_GROUPS.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <select
          value={filterPriority}
          onChange={(e) => setFilterPriority(e.target.value)}
          className="rounded-lg border border-input px-3 py-2 text-sm bg-background"
        >
          {PRIORITIES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="rounded-lg border border-input px-3 py-2 text-sm bg-background"
        >
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      <p className="text-xs text-muted-foreground">
        {filterStatus === "Donor Contacted" ? (
          <>
            Showing {filteredDonors.length} of {donors.length} registered donors
          </>
        ) : (
          <>
            Showing {sorted.length} of {requests.length} requests
          </>
        )}
      </p>

      {filterStatus === "Donor Contacted" ? (
        !hospitalSession ? (
          <div className="p-8 text-center text-red-600 border border-primary/20 rounded-xl bg-primary/5/10">
            <p className="font-semibold">Access Denied</p>
            <p className="text-xs text-muted-foreground mt-1">
              Only authenticated hospital users can access the donor contact list. Please log in as
              a hospital.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-border/80 shadow-md shadow-slate-200/40 dark:shadow-none bg-white dark:bg-card">
            <table className="w-full text-sm min-w-[950px] border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-100/90 dark:bg-muted/90 backdrop-blur-md border-b border-slate-200/80 dark:border-border">
                <tr>
                  <th className="px-4 py-3.5 text-left text-sm font-semibold text-foreground tracking-normal whitespace-nowrap">Donor Name &amp; ID</th>
                  <th className="px-4 py-3.5 text-left text-sm font-semibold text-foreground tracking-normal whitespace-nowrap">Blood Group</th>
                  <th className="px-4 py-3.5 text-left text-sm font-semibold text-foreground tracking-normal whitespace-nowrap">Phone Number</th>
                  <th className="px-4 py-3.5 text-left text-sm font-semibold text-foreground tracking-normal whitespace-nowrap">Email Address</th>
                  <th className="px-4 py-3.5 text-left text-sm font-semibold text-foreground tracking-normal whitespace-nowrap">Preferred Hospital</th>
                  <th className="px-4 py-3.5 text-left text-sm font-semibold text-foreground tracking-normal whitespace-nowrap">City</th>
                  <th className="px-4 py-3.5 text-left text-sm font-semibold text-foreground tracking-normal whitespace-nowrap">State</th>
                  <th className="px-4 py-3.5 text-left text-sm font-semibold text-foreground tracking-normal whitespace-nowrap">Last Donation</th>
                  <th className="px-4 py-3.5 text-left text-sm font-semibold text-foreground tracking-normal whitespace-nowrap">Availability</th>
                  <th className="px-4 py-3.5 text-left text-sm font-semibold text-foreground tracking-normal whitespace-nowrap">Registration Date</th>
                  <th className="px-4 py-3.5 text-left text-sm font-semibold text-foreground tracking-normal whitespace-nowrap">Contact Status</th>
                  <th className="px-4 py-3.5 text-left text-sm font-semibold text-foreground tracking-normal whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-border/60">
                {filteredDonors.length === 0 && (
                  <tr>
                    <td colSpan={12} className="px-4 py-12 text-center text-slate-400 font-medium text-sm">
                      No registered donors found.
                    </td>
                  </tr>
                )}
                {filteredDonors.map((d, idx) => (
                  <tr
                    key={d.id}
                    className={`group transition-all duration-200 hover:bg-blue-50/50 dark:hover:bg-accent/40 ${
                      idx % 2 === 0 ? "bg-white dark:bg-card" : "bg-slate-50/40 dark:bg-card/50"
                    }`}
                  >
                    {/* Donor Name & ID */}
                    <td className="px-4 py-3.5 whitespace-nowrap align-middle">
                      <div className="font-semibold text-foreground text-sm">{d.name || "—"}</div>
                      <div className="text-[10px] font-mono text-muted-foreground mt-0.5">
                        ID: {d.id?.slice(0, 16) || "—"}
                      </div>
                    </td>

                    {/* Blood Group Badge */}
                    <td className="px-4 py-3.5 whitespace-nowrap align-middle">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-50 text-red-600 border border-red-100 dark:bg-red-950/50 dark:text-red-400 dark:border-red-900/50 shadow-2xs">
                        {d.bloodGroup || "—"}
                      </span>
                    </td>

                    {/* Phone Number */}
                    <td className="px-4 py-3.5 font-mono text-xs text-foreground whitespace-nowrap font-medium align-middle">
                      {d.phone || "—"}
                    </td>

                    {/* Email */}
                    <td className="px-4 py-3.5 text-xs text-muted-foreground max-w-[140px] truncate align-middle" title={d.email}>
                      {d.email || "—"}
                    </td>

                    {/* Preferred Hospital */}
                    <td className="px-4 py-3.5 text-xs text-foreground max-w-[160px] truncate font-medium align-middle" title={d.preferredHospitalName}>
                      {d.preferredHospitalName || "—"}
                    </td>

                    {/* City & State */}
                    <td className="px-4 py-3.5 text-xs text-muted-foreground whitespace-nowrap align-middle">{d.city || "—"}</td>
                    <td className="px-4 py-3.5 text-xs text-muted-foreground whitespace-nowrap align-middle">{d.state || "—"}</td>

                    {/* Last Donation */}
                    <td className="px-4 py-3.5 text-xs text-muted-foreground whitespace-nowrap font-medium align-middle">
                      {d.lastDonationDate || "Never"}
                    </td>

                    {/* Availability Pill */}
                    <td className="px-4 py-3.5 whitespace-nowrap align-middle">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        d.available 
                          ? "bg-emerald-50 text-emerald-600 border border-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-900/50" 
                          : "bg-slate-100 text-slate-500 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${d.available ? "bg-emerald-500" : "bg-slate-400"}`} />
                        {d.available ? "Available" : "Unavailable"}
                      </span>
                    </td>

                    {/* Registration Date */}
                    <td className="px-4 py-3.5 text-xs text-muted-foreground whitespace-nowrap align-middle">
                      {d.registeredAt ? new Date(d.registeredAt).toLocaleDateString() : "—"}
                    </td>

                    {/* Contact Status Pill */}
                    <td className="px-4 py-3.5 whitespace-nowrap align-middle">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        d.contactStatus === "Contacted"
                          ? "bg-blue-50 text-primary border border-blue-100 dark:bg-blue-950/50 dark:text-primary dark:border-blue-900/50"
                          : d.contactStatus === "Accepted"
                          ? "bg-emerald-50 text-emerald-600 border border-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-900/50"
                          : d.contactStatus === "Declined"
                          ? "bg-red-50 text-red-600 border border-red-100 dark:bg-red-950/50 dark:text-red-400 dark:border-red-900/50"
                          : "bg-slate-100 text-slate-500 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
                      }`}>
                        {d.contactStatus || "Not Contacted"}
                      </span>
                    </td>

                    {/* Action Buttons */}
                    <td className="px-4 py-3.5 whitespace-nowrap align-middle">
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-2.5 rounded-lg text-xs font-semibold border-slate-200 dark:border-border text-foreground hover:bg-slate-50 dark:hover:bg-accent hover:scale-[1.02] active:scale-95 transition-all shadow-2xs gap-1 cursor-pointer"
                          onClick={() => setViewingDonor(d)}
                        >
                          <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                          View Details
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-2.5 rounded-lg text-xs font-semibold border-blue-200 text-primary bg-blue-50/50 hover:bg-blue-100/60 hover:scale-[1.02] active:scale-95 transition-all shadow-2xs gap-1 cursor-pointer"
                          onClick={async () => {
                            window.open(`tel:${d.phone}`);
                            await handleUpdateDonorStatus(d.id, "Contacted");
                          }}
                        >
                          <PhoneCall className="w-3.5 h-3.5 text-primary" />
                          Call Donor
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 px-2.5 rounded-lg text-xs font-semibold border-indigo-200 text-indigo-600 bg-indigo-50/50 hover:bg-indigo-100/60 hover:scale-[1.02] active:scale-95 transition-all shadow-2xs gap-1 cursor-pointer"
                          onClick={async () => {
                            window.open(`mailto:${d.email}`);
                            await handleUpdateDonorStatus(d.id, "Contacted");
                          }}
                        >
                          <Mail className="w-3.5 h-3.5 text-indigo-600" />
                          Send Email
                        </Button>
                        {d.contactStatus !== "Contacted" && (
                          <Button
                            size="sm"
                            className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white hover:scale-[1.02] active:scale-95 transition-all shadow-2xs gap-1 cursor-pointer"
                            onClick={() => handleUpdateDonorStatus(d.id, "Contacted")}
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            Mark as Contacted
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        )
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm min-w-[800px] border-collapse">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="px-4 py-3.5 text-left font-semibold text-sm text-foreground tracking-normal whitespace-nowrap">Request ID</th>
                <th className="px-4 py-3.5 text-left font-semibold text-sm text-foreground tracking-normal whitespace-nowrap">Blood Group</th>
                <th className="px-4 py-3.5 text-left font-semibold text-sm text-foreground tracking-normal whitespace-nowrap">Units</th>
                <th className="px-4 py-3.5 text-left font-semibold text-sm text-foreground tracking-normal whitespace-nowrap">Hospital</th>
                <th className="px-4 py-3.5 text-left font-semibold text-sm text-foreground tracking-normal whitespace-nowrap">City</th>
                <th
                  className="px-4 py-3.5 text-left font-semibold text-sm text-foreground tracking-normal whitespace-nowrap cursor-pointer select-none"
                  onClick={() => toggleSort("priority")}
                >
                  Priority{" "}
                  {sortField === "priority" ? (
                    sortDir === "desc" ? (
                      <ChevronDown className="inline h-3.5 w-3.5" />
                    ) : (
                      <ChevronUp className="inline h-3.5 w-3.5" />
                    )
                  ) : null}
                </th>
                <th
                  className="px-4 py-3.5 text-left font-semibold text-sm text-foreground tracking-normal whitespace-nowrap cursor-pointer select-none"
                  onClick={() => toggleSort("createdAt")}
                >
                  Time{" "}
                  {sortField === "createdAt" ? (
                    sortDir === "desc" ? (
                      <ChevronDown className="inline h-3.5 w-3.5" />
                    ) : (
                      <ChevronUp className="inline h-3.5 w-3.5" />
                    )
                  ) : null}
                </th>
                <th className="px-4 py-3.5 text-left font-semibold text-sm text-foreground tracking-normal whitespace-nowrap">Status</th>
                <th className="px-4 py-3.5 text-left font-semibold text-sm text-foreground tracking-normal whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {sorted.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                    No requests found.
                  </td>
                </tr>
              )}
              {sorted.map((r) => (
                <tr
                  key={r.id}
                  className={`hover:bg-muted/30 transition-colors ${r.priority === "Critical" || r.priority === "Emergency" ? "bg-primary/5/40 dark:bg-red-950/10" : ""}`}
                >
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                    {r.id.slice(-10)}
                  </td>
                  <td className="px-4 py-3 font-bold text-red-600">{r.bloodGroup}</td>
                  <td className="px-4 py-3">{r.unitsReceived ?? 0} / {r.unitsRequired}</td>
                  <td className="px-4 py-3 font-medium max-w-[150px] truncate">{r.hospitalName}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.city}</td>
                  <td className="px-4 py-3">
                    <Badge className={`text-xs ${priorityBadge(r.priority)}`}>{r.priority}</Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {timeAgo(r.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <Badge className={`text-xs ${statusBadge(r.status)}`}>{r.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1.5 flex-wrap">
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs h-7 border-primary/20 hover:border-red-400 text-red-600 hover:text-red-600 font-semibold"
                        onClick={() => onManageRequest(r.id)}
                      >
                        Manage Request
                      </Button>
                      {!["Fulfilled", "Cancelled", "Expired"].includes(r.status) && (
                        <Button
                          size="sm"
                          className="text-xs h-7 bg-green-600 hover:bg-green-700 text-white"
                          disabled={updating === r.id}
                          onClick={() => markFulfilled(r.id)}
                        >
                          {updating === r.id ? "…" : "Fulfilled"}
                        </Button>
                      )}
                      {r.status === "Fulfilled" && (
                        <Button
                          size="sm"
                          variant="destructive"
                          className="text-xs h-7"
                          onClick={() => setRequestToDelete(r.id)}
                        >
                          Delete
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Registered Donor Details Modal */}
      <AlertDialog open={!!viewingDonor} onOpenChange={(open) => !open && setViewingDonor(null)}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Donor Details</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2 text-red-900 pt-3 text-left">
              <div>
                <strong>Full Name:</strong> {viewingDonor?.name}
              </div>
              <div>
                <strong>Blood Group:</strong>{" "}
                <span className="text-red-600 font-bold">{viewingDonor?.bloodGroup}</span>
              </div>
              <div>
                <strong>Phone Number:</strong> {viewingDonor?.phone}
              </div>
              <div>
                <strong>Email Address:</strong> {viewingDonor?.email || "N/A"}
              </div>
              <div>
                <strong>Preferred Donation Hospital:</strong> {viewingDonor?.preferredHospitalName}
              </div>
              <div>
                <strong>City:</strong> {viewingDonor?.city}
              </div>
              <div>
                <strong>State:</strong> {viewingDonor?.state}
              </div>
              <div>
                <strong>Age / Gender:</strong> {viewingDonor?.age} / {viewingDonor?.gender}
              </div>
              <div>
                <strong>Weight:</strong> {viewingDonor?.weight} kg
              </div>
              <div>
                <strong>Availability Status:</strong>{" "}
                {viewingDonor?.available ? "Available" : "Unavailable"}
              </div>
              <div>
                <strong>Last Donation Date:</strong> {viewingDonor?.lastDonationDate || "Never"}
              </div>
              <div>
                <strong>Registration Date:</strong>{" "}
                {viewingDonor?.registeredAt
                  ? new Date(viewingDonor.registeredAt).toLocaleString()
                  : ""}
              </div>
              <div>
                <strong>Existing Conditions:</strong> {viewingDonor?.existingConditions || "None"}
              </div>
              <div>
                <strong>Medications:</strong> {viewingDonor?.medications || "None"}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Close</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={!!requestToDelete}
        onOpenChange={(open) => !open && setRequestToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this fulfilled blood request? This action cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-primary hover:bg-primary/90 text-white"
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function priorityWeight(p: string): number {
  switch (p) {
    case "Critical":
      return 4;
    case "Emergency":
      return 3;
    case "Urgent":
      return 2;
    default:
      return 1;
  }
}

// ─── Notifications panel ──────────────────────────────────────────────────────

function NotificationsPanel({ notifications: initialNotifications }: { notifications: BloodCommunicationLog[] }) {
  const [notifications, setNotifications] = useState<BloodCommunicationLog[]>(initialNotifications);
  const [logToDelete, setLogToDelete] = useState<BloodCommunicationLog | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  if (notifications.length === 0) {
    return (
      <p className="text-muted-foreground text-[14px] font-medium">
        No hospital communications yet. Send a blood request to see hospital-to-hospital
        coordination records here.
      </p>
    );
  }

  function commIcon(log: BloodCommunicationLog) {
    if (log.notificationType === "closure") return "✅";
    if (log.priority === "Emergency" || log.priority === "Critical") return "🚨";
    if (log.priority === "Urgent") return "⚠️";
    return "🩸";
  }

  function commMessage(log: BloodCommunicationLog): string {
    const from = log.requestingHospitalName || "Requesting Hospital";
    const to = log.hospitalName || log.hospitalId;

    if (log.notificationType === "closure") {
      return `Blood received successfully — closure confirmation sent to ${to}`;
    }

    if (log.errorInfo && log.errorInfo.includes("accepted Request")) {
      return `${to} accepted Request ${log.requestId}`;
    }

    const hasEmail = log.emailRecipient && log.emailRecipient !== "Unavailable";
    const hasSms = log.smsRecipient && log.smsRecipient !== "Unavailable";

    if (log.priority === "Emergency" || log.priority === "Critical") {
      if (hasSms && hasEmail) {
        return `Blood request sent from ${from} to ${to} — Email & SMS Sent`;
      }
      if (hasSms) {
        return `Emergency SMS sent to ${to} — SMS Sent`;
      }
      return `Blood request sent from ${from} to ${to} — Email Sent`;
    }

    const parts: string[] = [];
    if (hasEmail) parts.push("Email Sent");
    if (hasSms) parts.push("SMS Sent");
    if (parts.length === 0) {
      return `Blood request from ${from} to ${to} — Contact Unavailable`;
    }
    return `Blood request sent from ${from} to ${to} — ${parts.join(" & ")}`;
  }

  function statusColor(log: BloodCommunicationLog) {
    if (log.deliveryStatus === "Sent") return "bg-green-100 text-green-700 border-green-200";
    if (log.deliveryStatus === "Failed") return "bg-red-100 text-red-600 border-red-200";
    return "bg-slate-100 text-slate-600 border-slate-200";
  }

  async function handleConfirmDelete() {
    if (!logToDelete) return;
    setIsDeleting(true);
    try {
      const result = await deleteCommunicationLog({ data: { id: logToDelete.id } });
      if (result.success) {
        setNotifications((prev) => prev.filter((n) => n.id !== logToDelete.id));
        toast.success("Communication record deleted successfully.", { duration: 3500 });
      } else {
        toast.error("Failed to delete communication record.", { duration: 3500 });
      }
    } catch {
      toast.error("Error deleting communication record.", { duration: 3500 });
    } finally {
      setIsDeleting(false);
      setLogToDelete(null);
    }
  }

  return (
    <>
      <div className="space-y-3 w-full">
        {notifications.map((log) => (
          <div
            key={log.id}
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 md:p-5 w-full shadow-2xs hover:bg-slate-50 transition-colors"
          >
            <div className="flex items-start gap-3.5 flex-1 min-w-0">
              <span className="text-xl shrink-0 mt-0.5">{commIcon(log)}</span>
              <div className="space-y-1 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-[16px] font-bold text-slate-900">
                    {log.hospitalName || log.requestingHospitalName || "Hospital Communication"}
                  </span>
                  {log.priority && (
                    <span className="text-[12px] font-semibold px-2 py-0.5 text-[#0F75BC] bg-blue-50 border border-blue-100 rounded-md">
                      {log.priority}
                    </span>
                  )}
                </div>
                <p className="text-[14px] text-slate-700 leading-relaxed font-normal">
                  {commMessage(log)}
                </p>
                <p className="text-[13px] text-muted-foreground font-medium">
                  {timeAgo(log.timestamp)} · Hospital-to-Hospital · {new Date(log.timestamp).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
              <Badge className={`text-[12px] font-semibold px-2.5 py-1 rounded-full border ${statusColor(log)}`}>
                {log.deliveryStatus}
              </Badge>
              <Button
                variant="outline"
                size="icon"
                className="h-7 w-7 border-red-200 text-red-500 hover:bg-red-50 hover:text-red-600 hover:border-red-300 transition-colors"
                onClick={() => setLogToDelete(log)}
                title="Delete communication record"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <AlertDialog open={!!logToDelete} onOpenChange={(open) => { if (!open) setLogToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Communication Record</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this communication record? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={isDeleting}
              onClick={handleConfirmDelete}
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// ─── Main dashboard ───────────────────────────────────────────────────────────

export function BloodDashboard({ hospitalSession }: { hospitalSession?: any }) {
  const [data, setData] = useState<{
    totalActive: number;
    emergency: number;
    critical: number;
    fulfilled: number;
    registeredDonors: number;
    availableDonors: number;
    requests: BloodRequest[];
    inventory: BloodDonorInventoryEntry[];
    notifications: BloodCommunicationLog[];
    donors?: BloodDonor[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const d = await getBloodDashboard();
      setData(d);
    } catch (e) {
      console.error("[BloodDashboard]", e);
      setError("Could not load dashboard data. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (selectedRequestId) {
    return (
      <CoordinationPanel
        requestId={selectedRequestId}
        onBack={() => {
          setSelectedRequestId(null);
          load();
        }}
      />
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <RefreshCw className="h-8 w-8 animate-spin text-red-600" />
        <p className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium">Loading dashboard…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4 text-red-600">
        <AlertTriangle className="h-8 w-8" />
        <p>{error}</p>
        <Button onClick={load} variant="outline">
          Retry
        </Button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-[40px] animate-in fade-in duration-300">
      {/* Header & Refresh */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
            <Droplets className="w-8 h-8 text-[#0F75BC]" />
            Blood Bank Dashboard
          </h2>
          <p className="text-base text-slate-500 font-semibold mt-1">Real-time network summary, inventory status, and emergency blood coordination.</p>
        </div>
        <Button
          onClick={load}
          variant="outline"
          className="h-11 px-4 rounded-xl border-slate-200 font-extrabold text-sm hover:bg-slate-50 gap-2 cursor-pointer shadow-2xs shrink-0"
        >
          <RefreshCw className="w-4 h-4 text-[#0F75BC]" />
          Refresh
        </Button>
      </div>

      {/* Section 1: Network Summary Metrics */}
      <div className="p-8 md:p-10 rounded-[2.25rem] bg-white border border-slate-100 shadow-xl shadow-slate-200/40 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h3 className="text-2xl font-extrabold text-slate-900 flex items-center gap-3">
            <Activity className="w-7 h-7 text-[#0F75BC]" />
            Network Summary Metrics
          </h3>
          <span className="text-xs font-extrabold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            Live Network Sync
          </span>
        </div>

        {/* Six Summary Cards Grid */}
        <div className="grid gap-5 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 items-stretch">
          <SummaryCard
            label="Active Requests"
            value={data.totalActive}
            icon={Activity}
            color="bg-blue-50 text-[#0F75BC]"
          />
          <SummaryCard
            label="Emergency"
            value={data.emergency}
            icon={AlertTriangle}
            color="bg-orange-50 text-orange-600"
          />
          <SummaryCard
            label="Critical"
            value={data.critical}
            icon={AlertTriangle}
            color="bg-red-50 text-red-600"
          />
          <SummaryCard
            label="Fulfilled"
            value={data.fulfilled}
            icon={CheckCircle2}
            color="bg-emerald-50 text-emerald-600"
          />
          <SummaryCard
            label="Registered Donors"
            value={data.registeredDonors}
            icon={Users}
            color="bg-indigo-50 text-indigo-600"
          />
          <SummaryCard
            label="Available Donors"
            value={data.availableDonors}
            icon={Users}
            color="bg-teal-50 text-teal-600"
          />
        </div>
      </div>

      {/* Emergency alerts */}
      <EmergencyBanner requests={data.requests} />
    </div>
  );
}
