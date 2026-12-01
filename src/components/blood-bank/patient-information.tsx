import { useState, useEffect } from "react";
import {
  Users,
  Search,
  Droplets,
  AlertTriangle,
  Clock,
  Calendar,
  Building2,
  User,
  Eye,
  PlusCircle,
  Copy,
  Check,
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
import { getAllBloodRequests, type BloodRequest } from "@/lib/blood-bank.functions";
import { toast } from "sonner";

type PatientInformationProps = {
  hospitalSession: any;
  onCreateRequestClick?: () => void;
};

export function PatientInformation({
  hospitalSession,
  onCreateRequestClick,
}: PatientInformationProps) {
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterBloodGroup, setFilterBloodGroup] = useState<string>("All");
  const [filterPriority, setFilterPriority] = useState<string>("All");
  const [filterStatus, setFilterStatus] = useState<string>("All");
  const [selectedRequest, setSelectedRequest] = useState<BloodRequest | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchPatientRequests = async () => {
    setLoading(true);
    try {
      const allRequests = await getAllBloodRequests();
      if (Array.isArray(allRequests)) {
        // Filter to only requests belonging to this logged-in hospital
        const myRequests = allRequests.filter((r) => {
          if (!hospitalSession) return true;
          const matchId =
            (hospitalSession.id && r.requestingHospitalId === hospitalSession.id) ||
            (hospitalSession.id && r.hospitalId === hospitalSession.id);
          const matchName =
            hospitalSession.name &&
            r.hospitalName &&
            r.hospitalName.toLowerCase().trim() === hospitalSession.name.toLowerCase().trim();
          const matchEmail =
            hospitalSession.email &&
            r.hospitalEmail &&
            r.hospitalEmail.toLowerCase().trim() === hospitalSession.email.toLowerCase().trim();

          return matchId || matchName || matchEmail;
        });

        // Sort newest first by default
        myRequests.sort((a, b) => {
          const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return tB - tA;
        });

        setRequests(myRequests);
      }
    } catch (err) {
      console.error("Failed to load patient blood requests:", err);
      toast.error("Failed to load patient information");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatientRequests();
  }, [hospitalSession]);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success("Request ID copied to clipboard");
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Filtered requests based on search, blood group, priority, status
  const filteredRequests = requests.filter((req) => {
    const pName = (req.patientName || req.patientRef || "").toLowerCase();
    const reason = (req.reason || "").toLowerCase();
    const reqId = (req.id || "").toLowerCase();
    const q = searchQuery.toLowerCase().trim();

    const matchesSearch = !q || pName.includes(q) || reason.includes(q) || reqId.includes(q);
    const matchesBlood = filterBloodGroup === "All" || req.bloodGroup === filterBloodGroup;
    const matchesPriority =
      filterPriority === "All" ||
      (req.priority && req.priority.toLowerCase() === filterPriority.toLowerCase());
    const matchesStatus =
      filterStatus === "All" ||
      (req.status && req.status.toLowerCase() === filterStatus.toLowerCase());

    return matchesSearch && matchesBlood && matchesPriority && matchesStatus;
  });

  // Calculate statistics
  const totalPatients = requests.length;
  const criticalPatients = requests.filter(
    (r) => r.priority === "Critical" || r.priority === "Emergency" || r.priority === "Urgent"
  ).length;
  const activePatients = requests.filter(
    (r) => r.status !== "Fulfilled" && r.status !== "Cancelled" && r.status !== "Expired"
  ).length;
  const totalUnits = requests.reduce((sum, r) => sum + (Number(r.unitsRequired) || 0), 0);

  const getPriorityBadge = (priority?: string) => {
    switch (priority) {
      case "Critical":
        return (
          <Badge className="bg-red-500 text-white font-extrabold text-xs px-2.5 py-0.5 rounded-full shadow-2xs">
            Critical
          </Badge>
        );
      case "Emergency":
        return (
          <Badge className="bg-orange-500 text-white font-extrabold text-xs px-2.5 py-0.5 rounded-full shadow-2xs">
            Emergency
          </Badge>
        );
      case "Urgent":
        return (
          <Badge className="bg-amber-500 text-white font-extrabold text-xs px-2.5 py-0.5 rounded-full shadow-2xs">
            Urgent
          </Badge>
        );
      default:
        return (
          <Badge className="bg-blue-100 text-[#0F75BC] border border-blue-200 font-extrabold text-xs px-2.5 py-0.5 rounded-full">
            Normal
          </Badge>
        );
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case "Fulfilled":
        return (
          <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-xs px-2.5 py-0.5 rounded-full">
            Fulfilled
          </Badge>
        );
      case "Blood Found":
        return (
          <Badge className="bg-teal-50 text-teal-700 border border-teal-200 font-bold text-xs px-2.5 py-0.5 rounded-full">
            Blood Found
          </Badge>
        );
      case "Donor Contacted":
      case "Hospital Contacted":
        return (
          <Badge className="bg-blue-50 text-[#0F75BC] border border-blue-200 font-bold text-xs px-2.5 py-0.5 rounded-full">
            {status}
          </Badge>
        );
      case "Cancelled":
      case "Expired":
        return (
          <Badge className="bg-slate-100 text-slate-600 border border-slate-200 font-bold text-xs px-2.5 py-0.5 rounded-full">
            {status}
          </Badge>
        );
      default:
        return (
          <Badge className="bg-sky-50 text-sky-700 border border-sky-200 font-bold text-xs px-2.5 py-0.5 rounded-full">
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

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Page Header - Clean & Focused */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
            <Users className="w-8 h-8 text-[#0F75BC]" />
            Patient Information
          </h2>
          <p className="text-base text-slate-500 font-medium mt-1">
            Clinical patient records and blood requirement details associated with{" "}
            <span className="font-bold text-slate-700">{hospitalSession?.name || "your hospital"}</span>
            's blood requests.
          </p>
        </div>

        {onCreateRequestClick && (
          <div className="flex items-center gap-3 shrink-0">
            <Button
              onClick={onCreateRequestClick}
              className="h-11 px-5 rounded-xl bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-extrabold shadow-md shadow-blue-500/20 gap-2 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Create Request</span>
            </Button>
          </div>
        )}
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Total Patients */}
        <Card className="shadow-lg shadow-slate-200/40 border border-slate-100 rounded-2xl overflow-hidden bg-white hover:-translate-y-0.5 transition-all">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Total Patients
              </p>
              <h3 className="text-3xl font-extrabold text-slate-900 mt-1">{totalPatients}</h3>
              <p className="text-[11px] font-semibold text-slate-400 mt-1">
                Hospital blood requests
              </p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0F75BC] shrink-0">
              <Users className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Active / In-Progress */}
        <Card className="shadow-lg shadow-slate-200/40 border border-slate-100 rounded-2xl overflow-hidden bg-white hover:-translate-y-0.5 transition-all">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Active Patients
              </p>
              <h3 className="text-3xl font-extrabold text-[#0F75BC] mt-1">{activePatients}</h3>
              <p className="text-[11px] font-semibold text-blue-600 mt-1">Awaiting fulfillment</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-100 flex items-center justify-center text-[#0F75BC] shrink-0">
              <Clock className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        {/* Card 3: High Priority / Emergency */}
        <Card className="shadow-lg shadow-slate-200/40 border border-slate-100 rounded-2xl overflow-hidden bg-white hover:-translate-y-0.5 transition-all">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Urgent / Critical
              </p>
              <h3 className="text-3xl font-extrabold text-amber-600 mt-1">{criticalPatients}</h3>
              <p className="text-[11px] font-semibold text-amber-600 mt-1">High clinical priority</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Total Units Required */}
        <Card className="shadow-lg shadow-slate-200/40 border border-slate-100 rounded-2xl overflow-hidden bg-white hover:-translate-y-0.5 transition-all">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Total Blood Units
              </p>
              <h3 className="text-3xl font-extrabold text-red-600 mt-1">{totalUnits}</h3>
              <p className="text-[11px] font-semibold text-red-500 mt-1">Requested volume</p>
            </div>
            <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-100 flex items-center justify-center text-red-600 shrink-0">
              <Droplets className="w-6 h-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Records Container */}
      <Card className="shadow-xl shadow-slate-200/40 border border-slate-100 rounded-[2.25rem] bg-white overflow-hidden">
        <CardContent className="p-6 md:p-8 space-y-6">
          {/* Controls Bar: Search & Filters */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-slate-100">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[260px] max-w-md">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                type="text"
                placeholder="Search patient name, reason, request ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-11 rounded-xl bg-slate-50 border-slate-200 text-sm font-semibold focus:ring-2 focus:ring-[#0F75BC]"
              />
            </div>

            {/* Filter Dropdowns */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Blood Group Filter */}
              <select
                value={filterBloodGroup}
                onChange={(e) => setFilterBloodGroup(e.target.value)}
                className="h-11 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#0F75BC] cursor-pointer"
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

              {/* Priority Filter */}
              <select
                value={filterPriority}
                onChange={(e) => setFilterPriority(e.target.value)}
                className="h-11 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#0F75BC] cursor-pointer"
              >
                <option value="All">All Priorities</option>
                <option value="Critical">Critical</option>
                <option value="Emergency">Emergency</option>
                <option value="Urgent">Urgent</option>
                <option value="Normal">Normal</option>
              </select>

              {/* Status Filter */}
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="h-11 rounded-xl bg-slate-50 border border-slate-200 px-3 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#0F75BC] cursor-pointer"
              >
                <option value="All">All Statuses</option>
                <option value="Hospital Contacted">Hospital Contacted</option>
                <option value="Searching">Searching</option>
                <option value="Blood Found">Blood Found</option>
                <option value="Fulfilled">Fulfilled</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          {/* DESKTOP & TABLET: Clear, Non-Scrolling Responsive Table */}
          <div className="hidden md:block w-full border border-slate-200/80 rounded-2xl bg-white shadow-xs overflow-hidden">
            <table className="w-full text-left text-sm border-collapse table-auto">
              <thead className="bg-slate-50/90 border-b border-slate-200/80">
                <tr>
                  <th className="px-4 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700 w-[18%]">
                    Patient Details
                  </th>
                  <th className="px-4 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700 w-[12%]">
                    Blood &amp; Units
                  </th>
                  <th className="px-4 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700 w-[24%]">
                    Reason for Requirement
                  </th>
                  <th className="px-4 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700 w-[13%]">
                    Required By Date
                  </th>
                  <th className="px-4 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700 w-[9%]">
                    Priority
                  </th>
                  <th className="px-4 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700 w-[10%]">
                    Request ID
                  </th>
                  <th className="px-4 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700 w-[10%]">
                    Request Date &amp; Time
                  </th>
                  <th className="px-4 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700 w-[4%] text-center">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-slate-500 font-medium">
                      <div className="flex flex-col items-center justify-center gap-3">
                        <div className="w-8 h-8 rounded-full border-2 border-[#0F75BC] border-t-transparent animate-spin" />
                        <p className="text-sm font-semibold">Loading patient records...</p>
                      </div>
                    </td>
                  </tr>
                ) : filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-slate-400 font-medium">
                      <div className="flex flex-col items-center justify-center gap-2 max-w-md mx-auto">
                        <User className="w-10 h-10 text-slate-300" />
                        <p className="text-base font-bold text-slate-700">No Patient Records Found</p>
                        <p className="text-xs text-slate-500">
                          {searchQuery || filterBloodGroup !== "All" || filterPriority !== "All" || filterStatus !== "All"
                            ? "No patient blood requirements match your current search or filter criteria."
                            : "No blood requests have been recorded yet for this hospital. When you create a blood request with patient details, it will appear here."}
                        </p>
                        {onCreateRequestClick && (
                          <Button
                            onClick={onCreateRequestClick}
                            className="mt-3 bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold rounded-xl text-xs h-9 px-4 cursor-pointer"
                          >
                            <PlusCircle className="w-3.5 h-3.5 mr-1.5" />
                            Create First Request
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((req) => {
                    const patientDisplayName = req.patientName || req.patientRef || "Patient Record";
                    const ageText = req.patientAge ? `${req.patientAge} yrs` : "";
                    const genderText = req.patientGender || "";
                    const demographicStr = [ageText, genderText].filter(Boolean).join(" • ");

                    return (
                      <tr key={req.id} className="hover:bg-slate-50/80 transition-colors">
                        {/* Patient Name & Demographics */}
                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0F75BC] shrink-0 font-extrabold text-xs">
                              {patientDisplayName.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 text-sm leading-snug break-words">
                                {patientDisplayName}
                              </div>
                              {demographicStr ? (
                                <div className="text-xs text-slate-500 font-medium mt-0.5">
                                  {demographicStr}
                                </div>
                              ) : (
                                <div className="text-xs text-slate-400 italic mt-0.5">
                                  Age/Gender not specified
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Blood Group & Units */}
                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex items-center gap-2">
                            <Badge className="bg-red-50 text-red-600 border border-red-200 font-extrabold text-xs px-2.5 py-0.5 shrink-0">
                              {req.bloodGroup}
                            </Badge>
                            <span className="font-bold text-slate-800 text-sm whitespace-nowrap">
                              {req.unitsRequired} {req.unitsRequired === 1 ? "Unit" : "Units"}
                            </span>
                          </div>
                        </td>

                        {/* Reason for Blood Requirement - Naturally Wrapped */}
                        <td className="px-4 py-3.5 align-middle">
                          <p className="text-xs text-slate-700 font-medium leading-relaxed break-words whitespace-normal">
                            {req.reason || <span className="text-slate-400 italic">Clinical requirement</span>}
                          </p>
                        </td>

                        {/* Required By Date */}
                        <td className="px-4 py-3.5 align-middle">
                          <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="break-words">{formatDateTime(req.requiredBy)}</span>
                          </div>
                        </td>

                        {/* Priority */}
                        <td className="px-4 py-3.5 align-middle">
                          {getPriorityBadge(req.priority)}
                        </td>

                        {/* Request ID */}
                        <td className="px-4 py-3.5 align-middle">
                          <div className="inline-flex items-center gap-1 bg-slate-100 px-2 py-1 rounded-lg border border-slate-200 max-w-full">
                            <span className="font-mono text-[11px] text-slate-700 font-semibold truncate" title={req.id}>
                              {req.id}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(req.id, req.id)}
                              className="text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer transition-colors shrink-0"
                              title="Copy Request ID"
                            >
                              {copiedId === req.id ? (
                                <Check className="w-3 h-3 text-green-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </div>
                        </td>

                        {/* Request Date & Time */}
                        <td className="px-4 py-3.5 align-middle">
                          <div className="text-xs text-slate-600 font-medium break-words">
                            {formatDateTime(req.createdAt)}
                          </div>
                        </td>

                        {/* Action */}
                        <td className="px-4 py-3.5 align-middle text-center">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedRequest(req)}
                            className="h-7 px-2.5 rounded-lg text-xs font-bold border-blue-200 text-[#0F75BC] hover:bg-blue-50 shadow-2xs gap-1 cursor-pointer"
                            title="View Full Record"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* MOBILE: Clean Stacked Cards */}
          <div className="block md:hidden space-y-4">
            {loading ? (
              <div className="p-8 text-center text-slate-500 font-medium">
                <div className="w-8 h-8 rounded-full border-2 border-[#0F75BC] border-t-transparent animate-spin mx-auto mb-2" />
                <p className="text-xs font-semibold">Loading patient records...</p>
              </div>
            ) : filteredRequests.length === 0 ? (
              <div className="p-8 text-center text-slate-400 font-medium bg-slate-50 rounded-2xl border border-slate-200">
                <User className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-700">No Patient Records Found</p>
                <p className="text-xs text-slate-500 mt-1">
                  {searchQuery || filterBloodGroup !== "All" || filterPriority !== "All" || filterStatus !== "All"
                    ? "No records match your criteria."
                    : "No blood requests recorded yet."}
                </p>
              </div>
            ) : (
              filteredRequests.map((req) => {
                const patientDisplayName = req.patientName || req.patientRef || "Patient Record";
                const ageText = req.patientAge ? `${req.patientAge} yrs` : "";
                const genderText = req.patientGender || "";
                const demographicStr = [ageText, genderText].filter(Boolean).join(" • ");

                return (
                  <div
                    key={req.id}
                    className="p-5 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-4 hover:border-blue-200 transition-colors"
                  >
                    {/* Top Row: Name, Demographics & Badges */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#0F75BC] shrink-0 font-extrabold text-base">
                          {patientDisplayName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h4 className="font-extrabold text-base text-slate-900 leading-tight">
                            {patientDisplayName}
                          </h4>
                          <p className="text-xs text-slate-500 font-medium mt-0.5">
                            {demographicStr || "Age/Gender not specified"}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        {getPriorityBadge(req.priority)}
                        <Badge className="bg-red-50 text-red-600 border border-red-200 font-extrabold text-xs px-2.5 py-0.5">
                          {req.bloodGroup} • {req.unitsRequired} {req.unitsRequired === 1 ? "Unit" : "Units"}
                        </Badge>
                      </div>
                    </div>

                    {/* Reason for Requirement */}
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-700">
                      <span className="font-bold text-slate-500 block text-[10px] uppercase mb-0.5">
                        Reason for Requirement
                      </span>
                      <p className="font-medium leading-relaxed">
                        {req.reason || "Clinical requirement for inpatient care"}
                      </p>
                    </div>

                    {/* Details Grid */}
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-slate-400 font-bold uppercase text-[10px] block">
                          Required By Date
                        </span>
                        <span className="font-semibold text-slate-800">
                          {formatDateTime(req.requiredBy)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-bold uppercase text-[10px] block">
                          Request Status
                        </span>
                        <div className="mt-0.5">{getStatusBadge(req.status)}</div>
                      </div>
                      <div>
                        <span className="text-slate-400 font-bold uppercase text-[10px] block">
                          Request Date &amp; Time
                        </span>
                        <span className="font-medium text-slate-600">
                          {formatDateTime(req.createdAt)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-bold uppercase text-[10px] block">
                          Request ID
                        </span>
                        <div className="inline-flex items-center gap-1 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 mt-0.5">
                          <span className="font-mono text-[10px] text-slate-700 font-semibold truncate max-w-[80px]">
                            {req.id}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(req.id, req.id)}
                            className="text-slate-400 hover:text-slate-700 p-0.5"
                          >
                            {copiedId === req.id ? (
                              <Check className="w-2.5 h-2.5 text-green-600" />
                            ) : (
                              <Copy className="w-2.5 h-2.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Action */}
                    <div className="pt-2 border-t border-slate-100 flex justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedRequest(req)}
                        className="w-full h-9 rounded-xl text-xs font-bold border-blue-200 text-[#0F75BC] hover:bg-blue-50 gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View Complete Clinical Details</span>
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </CardContent>
      </Card>

      {/* Patient Blood Requirement Detail Dialog */}
      <Dialog open={!!selectedRequest} onOpenChange={(open) => !open && setSelectedRequest(null)}>
        <DialogContent className="max-w-2xl rounded-3xl p-6 md:p-8 bg-white max-h-[90vh] overflow-y-auto">
          {selectedRequest && (
            <div className="space-y-6">
              <DialogHeader className="pb-4 border-b border-slate-100">
                <div className="flex items-center justify-between gap-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 border border-blue-100 rounded-full text-[#0F75BC] text-xs font-bold">
                    <User className="w-3.5 h-3.5" />
                    <span>Patient Record</span>
                  </div>
                  {getStatusBadge(selectedRequest.status)}
                </div>
                <DialogTitle className="text-2xl font-extrabold text-slate-900 mt-2">
                  {selectedRequest.patientName || selectedRequest.patientRef || "Patient Blood Requirement"}
                </DialogTitle>
                <DialogDescription className="text-slate-500 font-medium text-xs">
                  Request ID: <span className="font-mono font-bold text-slate-700">{selectedRequest.id}</span> • Created on {formatDateTime(selectedRequest.createdAt)}
                </DialogDescription>
              </DialogHeader>

              {/* Patient Profile Card */}
              <div className="p-5 rounded-2xl bg-blue-50/50 border border-blue-100 space-y-4">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0F75BC] flex items-center gap-2">
                  <User className="w-4 h-4" />
                  Patient Demographics
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white p-3 rounded-xl border border-blue-100/80 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Patient Name</span>
                    <p className="font-extrabold text-sm text-slate-900 mt-0.5">
                      {selectedRequest.patientName || selectedRequest.patientRef || "N/A"}
                    </p>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-blue-100/80 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Age</span>
                    <p className="font-extrabold text-sm text-slate-900 mt-0.5">
                      {selectedRequest.patientAge ? `${selectedRequest.patientAge} Years` : "Not specified"}
                    </p>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-blue-100/80 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Gender</span>
                    <p className="font-extrabold text-sm text-slate-900 mt-0.5">
                      {selectedRequest.patientGender || "Not specified"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Blood Requirement Details */}
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-4">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-red-500" />
                  Blood &amp; Clinical Requirement
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Blood Group</span>
                    <p className="font-black text-base text-red-600 mt-0.5">{selectedRequest.bloodGroup}</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Units Required</span>
                    <p className="font-black text-base text-slate-900 mt-0.5">{selectedRequest.unitsRequired} Units</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Priority</span>
                    <div className="mt-1">{getPriorityBadge(selectedRequest.priority)}</div>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-400 uppercase">Required By</span>
                    <p className="font-bold text-xs text-slate-800 mt-1">{formatDateTime(selectedRequest.requiredBy)}</p>
                  </div>
                </div>

                {/* Clinical Reason */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-1">
                  <span className="text-[11px] font-bold text-slate-400 uppercase">Reason for Blood Requirement</span>
                  <p className="text-sm font-semibold text-slate-800 leading-relaxed">
                    {selectedRequest.reason || "Standard clinical requirement for hospital inpatient care."}
                  </p>
                </div>
              </div>

              {/* Hospital & Location Details */}
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#0F75BC]" />
                  Requesting Facility Details
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400 font-bold uppercase">Hospital Name:</span>{" "}
                    <span className="font-bold text-slate-800">{selectedRequest.hospitalName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold uppercase">Location:</span>{" "}
                    <span className="font-bold text-slate-800">
                      {[selectedRequest.city, selectedRequest.state].filter(Boolean).join(", ")}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold uppercase">Contact Person:</span>{" "}
                    <span className="font-bold text-slate-800">{selectedRequest.contactPerson || "Hospital Coordinator"}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-bold uppercase">Contact Phone:</span>{" "}
                    <span className="font-bold text-slate-800">{selectedRequest.contactNumber || "N/A"}</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  onClick={() => setSelectedRequest(null)}
                  className="bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold rounded-xl px-6 h-11 cursor-pointer"
                >
                  Close Record
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
