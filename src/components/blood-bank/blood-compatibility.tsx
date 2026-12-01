import { useState, useEffect } from "react";
import {
  Droplets,
  Users,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  PhoneCall,
  Mail,
  Eye,
  Building2,
  Calendar,
  RefreshCw,
  UserCheck,
  ShieldCheck,
  Check,
  X,
  ExternalLink,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  getBloodDashboard,
  getAllBloodRequests,
  getAdminDonors,
  updateDonorContactStatus,
  fetchHospitalInventory,
  fetchAllBloodInventory,
  type BloodGroup,
  type BloodDonor,
  type BloodRequest,
  type BloodDonorInventoryEntry,
} from "@/lib/blood-bank.functions";
import { toast } from "sonner";

const BLOOD_GROUPS: BloodGroup[] = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const BLOOD_COMPATIBILITY: Record<
  BloodGroup,
  { donateTo: BloodGroup[]; receiveFrom: BloodGroup[] }
> = {
  "A+": {
    donateTo: ["A+", "AB+"],
    receiveFrom: ["A+", "A-", "O+", "O-"],
  },
  "A-": {
    donateTo: ["A+", "A-", "AB+", "AB-"],
    receiveFrom: ["A-", "O-"],
  },
  "B+": {
    donateTo: ["B+", "AB+"],
    receiveFrom: ["B+", "B-", "O+", "O-"],
  },
  "B-": {
    donateTo: ["B+", "B-", "AB+", "AB-"],
    receiveFrom: ["B-", "O-"],
  },
  "AB+": {
    donateTo: ["AB+"],
    receiveFrom: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
  },
  "AB-": {
    donateTo: ["AB+", "AB-"],
    receiveFrom: ["A-", "B-", "AB-", "O-"],
  },
  "O+": {
    donateTo: ["A+", "B+", "AB+", "O+"],
    receiveFrom: ["O+", "O-"],
  },
  "O-": {
    donateTo: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
    receiveFrom: ["O-"],
  },
};

const RED_BLOOD_CELL_COMPATIBILITY: Record<BloodGroup, BloodGroup[]> = {
  "A+": ["A+", "A-", "O+", "O-"],
  "A-": ["A-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"],
  "B-": ["B-", "O-"],
  "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
  "AB-": ["A-", "B-", "AB-", "O-"],
  "O+": ["O+", "O-"],
  "O-": ["O-"],
};

type BloodCompatibilityProps = {
  hospitalSession?: any;
  stockInput?: Record<string, number>;
  inventoryRecords?: any[];
  onStockUpdate?: () => void;
};

