import { useState, useEffect } from "react";
import {
  MessageSquare,
  Search,
  RefreshCw,
  Clock,
  Building2,
  Calendar,
  RotateCcw,
  User,
  Droplet,
  MapPin,
  CheckCircle2,
  Copy,
  Check,
  Eye,
  ShieldCheck,
  Activity,
  Heart,
  FileText,
  Hospital,
  Ban,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  getDonorHospitalCommunications,
  isToday,
  getTodayDateHeader,
  type DonorHospitalCommunication,
  type BloodGroup,
} from "@/lib/blood-bank.functions";
import { toast } from "sonner";

export function DonorRecentCommunicationsPage({
  donorSession,
  donorDetails,
  onNavigateToRegister,
  hospitalSession,
}: {
  donorSession?: any;
  donorDetails?: any;
  onNavigateToRegister?: () => void;
  hospitalSession?: any;
}) {
  const [communications, setCommunications] = useState<DonorHospitalCommunication[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterBloodGroup, setFilterBloodGroup] = useState<string>("All");
  const [filterHospital, setFilterHospital] = useState<string>("All");
  const [filterEmergencyStatus, setFilterEmergencyStatus] = useState<string>("All");
  const [filterStatus, setFilterStatus] = useState<string>("All");
  const [datePreset, setDatePreset] = useState<string>("All Dates");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedRecord, setSelectedRecord] = useState<DonorHospitalCommunication | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchCommunications = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    try {
      const currentHospId =
        hospitalSession?.id ||
        donorSession?.associatedHospitalId ||
        donorSession?.hospitalId ||
        donorSession?.preferredHospitalId ||
        donorDetails?.preferredHospitalId ||
        donorDetails?.hospitalId ||
        (donorSession?.id && (donorSession.id.toUpperCase().includes("HOSP") || donorSession.id.toLowerCase().includes("yashoda") || donorSession.id.toLowerCase().includes("stjude") || donorSession.id.toLowerCase().includes("apollo") || donorSession.id.toLowerCase().includes("care")) ? donorSession.id : "") ||
        "";
      const res = await getDonorHospitalCommunications({
        data: {
          donorId: donorSession?.id || donorDetails?.id,
          donorEmail: donorSession?.email || donorDetails?.email,
          donorPhone: donorSession?.phone || donorDetails?.phone,
          hospitalId: currentHospId || undefined,
        },
      });
      if (res.success && Array.isArray(res.communications)) {
        setCommunications(res.communications);
      }
    } catch (err) {
      console.error("[DonorRecentCommunications] fetch error:", err);
      toast.error("Failed to load patient requirements and communications");
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchCommunications();
  }, [donorSession?.id, donorDetails?.id, hospitalSession?.id]);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleClearFilters = () => {
    setSearchQuery("");
    setFilterBloodGroup("All");
    setFilterHospital("All");
    setFilterEmergencyStatus("All");
    setFilterStatus("All");
    setDatePreset("All Dates");
    setFromDate("");
    setToDate("");
  };

  const isFilterActive =
    searchQuery.trim() !== "" ||
    filterBloodGroup !== "All" ||
    filterHospital !== "All" ||
    filterEmergencyStatus !== "All" ||
    filterStatus !== "All" ||
    datePreset !== "All Dates" ||
    fromDate !== "" ||
    toDate !== "";

  // Distinct requesting & fulfilling hospitals for dropdown
  const uniqueHospitals = Array.from(
    new Set(
      communications
        .flatMap((c) => [c.fulfilledByHospitalName, c.requestingHospitalName, c.hospitalName])
        .filter(Boolean) as string[],
    ),
  ).sort();

  // Date filtering logic
  const isWithinDateFilter = (
    timestamp: string,
    preset = "All Dates",
    from = "",
    to = "",
  ): boolean => {
    if (preset === "All Dates" && !from && !to) return true;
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

  const filteredCommunications = communications.filter((comm) => {
    const q = searchQuery.toLowerCase().trim();
    const reqHospName = (comm.requestingHospitalName || comm.hospitalName || "").toLowerCase();
    const fulfillingHospName = (comm.fulfilledByHospitalName || "").toLowerCase();
    const reqHospCity = (comm.requestingHospitalCity || comm.hospitalCity || "").toLowerCase();
    const donorNameStr = (comm.fulfilledByDonorName || comm.donorName || "").toLowerCase();
    const priorityStr = (comm.priority || "").toLowerCase();
    const statusStr = (comm.status || "").toLowerCase();

    const matchesSearch =
      !q ||
      comm.patientName.toLowerCase().includes(q) ||
      reqHospName.includes(q) ||
      fulfillingHospName.includes(q) ||
      reqHospCity.includes(q) ||
      donorNameStr.includes(q) ||
      comm.bloodGroup.toLowerCase().includes(q) ||
      (comm.givenBloodGroup && comm.givenBloodGroup.toLowerCase().includes(q)) ||
      comm.requestId.toLowerCase().includes(q) ||
      priorityStr.includes(q) ||
      statusStr.includes(q) ||
      (comm.activityType && comm.activityType.toLowerCase().includes(q));

    const matchesBG =
      filterBloodGroup === "All" || comm.bloodGroup === filterBloodGroup || comm.givenBloodGroup === filterBloodGroup;

    const currentHosp = comm.fulfilledByHospitalName || comm.requestingHospitalName || comm.hospitalName;
    const matchesHospital =
      filterHospital === "All" ||
      currentHosp === filterHospital ||
      comm.requestingHospitalName === filterHospital ||
      comm.hospitalName === filterHospital ||
      comm.fulfilledByHospitalName === filterHospital;

    const isEmerg =
      comm.isEmergency !== undefined
        ? Boolean(comm.isEmergency)
        : comm.priority === "Emergency" ||
          comm.priority === "Critical" ||
          comm.priority === "Urgent";

    const matchesEmergency =
      filterEmergencyStatus === "All" ||
      (filterEmergencyStatus === "Emergency" && isEmerg) ||
      (filterEmergencyStatus === "Not Emergency" && !isEmerg);

    const matchesStatus =
      filterStatus === "All" ||
      comm.status === filterStatus ||
      (filterStatus === "Fulfilled" && (comm.status === "Fulfilled" || comm.status === "Completed")) ||
      (filterStatus === "Partially Fulfilled" && comm.status === "Partially Fulfilled") ||
      (filterStatus === "Pending" && comm.status === "Pending") ||
      (filterStatus === "No Longer Needed" && (comm.status === "No Longer Needed" || comm.status === "No Longer Required"));

    const matchesDate = isWithinDateFilter(comm.timestamp, datePreset, fromDate, toDate);

    return matchesSearch && matchesBG && matchesHospital && matchesEmergency && matchesStatus && matchesDate;
  });

  const totalLogs = communications.length;
  const todayCount = communications.filter((c) => isToday(c.timestamp)).length;
  const distinctHospitalsCount = uniqueHospitals.length;
  const totalUnitsFulfilled = communications.reduce((sum, c) => sum + (c.unitsReceived || 0), 0);

  const getBloodGroupBadge = (bg: BloodGroup) => {
    return (
      <Badge className="bg-red-50 text-red-700 border border-red-200 font-extrabold text-xs px-2.5 py-0.5 rounded-lg">
        {bg}
      </Badge>
    );
  };

  const renderStatusBadge = (status?: string) => {
    switch (status) {
      case "Fulfilled":
      case "Completed":
        return (
          <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-xs px-3 py-1 rounded-full flex items-center gap-1 shadow-2xs">
            <Check className="w-3 h-3 text-emerald-600" />
            Fulfilled
          </Badge>
        );
      case "Partially Fulfilled":
      case "Partially Received":
        return (
          <Badge className="bg-amber-50 text-amber-700 border border-amber-200 font-bold text-xs px-3 py-1 rounded-full flex items-center gap-1 shadow-2xs">
            <Clock className="w-3 h-3 text-amber-600" />
            Partially Fulfilled
          </Badge>
        );
      case "No Longer Needed":
      case "No Longer Required":
        return (
          <Badge className="bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs px-3 py-1 rounded-full flex items-center gap-1 shadow-2xs">
            <ShieldCheck className="w-3 h-3 text-slate-500" />
            No Longer Needed
          </Badge>
        );
      case "Pending":
      case "Requested":
      case "Active":
        return (
          <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-bold text-xs px-3 py-1 rounded-full flex items-center gap-1 shadow-2xs">
            <Clock className="w-3 h-3 text-[#0F75BC]" />
            Pending
          </Badge>
        );
      case "Cancelled":
        return (
          <Badge className="bg-red-50 text-red-700 border border-red-200 font-bold text-xs px-3 py-1 rounded-full flex items-center gap-1 shadow-2xs">
            <Ban className="w-3 h-3 text-red-600" />
            Cancelled
          </Badge>
        );
      default:
        return (
          <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-xs px-3 py-1 rounded-full flex items-center gap-1 shadow-2xs">
            <Check className="w-3 h-3 text-emerald-600" />
            {status || "Fulfilled"}
          </Badge>
        );
    }
  };

  const renderUnitsDisplay = (item: DonorHospitalCommunication) => {
    const rec = item.unitsReceived || 0;
    const req = item.unitsRequired || 1;
    if (item.status === "Fulfilled" || item.status === "Completed") {
      return `${rec > 0 ? rec : req} Unit${(rec > 0 ? rec : req) > 1 ? "s" : ""}`;
    }
    if (item.status === "Partially Fulfilled") {
      return `${rec}/${req} Units`;
    }
    if (item.status === "No Longer Needed" || item.status === "Pending") {
      return `0/${req} Unit${req > 1 ? "s" : ""}`;
    }
    return `${rec > 0 ? `${rec}/${req}` : `${req}`} Unit${req > 1 ? "s" : ""}`;
  };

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
            Complete record of fulfilled patient blood requirements and fulfilling hospital coordination.
          </p>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <Card className="shadow-lg shadow-slate-200/40 border border-slate-100 rounded-2xl overflow-hidden bg-white hover:-translate-y-0.5 transition-all">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Fulfilled Patients</p>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1">{totalLogs}</h3>
              <p className="text-[11px] font-semibold text-slate-400 mt-1">100% fulfilled requirements</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-lg shadow-slate-200/40 border border-slate-100 rounded-2xl overflow-hidden bg-white hover:-translate-y-0.5 transition-all">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Fulfilled Today</p>
              <h3 className="text-3xl font-extrabold text-emerald-600 mt-1">{todayCount}</h3>
              <p className="text-[11px] font-semibold text-emerald-600 mt-1">Completed today</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
              <Clock className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-lg shadow-slate-200/40 border border-slate-100 rounded-2xl overflow-hidden bg-white hover:-translate-y-0.5 transition-all">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Requesting Hospitals</p>
              <h3 className="text-3xl font-extrabold text-[#0F75BC] mt-1">{distinctHospitalsCount}</h3>
              <p className="text-[11px] font-semibold text-slate-400 mt-1">Hospital centers requesting blood</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0F75BC] shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-lg shadow-slate-200/40 border border-slate-100 rounded-2xl overflow-hidden bg-white hover:-translate-y-0.5 transition-all">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Units Fulfilled</p>
              <h3 className="text-3xl font-extrabold text-red-600 mt-1">{totalUnitsFulfilled}</h3>
              <p className="text-[11px] font-semibold text-red-500 mt-1">Total units transfused</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center text-red-600 shrink-0">
              <Droplet className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Records Container */}
      <Card className="shadow-xl shadow-slate-200/40 border border-slate-100 rounded-[2.25rem] bg-white overflow-hidden">
        <CardContent className="p-6 md:p-8 space-y-6">
          {/* Search & Filter Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-slate-100">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[260px] max-w-md">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                type="text"
                placeholder="Search patient, hospital, donor, blood group, status..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-11 rounded-xl bg-slate-50 border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-[#0F75BC]"
              />
            </div>

            {/* Filter Dropdowns */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Hospital Filter */}
              <select
                value={filterHospital}
                onChange={(e) => setFilterHospital(e.target.value)}
                className="h-11 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#0F75BC] cursor-pointer"
                title="Filter by Requesting Hospital"
              >
                <option value="All">All Hospitals</option>
                {uniqueHospitals.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>

              {/* Blood Group Filter */}
              <select
                value={filterBloodGroup}
                onChange={(e) => setFilterBloodGroup(e.target.value)}
                className="h-11 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#0F75BC] cursor-pointer"
                title="Filter by Blood Group"
              >
                <option value="All">All Blood Groups</option>
                <option value="A+">A+</option>
                <option value="A-">A-</option>
                <option value="B+">B+</option>
                <option value="B-">B-</option>
                <option value="AB+">AB+</option>
                <option value="AB-">AB-</option>
                <option value="O+">O+</option>
                <option value="O-">O-</option>
              </select>

              {/* Emergency Status Filter */}
              <select
                value={filterEmergencyStatus}
                onChange={(e) => setFilterEmergencyStatus(e.target.value)}
                className="h-11 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#0F75BC] cursor-pointer"
                title="Filter by Emergency Status"
              >
                <option value="All">All Emergency Status</option>
                <option value="Emergency">Emergency</option>
                <option value="Not Emergency">Not Emergency</option>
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
                <option value="No Longer Needed">No Longer Needed</option>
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
                <option value="All Dates">All Dates</option>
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

          {/* Day-Wise Communications List */}
          {loading ? (
            <div className="w-full border border-slate-200/80 rounded-2xl bg-white p-12 text-center text-slate-500 font-medium">
              <div className="flex flex-col items-center justify-center gap-3">
                <div className="w-8 h-8 rounded-full border-2 border-[#0F75BC] border-t-transparent animate-spin" />
                <p className="text-sm font-semibold">Loading hospital communications...</p>
              </div>
            </div>
          ) : filteredCommunications.length === 0 ? (
            <div className="w-full border border-slate-200/80 rounded-2xl bg-white p-12 text-center text-slate-400 font-medium">
              <div className="flex flex-col items-center justify-center gap-2 max-w-md mx-auto">
                <MessageSquare className="w-10 h-10 text-slate-300" />
                <p className="text-base font-bold text-slate-700">No Communications Found</p>
                <p className="text-xs text-slate-500">
                  {isFilterActive
                    ? "No communications match your filter criteria."
                    : "Hospital communications and fulfillment details will appear here."}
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
                // Group filtered records by calendar day
                const dayMap = new Map<
                  string,
                  { dateLabel: string; rawDate: Date; items: DonorHospitalCommunication[] }
                >();

                filteredCommunications.forEach((comm) => {
                  const d = new Date(comm.timestamp);
                  const isVal = !isNaN(d.getTime());
                  const isCommToday = isToday(comm.timestamp);

                  let dateKey = "Recent Activity";
                  if (isVal) {
                    if (isCommToday) {
                      dateKey = getTodayDateHeader();
                    } else {
                      const now = new Date();
                      const yest = new Date(now);
                      yest.setDate(yest.getDate() - 1);
                      if (
                        d.getFullYear() === yest.getFullYear() &&
                        d.getMonth() === yest.getMonth() &&
                        d.getDate() === yest.getDate()
                      ) {
                        dateKey = `Yesterday — ${d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}`;
                      } else {
                        dateKey = d.toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        });
                      }
                    }
                  }

                  if (!dayMap.has(dateKey)) {
                    dayMap.set(dateKey, {
                      dateLabel: dateKey,
                      rawDate: isVal ? d : new Date(0),
                      items: [],
                    });
                  }
                  dayMap.get(dateKey)!.items.push(comm);
                });

                const dayGroups = Array.from(dayMap.values());
                dayGroups.sort((a, b) => b.rawDate.getTime() - a.rawDate.getTime());

                return dayGroups.map((group) => {
                  const sortedItems = [...group.items].sort(
                    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
                  );

                  return (
                    <div
                      key={group.dateLabel}
                      className="border border-slate-200/80 rounded-2xl bg-white overflow-hidden shadow-xs space-y-0"
                    >
                      {/* Day Header */}
                      <div className="px-5 py-3.5 bg-slate-50/90 border-b border-slate-200/80 flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <Clock className="w-4 h-4 text-[#0F75BC]" />
                          <h4 className="font-extrabold text-sm sm:text-base text-slate-900 tracking-tight">
                            {group.dateLabel}
                          </h4>
                        </div>
                        <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-bold text-xs px-3 py-1 rounded-full">
                          {sortedItems.length} {sortedItems.length === 1 ? "Communication Record" : "Communication Records"}
                        </Badge>
                      </div>

                      {/* Day Cards List */}
                      <div className="divide-y divide-slate-100 p-3 sm:p-4 space-y-3">
                        {sortedItems.map((item, idx) => (
                          <div
                            key={item.id || idx}
                            className="rounded-xl border border-slate-100 bg-white p-4 sm:p-5 hover:border-blue-200 hover:shadow-sm transition-all"
                          >
                            {/* Card Top Row: Patient Header & Emergency / Status Badges */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
                              <div className="flex items-start sm:items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0F75BC] shrink-0 mt-0.5 sm:mt-0">
                                  <User className="w-5 h-5" />
                                </div>
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <h5 className="text-base font-extrabold text-slate-900">
                                      {item.patientName}
                                    </h5>
                                  </div>
                                  <p className="text-xs font-bold text-slate-600 flex items-center gap-1.5 mt-0.5">
                                    <Activity className="w-3.5 h-3.5 text-[#0F75BC]" />
                                    {item.activityType || "Blood request communication"}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 self-start sm:self-center flex-wrap">
                                {item.priority === "Emergency" || item.priority === "Critical" || item.priority === "Urgent" || item.isEmergency ? (
                                  <Badge className="bg-red-50 text-red-600 border border-red-200 font-extrabold text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-2xs">
                                    <span className="w-1.5 h-1.5 rounded-full bg-red-600 shrink-0 animate-pulse" />
                                    EMERGENCY
                                  </Badge>
                                ) : (
                                  <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-extrabold text-xs px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow-2xs">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#0F75BC] shrink-0" />
                                    NORMAL
                                  </Badge>
                                )}
                              </div>
                            </div>

                            {/* Card Information Grid: HOSPITAL, REQUIRED GROUP, GIVEN GROUP, UNITS, TIME, COMMUNICATION, STATUS, DONOR */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3.5 pt-4 text-xs">
                              {/* 1. HOSPITAL */}
                              <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">HOSPITAL</span>
                                <span className="font-bold text-slate-800 text-xs sm:text-sm mt-1 block truncate" title={item.fulfilledByHospitalName || item.supplyingHospitalName || item.hospitalName || "—"}>
                                  {item.fulfilledByHospitalName || item.supplyingHospitalName || item.hospitalName || "—"}
                                </span>
                              </div>

                              {/* 2. REQUIRED GROUP */}
                              <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">REQUIRED GROUP</span>
                                <div className="mt-1">
                                  {getBloodGroupBadge((item.requestedBloodGroup || item.bloodGroup) as BloodGroup)}
                                </div>
                              </div>

                              {/* 3. GIVEN GROUP */}
                              <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">GIVEN GROUP</span>
                                <div className="mt-1">
                                  {item.givenBloodGroup && item.givenBloodGroup !== "—" ? (
                                    <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 font-black text-xs px-2.5 py-0.5 shadow-2xs">
                                      {item.givenBloodGroup}
                                    </Badge>
                                  ) : (
                                    <span className="font-bold text-slate-400">—</span>
                                  )}
                                </div>
                              </div>

                              {/* 4. UNITS */}
                              <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">UNITS</span>
                                <span className="font-extrabold text-slate-900 text-xs sm:text-sm mt-1 block">
                                  {renderUnitsDisplay(item)}
                                </span>
                              </div>

                              {/* 5. TIME */}
                              <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">TIME</span>
                                <span className="font-bold text-slate-700 text-xs sm:text-sm mt-1 block">
                                  {item.fulfilledTimeFormatted || (item.timestamp ? new Date(item.timestamp).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toLowerCase() : "—")}
                                </span>
                              </div>

                              {/* 6. COMMUNICATION */}
                              <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">COMMUNICATION</span>
                                <span className="font-bold text-[#0F75BC] text-xs sm:text-sm mt-1 block truncate" title={item.activityType || "Blood request communication"}>
                                  {item.activityType || "Blood request communication"}
                                </span>
                              </div>

                              {/* 7. STATUS */}
                              <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">STATUS</span>
                                <div className="mt-1 flex items-center">
                                  {renderStatusBadge(item.status)}
                                </div>
                              </div>

                              {/* 8. DONOR */}
                              <div>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">DONOR / PROVIDER</span>
                                <span className="font-extrabold text-slate-900 text-xs sm:text-sm flex items-center gap-1 mt-1 truncate" title={item.fulfilledByDonorName || item.donorName || "—"}>
                                  <Heart className="w-3.5 h-3.5 text-red-500 shrink-0" />
                                  {item.fulfilledByDonorName || item.donorName || "—"}
                                </span>
                              </div>
                            </div>

                            {/* Card Bottom Row: Actions */}
                            <div className="flex items-center justify-end gap-2 pt-3 mt-3 border-t border-slate-100 text-xs">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setSelectedRecord(item)}
                                className="h-8 px-3 text-xs font-bold text-[#0F75BC] hover:bg-blue-50 rounded-lg gap-1.5 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View Full Details</span>
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail Modal Dialog */}
      <Dialog open={!!selectedRecord} onOpenChange={(open) => !open && setSelectedRecord(null)}>
        <DialogContent className="sm:max-w-lg rounded-2xl p-6 bg-white shadow-2xl border border-slate-100">
          <DialogHeader className="pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0F75BC]">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-slate-900">
                  Hospital Blood Communication Details
                </DialogTitle>
                <DialogDescription className="text-xs font-medium text-slate-500">
                  Verified hospital request and transfusion fulfillment record
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {selectedRecord && (
            <div className="space-y-4 pt-2 text-xs">
              {/* Supplying & Requesting Hospital Summary */}
              <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Supplying Hospital</span>
                    <span className="font-extrabold text-slate-900 text-sm mt-0.5 block">{selectedRecord.fulfilledByHospitalName || selectedRecord.supplyingHospitalName || selectedRecord.hospitalName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {renderStatusBadge(selectedRecord.status)}
                    {selectedRecord.priority === "Emergency" || selectedRecord.priority === "Critical" || selectedRecord.priority === "Urgent" || selectedRecord.isEmergency ? (
                      <Badge className="bg-red-50 text-red-600 border border-red-200 font-extrabold text-xs px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-600 shrink-0" />
                        EMERGENCY
                      </Badge>
                    ) : (
                      <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-extrabold text-xs px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#0F75BC] shrink-0" />
                        NORMAL
                      </Badge>
                    )}
                  </div>
                </div>
                {selectedRecord.requestingHospitalName && selectedRecord.requestingHospitalName !== (selectedRecord.fulfilledByHospitalName || selectedRecord.supplyingHospitalName || selectedRecord.hospitalName) && (
                  <div className="pt-2 border-t border-slate-200/60">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Requesting Hospital</span>
                    <span className="font-semibold text-slate-700 text-xs mt-0.5 block">{selectedRecord.requestingHospitalName}</span>
                  </div>
                )}
                {(selectedRecord.fulfilledByHospitalAddress || selectedRecord.hospitalAddress) && (
                  <p className="text-slate-500 flex items-center gap-1 font-medium">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    {selectedRecord.fulfilledByHospitalAddress || selectedRecord.hospitalAddress}
                  </p>
                )}
                <p className="text-slate-500 font-medium">
                  {selectedRecord.fulfilledByHospitalCity || selectedRecord.hospitalCity}, {selectedRecord.fulfilledByHospitalState || selectedRecord.hospitalState}
                </p>
              </div>

              {/* Grid Information */}
              <div className="grid grid-cols-2 gap-3 bg-white p-3.5 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Patient Name</span>
                  <span className="font-bold text-slate-800 text-sm mt-0.5 block">{selectedRecord.patientName}</span>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Required Blood Group</span>
                  <div className="mt-0.5">{getBloodGroupBadge((selectedRecord.requestedBloodGroup || selectedRecord.bloodGroup) as BloodGroup)}</div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Given Blood Group</span>
                  <div className="mt-0.5">
                    {selectedRecord.givenBloodGroup && selectedRecord.givenBloodGroup !== "—" ? (
                      <Badge className="bg-emerald-50 text-emerald-800 border-emerald-200 font-black text-xs px-2.5 py-0.5 shadow-2xs">
                        {selectedRecord.givenBloodGroup}
                      </Badge>
                    ) : (
                      <span className="font-bold text-slate-400">—</span>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Units Requested</span>
                  <span className="font-bold text-slate-800 mt-0.5 block">{selectedRecord.unitsRequired} Unit(s)</span>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Units Received / Provided</span>
                  <span className="font-bold text-emerald-600 mt-0.5 block">{selectedRecord.unitsReceived} Unit(s)</span>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Remaining Needed</span>
                  <span className="font-bold text-slate-800 mt-0.5 block">{selectedRecord.remainingUnits} Unit(s)</span>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Fulfilled By Donor</span>
                  <span className="font-bold text-slate-900 mt-0.5 block">{selectedRecord.fulfilledByDonorName || selectedRecord.donorName || "Registered Donor"}</span>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Status</span>
                  <span className="font-bold text-slate-900 mt-0.5 block">{selectedRecord.status}</span>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Communication Date</span>
                  <span className="font-bold text-slate-800 mt-0.5 block">
                    {selectedRecord.fulfilledDateFormatted} at {selectedRecord.fulfilledTimeFormatted}
                  </span>
                </div>
              </div>

              {/* Status Message */}
              <div className="flex items-center gap-2 text-slate-500 text-[11px] bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <ShieldCheck className="w-4 h-4 text-[#0F75BC] shrink-0" />
                <span className="text-slate-700 font-medium">{selectedRecord.activityType || "Hospital blood coordination verified by MediFind Network."}</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