export function BloodCompatibility({
  hospitalSession,
  stockInput,
  inventoryRecords,
  onStockUpdate,
}: BloodCompatibilityProps) {
  const [inventory, setInventory] = useState<BloodDonorInventoryEntry[]>([]);
  const [allInventory, setAllInventory] = useState<any[]>([]);
  const [requests, setRequests] = useState<BloodRequest[]>([]);
  const [donors, setDonors] = useState<BloodDonor[]>([]);
  const [hospStock, setHospStock] = useState<Record<string, number>>(stockInput || {});
  const [loading, setLoading] = useState(true);
  const [searchGroup, setSearchGroup] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDonor, setSelectedDonor] = useState<BloodDonor | null>(null);

  useEffect(() => {
    if (stockInput) {
      setHospStock(stockInput);
    }
  }, [stockInput]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [dashData, allRequests, allDonors, allInv, hospInv] = await Promise.all([
        getBloodDashboard().catch(() => null),
        getAllBloodRequests().catch(() => []),
        getAdminDonors().catch(() => []),
        fetchAllBloodInventory().catch(() => []),
        fetchHospitalInventory({ data: { hospitalId: hospitalSession?.id } }).catch(() => []),
      ]);

      if (dashData && dashData.inventory) {
        setInventory(dashData.inventory);
      } else {
        const defaultInv: BloodDonorInventoryEntry[] = BLOOD_GROUPS.map((bg) => ({
          bloodGroup: bg,
          registeredDonors: (allDonors || []).filter((d: any) => d.bloodGroup === bg && !d.deleted && d.status !== "deleted").length,
          availableDonors: (allDonors || []).filter((d: any) => d.bloodGroup === bg && !d.deleted && d.status !== "deleted" && (d.status === "active" || d.status === undefined) && d.available && (Number(d.availableUnits !== undefined ? d.availableUnits : (d.available ? 1 : 0))) > 0).length,
          activeRequests: (allRequests || []).filter((r: any) => r.bloodGroup === bg && !["Fulfilled", "Cancelled", "Expired"].includes(r.status) && Math.max(0, (r.unitsRequired || 0) - (r.unitsReceived || 0)) > 0).length,
          lastUpdated: new Date().toISOString(),
        }));
        setInventory(defaultInv);
      }

      setAllInventory(Array.isArray(allInv) ? allInv : []);

      if (Array.isArray(hospInv) && hospInv.length > 0) {
        const stockMap: Record<string, number> = {
          "A+": 0, "A-": 0, "B+": 0, "B-": 0, "AB+": 0, "AB-": 0, "O+": 0, "O-": 0,
        };
        hospInv.forEach((item: any) => {
          const qty = item.available !== undefined ? item.available : (item.availableUnits || 0);
          stockMap[item.bloodGroup] = Math.max(0, qty);
        });
        setHospStock((prev) => ({ ...stockMap, ...(stockInput || {}), ...prev }));
      }

      setRequests(Array.isArray(allRequests) ? allRequests : []);
      
      const hospDonors = (Array.isArray(allDonors) ? allDonors : []).filter((d: any) => {
        if (!hospitalSession?.id) return false;
        return d.hospitalId === hospitalSession.id ||
               d.registeredHospitalId === hospitalSession.id ||
               d.associatedHospitalId === hospitalSession.id ||
               d.preferredHospitalId === hospitalSession.id;
      });
      setDonors(hospDonors);

    } catch (e) {
      console.error("[BloodCompatibility] Error loading data:", e);
      toast.error("Failed to load blood compatibility data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [hospitalSession]);

  const handleUpdateDonorStatus = async (
    donorId: string,
    status: "Not Contacted" | "Contacted" | "Accepted" | "Declined"
  ) => {
    try {
      const res = await updateDonorContactStatus({ data: { donorId, contactStatus: status } });
      if (res.success) {
        toast.success(`Donor contact status updated to ${status}`);
        setDonors((prev) =>
          prev.map((d) => (d.id === donorId ? { ...d, contactStatus: status } : d))
        );
      }
    } catch (e) {
      console.error(e);
      toast.error("Failed to update donor status");
    }
  };

  // Hospital active requests
  const hospitalRequests = requests.filter((r) => {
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

  const activeHospitalRequests = hospitalRequests.filter(
    (r) => !["Fulfilled", "Cancelled", "Expired"].includes(r.status)
  );

  // Donor Matching calculation for a blood request
  const getDonorMatchStatusForRequest = (req: BloodRequest) => {
    const compatibleGroups = RED_BLOOD_CELL_COMPATIBILITY[req.bloodGroup] || [req.bloodGroup];
    const compatibleDonors = donors.filter((d) => compatibleGroups.includes(d.bloodGroup as BloodGroup));

    // Check if hospital has contacted any compatible donor
    const contactedDonor = compatibleDonors.find(
      (d) => d.contactStatus === "Contacted" || d.contactStatus === "Accepted"
    );

    if (contactedDonor) {
      return {
        status: "Matched Donor",
        badgeColor: "bg-emerald-50 text-emerald-700 border-emerald-200",
        icon: UserCheck,
        count: compatibleDonors.length,
        matchedDonor: contactedDonor,
      };
    }

    const availableDonorsCount = compatibleDonors.filter((d) => {
      const units = d.availableUnits !== undefined ? d.availableUnits : (d.available ? 1 : 0);
      return d.available && units > 0;
    }).length;
    if (availableDonorsCount > 0) {
      return {
        status: "Matching Donor Available",
        badgeColor: "bg-blue-50 text-[#0F75BC] border-blue-200",
        icon: CheckCircle2,
        count: availableDonorsCount,
      };
    }

    return {
      status: "No Matching Donor",
      badgeColor: "bg-slate-100 text-slate-500 border-slate-200",
      icon: X,
      count: 0,
    };
  };

  // Donor matching calculation per blood group
  const getDonorMatchStatusForBloodGroup = (bg: BloodGroup) => {
    const compatibleDonors = donors.filter((d) => d.bloodGroup === bg);
    const contactedDonor = compatibleDonors.find(
      (d) => d.contactStatus === "Contacted" || d.contactStatus === "Accepted"
    );

    if (contactedDonor) {
      return {
        label: "Matched Donor",
        color: "bg-emerald-500/10 text-emerald-700 border-emerald-300",
      };
    }

    const availableCount = compatibleDonors.filter((d) => {
      const units = d.availableUnits !== undefined ? d.availableUnits : (d.available ? 1 : 0);
      return d.available && units > 0;
    }).length;
    if (availableCount > 0) {
      return {
        label: "Matching Donor Available",
        color: "bg-blue-50 text-[#0F75BC] border-blue-200",
      };
    }

    return {
      label: "No Matching Donor",
      color: "bg-slate-100 text-slate-500 border-slate-200",
    };
  };

  const filteredBloodGroups =
    searchGroup === "All" ? BLOOD_GROUPS : BLOOD_GROUPS.filter((bg) => bg === searchGroup);


  if (loading) {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <RefreshCw className="w-10 h-10 animate-spin text-[#0F75BC]" />
        <span className="ml-3 text-lg font-medium text-slate-500">Loading Compatibility Data...</span>
      </div>
    );
  }


  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
            <Droplets className="w-8 h-8 text-[#0F75BC]" />
            Blood Inventory &amp; Compatibility
          </h2>
          <p className="text-base text-slate-500 font-medium mt-1">
            Real-time donor availability breakdown, blood group transfer matrix, and live hospital donor-matching status.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={searchGroup}
            onChange={(e) => setSearchGroup(e.target.value)}
            className="h-11 rounded-xl bg-white border border-slate-200 px-3.5 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-[#0F75BC] cursor-pointer shadow-xs"
          >
            <option value="All">All Blood Groups</option>
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                Blood Group {bg}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            onClick={loadData}
            disabled={loading}
            className="h-11 px-4 rounded-xl border-slate-200 font-bold text-slate-700 hover:bg-slate-50 shadow-xs gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-[#0F75BC]" : ""}`} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* SECTION 1: 8 BLOOD GROUP COMPATIBILITY & AVAILABILITY CARDS */}
      <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-4">
        {filteredBloodGroups.map((bg) => {
          const registeredDonors = donors.filter(
            (d) => d.bloodGroup === bg && !d.deleted && d.status !== "deleted"
          ).length;

          const availableDonors = donors.filter((d) => {
            if (d.bloodGroup !== bg) return false;
            if (d.deleted || d.status === "deleted") return false;
            const isActive = d.status === "active" || d.status === undefined;
            const isAvail = d.available === true || (d as any).availabilityStatus === "Available" || (d as any).availabilityStatus === "active";
            const units = d.availableUnits !== undefined ? d.availableUnits : (d.available ? 1 : 0);
            return isActive && isAvail && units > 0;
          }).length;

          const compatibility = BLOOD_COMPATIBILITY[bg];
          const matchStatus = getDonorMatchStatusForBloodGroup(bg);
          const stockUnits = stockInput && stockInput[bg] !== undefined ? stockInput[bg] : (hospStock[bg] !== undefined ? hospStock[bg] : 0);

          let badgeLabel = "No Donors";
          let badgeColor = "bg-slate-100 text-slate-500 border-slate-200";

          if (stockUnits > 5) {
            badgeLabel = "In Stock";
            badgeColor = "bg-emerald-50 text-emerald-600 border-emerald-200";
          } else if (stockUnits >= 1) {
            badgeLabel = "Low Stock";
            badgeColor = "bg-amber-50 text-amber-600 border-amber-200";
          } else if (availableDonors > 0) {
            badgeLabel = "Donors Available";
            badgeColor = "bg-emerald-50 text-emerald-600 border-emerald-200";
          } else if (registeredDonors > 0) {
            badgeLabel = "Unavailable";
            badgeColor = "bg-amber-50 text-amber-600 border-amber-200";
          } else {
            badgeLabel = "No Donors";
            badgeColor = "bg-slate-100 text-slate-500 border-slate-200";
          }

          return (
            <Card
              key={bg}
              className="bg-white border border-slate-200/80 rounded-2xl shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col justify-between"
            >
              <CardContent className="p-6 flex flex-col justify-between h-full space-y-5">
                {/* Card Header: Blood Group & Status */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🩸</span>
                    <span className="text-2xl font-black tracking-tight text-slate-900">{bg}</span>
                  </div>
                  <Badge
                    className={`text-[11px] px-2.5 py-0.5 font-bold rounded-full border ${badgeColor}`}
                  >
                    {badgeLabel}
                  </Badge>
                </div>

                {/* Available Units & Donors Count */}
                <div className="space-y-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold tracking-tight text-slate-900">
                      {stockUnits}
                    </span>
                    <span className="text-xs text-slate-500 font-semibold">available units</span>
                  </div>
                  <div className="flex items-baseline gap-1.5 text-xs text-slate-500 font-medium">
                    <span className="font-bold text-slate-700">{availableDonors}</span>
                    <span>available donors ({registeredDonors} registered)</span>
                  </div>
                </div>

                {/* Matching Donor Indicator */}
                <div className="pt-1">
                  <div
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${matchStatus.color}`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current" />
                    <span>{matchStatus.label}</span>
                  </div>
                </div>

                <div className="h-px bg-slate-100" />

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
                          className="text-xs font-bold px-2 py-0.5 bg-blue-50 text-[#0F75BC] border border-blue-100 rounded-lg"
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
                          className="text-xs font-bold px-2 py-0.5 border border-slate-200 text-slate-700 bg-white rounded-lg"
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

      {/* SECTION 2: LIVE HOSPITAL REQUEST DONOR-MATCHING MATRIX */}
      <Card className="shadow-xl shadow-slate-200/40 border border-slate-100 rounded-[2.25rem] bg-white overflow-hidden">
        <CardContent className="p-6 md:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
                <UserCheck className="w-6 h-6 text-[#0F75BC]" />
                Live Donor Matching for Hospital Blood Requests
              </h3>
              <p className="text-sm text-slate-500 font-medium mt-1">
                Real-time compatibility matching between your hospital's active blood requests and available network donors.
              </p>
            </div>
          </div>

          {activeHospitalRequests.length === 0 ? (
            <div className="p-8 text-center bg-slate-50/70 rounded-2xl border border-slate-200/80">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <p className="text-base font-bold text-slate-800">No Active Blood Requests</p>
              <p className="text-xs text-slate-500 mt-1">
                All blood requests from your hospital are currently fulfilled or inactive. Create a new blood request to view live donor compatibility matching.
              </p>
            </div>
          ) : (
            <div className="w-full border border-slate-200/80 rounded-2xl bg-white shadow-2xs overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse min-w-[850px]">
                <thead className="bg-slate-50/90 border-b border-slate-200/80">
                  <tr>
                    <th className="px-4 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700">
                      Request ID &amp; Patient
                    </th>
                    <th className="px-4 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700">
                      Blood Group Required
                    </th>
                    <th className="px-4 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700">
                      Compatible Blood Types
                    </th>
                    <th className="px-4 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700">
                      Donor Matching Status
                    </th>
                    <th className="px-4 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700">
                      Units / Priority
                    </th>
                    <th className="px-4 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700 text-center">
                      Available Compatible Donors
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {activeHospitalRequests.map((req) => {
                    const matchInfo = getDonorMatchStatusForRequest(req);
                    const compatibleGroups = RED_BLOOD_CELL_COMPATIBILITY[req.bloodGroup] || [req.bloodGroup];
                    const matchedDonorsList = donors.filter(
                      (d) =>
                        compatibleGroups.includes(d.bloodGroup as BloodGroup) &&
                        !d.deleted &&
                        d.status !== "deleted" &&
                        (d.status === "active" || d.status === undefined) &&
                        d.available === true &&
                        (Number(d.availableUnits !== undefined ? d.availableUnits : (d.available ? 1 : 0))) > 0
                    );

                    return (
                      <tr key={req.id} className="hover:bg-slate-50/70 transition-colors">
                        {/* Request ID & Patient */}
                        <td className="px-4 py-3.5 align-middle">
                          <div>
                            <span className="font-mono text-xs font-bold text-slate-800">{req.id}</span>
                            <p className="text-xs text-slate-500 font-medium mt-0.5">
                              {req.patientName || req.patientRef || "Hospital Inpatient"}
                            </p>
                          </div>
                        </td>

                        {/* Blood Group */}
                        <td className="px-4 py-3.5 align-middle">
                          <Badge className="bg-red-50 text-red-600 border border-red-200 font-extrabold text-xs px-2.5 py-0.5">
                            {req.bloodGroup}
                          </Badge>
                        </td>

                        {/* Compatible Blood Types */}
                        <td className="px-4 py-3.5 align-middle">
                          <div className="flex flex-wrap gap-1">
                            {compatibleGroups.map((cg) => (
                              <Badge
                                key={cg}
                                variant="outline"
                                className="text-[11px] font-bold px-2 py-0.5 bg-slate-50 border-slate-200 text-slate-700"
                              >
                                {cg}
                              </Badge>
                            ))}
                          </div>
                        </td>

                        {/* Donor Matching Status */}
                        <td className="px-4 py-3.5 align-middle">
                          <Badge
                            className={`text-xs font-extrabold px-3 py-1 rounded-full border flex items-center gap-1.5 w-fit ${matchInfo.badgeColor}`}
                          >
                            <matchInfo.icon className="w-3.5 h-3.5" />
                            <span>{matchInfo.status}</span>
                          </Badge>
                        </td>

                        {/* Units / Priority */}
                        <td className="px-4 py-3.5 align-middle">
                          <div className="text-xs font-semibold text-slate-800">
                            {req.unitsRequired} Units •{" "}
                            <span
                              className={
                                req.priority === "Critical" || req.priority === "Emergency"
                                  ? "text-red-600 font-bold"
                                  : "text-slate-600"
                              }
                            >
                              {req.priority}
                            </span>
                          </div>
                        </td>

                        {/* Action / Compatible Donors */}
                        <td className="px-4 py-3.5 align-middle text-center">
                          <div className="flex items-center justify-center gap-2">
                            <span className="font-extrabold text-sm text-slate-900">
                              {matchedDonorsList.length} Donors
                            </span>
                            {matchedDonorsList.length > 0 && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedDonor(matchedDonorsList[0])}
                                className="h-7 px-2.5 rounded-lg text-xs font-bold border-blue-200 text-[#0F75BC] hover:bg-blue-50 shadow-2xs gap-1 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View Donor</span>
                              </Button>
                            )}
                          </div>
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

      {/* SECTION 3: DETAILED INVENTORY BREAKDOWN TABLE */}
      <Card className="shadow-xl shadow-slate-200/40 border border-slate-100 rounded-[2.25rem] bg-white overflow-hidden">
        <CardContent className="p-6 md:p-8 space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Hospital Blood Inventory Breakdown
            </h3>
            <p className="text-sm text-slate-500 font-medium mt-1">
              Registered and available verified donors categorized by ABO/Rh blood groups for your hospital.
            </p>
          </div>

          <div className="w-full border border-slate-200/80 rounded-2xl bg-white shadow-2xs overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse min-w-[700px]">
              <thead className="bg-slate-50/90 border-b border-slate-200/80">
                <tr>
                  <th className="px-5 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700">
                    Blood Group
                  </th>
                  <th className="px-5 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700">
                    Hospital Stock Units
                  </th>
                  <th className="px-5 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700">
                    Registered Donors
                  </th>
                  <th className="px-5 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700">
                    Available Donors
                  </th>
                  <th className="px-5 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700">
                    Active Requests
                  </th>
                  <th className="px-5 py-3.5 font-bold text-xs uppercase tracking-wider text-slate-700 text-right">
                    Availability Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {BLOOD_GROUPS.map((bg) => {
                  // 1. Hospital Stock Units: sum of available units from blood-inventory.json
                  const hospitalStockUnits = stockInput && stockInput[bg] !== undefined ? stockInput[bg] : (hospStock[bg] !== undefined ? hospStock[bg] : 0);

                  // 2. Registered Donors: actual registered donors in blood-donors.json with this blood group
                  const registeredDonors = donors.filter(
                    (d: any) => d.bloodGroup === bg && !d.deleted && d.status !== "deleted"
                  ).length;

                  // 3. Available Donors: registered donors who are active, available, and have availableUnits > 0
                  const availableDonors = donors.filter((d: any) => {
                    if (d.bloodGroup !== bg) return false;
                    if (d.deleted || d.status === "deleted") return false;
                    const isActive = d.status === "active" || d.status === undefined;
                    const isAvail = d.available === true || (d as any).availabilityStatus === "Available" || (d as any).availabilityStatus === "active";
                    const units = d.availableUnits !== undefined ? d.availableUnits : (d.available ? 1 : 0);
                    return isActive && isAvail && units > 0;
                  }).length;

                  // 4. Active Requests: actual active requests where remainingUnits > 0
                  const activeRequests = activeHospitalRequests.filter((r: any) => {
                    if (r.bloodGroup !== bg) return false;
                    if (["Fulfilled", "Cancelled", "Expired"].includes(r.status)) return false;
                    const reqU = Number(r.unitsRequired) || 0;
                    const recU = Number(r.unitsReceived) || 0;
                    const remainingUnits = Math.max(0, reqU - recU);
                    return remainingUnits > 0;
                  }).length;

                  // 5. Availability Status Badge: Real dynamic logic
                  let statusLabel = "No Blood Available";
                  let statusBadgeClass = "bg-slate-100 text-slate-600 border-slate-200";

                  if (availableDonors > 0 && hospitalStockUnits > 0) {
                    statusLabel = "Donors Available";
                    statusBadgeClass = "bg-emerald-50 text-emerald-700 border-emerald-200";
                  } else if (availableDonors > 0 && hospitalStockUnits === 0) {
                    statusLabel = "Donors Available";
                    statusBadgeClass = "bg-emerald-50 text-emerald-700 border-emerald-200";
                  } else if (hospitalStockUnits > 0 && availableDonors === 0) {
                    statusLabel = "Blood Stock Available";
                    statusBadgeClass = "bg-teal-50 text-teal-700 border-teal-200";
                  } else if (registeredDonors > 0 && availableDonors === 0) {
                    statusLabel = "Donors Registered / Currently Unavailable";
                    statusBadgeClass = "bg-amber-50 text-amber-700 border-amber-200";
                  } else {
                    statusLabel = "No Blood Available";
                    statusBadgeClass = "bg-slate-100 text-slate-600 border-slate-200";
                  }

                  return (
                    <tr key={bg} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5 font-extrabold text-[#0F75BC] text-base align-middle">
                        {bg}
                      </td>
                      <td className="px-5 py-3.5 font-bold text-slate-900 text-sm align-middle">
                        {hospitalStockUnits} {hospitalStockUnits === 1 ? "Unit" : "Units"}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-800 text-sm align-middle">
                        {registeredDonors} {registeredDonors === 1 ? "Donor" : "Donors"}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-800 text-sm align-middle">
                        {availableDonors} Ready
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-800 text-sm align-middle">
                        {activeRequests} {activeRequests === 1 ? "Request" : "Requests"}
                      </td>
                      <td className="px-5 py-3.5 text-right align-middle">
                        <Badge
                          className={`text-xs font-bold px-3 py-1 rounded-full border ${statusBadgeClass}`}
                        >
                          {statusLabel}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Authorized Donor Details Modal */}
      <Dialog open={!!selectedDonor} onOpenChange={(open) => !open && setSelectedDonor(null)}>
        <DialogContent className="max-w-lg rounded-3xl p-6 md:p-8 bg-white">
          {selectedDonor && (
            <div className="space-y-6">
              <DialogHeader className="pb-4 border-b border-slate-100">
                <div className="flex items-center justify-between gap-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 border border-blue-100 rounded-full text-[#0F75BC] text-xs font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Authorized Hospital Contact</span>
                  </div>
                  <Badge className="bg-red-50 text-red-600 border border-red-200 font-extrabold text-xs px-2.5 py-0.5">
                    {selectedDonor.bloodGroup}
                  </Badge>
                </div>
                <DialogTitle className="text-2xl font-extrabold text-slate-900 mt-2">
                  {selectedDonor.name}
                </DialogTitle>
                <DialogDescription className="text-slate-500 font-medium text-xs">
                  Donor ID: <span className="font-mono font-bold text-slate-700">{selectedDonor.id}</span>
                </DialogDescription>
              </DialogHeader>

              {/* Donor Contact & Profile Info */}
              <div className="space-y-4 text-xs">
                <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-100 space-y-3">
                  <h4 className="font-extrabold text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-2">
                    <PhoneCall className="w-3.5 h-3.5 text-[#0F75BC]" />
                    Direct Contact Information
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="text-slate-400 font-bold uppercase block text-[10px]">Phone</span>
                      <span className="font-bold text-slate-800 text-sm font-mono">
                        {selectedDonor.phone || "Not provided"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold uppercase block text-[10px]">Email</span>
                      <span className="font-bold text-slate-800 text-xs truncate block" title={selectedDonor.email}>
                        {selectedDonor.email || "Not provided"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-400 font-bold uppercase block text-[10px]">Location</span>
                    <span className="font-bold text-slate-800">
                      {[selectedDonor.city, selectedDonor.state].filter(Boolean).join(", ") || "Hyderabad"}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-400 font-bold uppercase block text-[10px]">Preferred Hospital</span>
                    <span className="font-bold text-slate-800 truncate block">
                      {selectedDonor.preferredHospitalName || "Any Hospital"}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-400 font-bold uppercase block text-[10px]">Availability</span>
                    <span className="font-bold text-emerald-600">
                      {selectedDonor.available ? "Available for Donation" : "Currently Unavailable"}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-slate-400 font-bold uppercase block text-[10px]">Contact Status</span>
                    <span className="font-bold text-blue-600">
                      {selectedDonor.contactStatus || "Not Contacted"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-2 justify-end pt-2 border-t border-slate-100">
                {selectedDonor.phone && (
                  <Button
                    size="sm"
                    className="bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold rounded-xl gap-1.5 h-10 px-4 cursor-pointer"
                    onClick={() => {
                      window.open(`tel:${selectedDonor.phone}`);
                      handleUpdateDonorStatus(selectedDonor.id, "Contacted");
                    }}
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    <span>Call Donor</span>
                  </Button>
                )}
                {selectedDonor.email && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-blue-200 text-[#0F75BC] hover:bg-blue-50 font-bold rounded-xl gap-1.5 h-10 px-4 cursor-pointer"
                    onClick={() => {
                      window.open(`mailto:${selectedDonor.email}`);
                      handleUpdateDonorStatus(selectedDonor.id, "Contacted");
                    }}
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Send Email</span>
                  </Button>
                )}
                {selectedDonor.contactStatus !== "Contacted" && (
                  <Button
                    size="sm"
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl gap-1.5 h-10 px-4 cursor-pointer"
                    onClick={() => {
                      handleUpdateDonorStatus(selectedDonor.id, "Contacted");
                    }}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Mark as Contacted</span>
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedDonor(null)}
                  className="rounded-xl h-10 px-4 border-slate-200"
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
