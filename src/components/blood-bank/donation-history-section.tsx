import { useState, useEffect } from "react";
import {
  Droplets,
  Search,
  RefreshCw,
  Building2,
  User,
  Package,
  Calendar,
  Clock,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  FileText,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  getHospitalDonationHistory,
  type HospitalDonationRecord,
  type BloodGroup,
} from "@/lib/blood-bank.functions";
import { toast } from "sonner";

const PAGE_SIZE = 10;

interface DonationHistorySectionProps {
  hospitalId?: string;
  hospitalSession?: any;
  donorSession?: any;
  donorDetails?: any;
}

export function DonationHistorySection({
  hospitalId,
  hospitalSession,
  donorSession,
  donorDetails,
}: DonationHistorySectionProps) {
  const [records, setRecords] = useState<HospitalDonationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [bloodGroupFilter, setBloodGroupFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [currentPage, setCurrentPage] = useState(1);

  // Determine the effective hospital ID
  const effectiveHospitalId =
    hospitalId ||
    hospitalSession?.id ||
    donorSession?.associatedHospitalId ||
    donorSession?.hospitalId ||
    donorSession?.preferredHospitalId ||
    donorDetails?.preferredHospitalId ||
    donorDetails?.hospitalId ||
    "";

  const fetchHistory = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const res = await getHospitalDonationHistory({
        data: {
          hospitalId: effectiveHospitalId || undefined,
        },
      });

      if (res.success && Array.isArray(res.records)) {
        setRecords(res.records);
        if (isManual) {
          toast.success("Donation history refreshed successfully.");
        }
      } else {
        setError(res.error || "Failed to load donation history records.");
      }
    } catch (err) {
      console.error("[DonationHistorySection] Fetch error:", err);
      setError("An unexpected error occurred while loading donation history.");
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [effectiveHospitalId]);

  // Filter records
  const bloodGroups = ["All", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
  const searchLower = searchQuery.trim().toLowerCase();

  const filteredRecords = records.filter((rec) => {
    const matchSearch =
      !searchLower ||
      (rec.donorName || "").toLowerCase().includes(searchLower) ||
      (rec.donorId || "").toLowerCase().includes(searchLower) ||
      (rec.recipientPatient || "").toLowerCase().includes(searchLower) ||
      (rec.bloodGroupGiven || "").toLowerCase().includes(searchLower) ||
      (rec.supplyingHospital || "").toLowerCase().includes(searchLower) ||
      (rec.transactionStatus || "").toLowerCase().includes(searchLower);

    const matchBG = bloodGroupFilter === "All" || rec.bloodGroupGiven === bloodGroupFilter;

    const matchStatus =
      statusFilter === "All" ||
      (statusFilter === "In Hospital Stock" && rec.isInventoryOnly) ||
      (statusFilter === "Completed" && !rec.isInventoryOnly);

    return matchSearch && matchBG && matchStatus;
  });

  // Pagination calculations
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRecords = filteredRecords.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const formatDateTime = (isoString?: string) => {
    if (!isoString) return { dateStr: "—", timeStr: "" };
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return { dateStr: isoString, timeStr: "" };

    const dateStr = d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    const timeStr = d.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
    return { dateStr, timeStr };
  };

  const renderStatusBadge = (rec: HospitalDonationRecord) => {
    if (rec.isInventoryOnly || rec.transactionStatus === "In Hospital Stock") {
      return (
        <Badge className="bg-sky-50 text-sky-800 border border-sky-200/90 font-bold px-3 py-1 rounded-full text-xs shadow-2xs flex items-center gap-1.5 whitespace-nowrap">
          <Package className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          <span>In Hospital Stock</span>
        </Badge>
      );
    }
    if (rec.transactionStatus === "Completed" || rec.transactionStatus === "Fulfilled") {
      return (
        <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200/90 font-bold px-3 py-1 rounded-full text-xs shadow-2xs flex items-center gap-1.5 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{rec.transactionStatus}</span>
        </Badge>
      );
    }
    return (
      <Badge className="bg-slate-100 text-slate-700 border border-slate-200 font-bold px-3 py-1 rounded-full text-xs whitespace-nowrap">
        {rec.transactionStatus}
      </Badge>
    );
  };

  return (
    <Card className="shadow-lg shadow-slate-200/50 border border-slate-100 rounded-[2rem] overflow-hidden bg-white">
      {/* ─── Header ─── */}
      <div className="bg-gradient-to-r from-slate-50 to-blue-50/30 border-b border-slate-100 p-6 md:p-8 flex flex-col lg:flex-row lg:items-center gap-5 justify-between">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shrink-0 shadow-2xs">
            <Droplets className="w-6 h-6 text-[#0F75BC]" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h3 className="font-extrabold text-slate-900 text-[22px] tracking-tight">
                Donation History
              </h3>
              <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200/80 font-bold px-3 py-1 rounded-full text-xs">
                Verified Transactions
              </Badge>
            </div>
            <p className="text-slate-500 text-[14px] font-semibold mt-0.5">
              {filteredRecords.length} verified donation & fulfillment transaction{filteredRecords.length !== 1 ? "s" : ""} recorded for this hospital
            </p>
          </div>
        </div>

        {/* ─── Search + Filter Controls ─── */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 w-full lg:w-auto">
          {/* Search Box */}
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="Search donor, ID, patient..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-9 h-11 rounded-xl border-slate-200 focus-visible:ring-[#0F75BC] text-sm font-medium bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setCurrentPage(1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
              >
                ✕
              </button>
            )}
          </div>

          {/* Blood Group Select */}
          <select
            value={bloodGroupFilter}
            onChange={(e) => {
              setBloodGroupFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F75BC]/20 focus:border-[#0F75BC] cursor-pointer"
            title="Filter by Blood Group"
          >
            {bloodGroups.map((bg) => (
              <option key={bg} value={bg}>
                {bg === "All" ? "All Blood Groups" : bg}
              </option>
            ))}
          </select>

          {/* Status Select */}
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F75BC]/20 focus:border-[#0F75BC] cursor-pointer"
            title="Filter by Transaction Status"
          >
            <option value="All">All Transactions</option>
            <option value="Completed">Patient Fulfillments</option>
            <option value="In Hospital Stock">In Hospital Stock</option>
          </select>

          {/* Refresh / Sync Button */}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => fetchHistory(true)}
            disabled={refreshing || loading}
            className="h-11 px-4 rounded-xl border-slate-200 text-slate-700 font-bold hover:bg-slate-50 transition-all cursor-pointer flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 text-[#0F75BC] ${refreshing ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {/* ─── Table Content ─── */}
      {loading ? (
        <div className="p-16 text-center space-y-3">
          <RefreshCw className="w-8 h-8 text-[#0F75BC] animate-spin mx-auto" />
          <p className="text-sm font-bold text-slate-500">Loading donation history...</p>
        </div>
      ) : error ? (
        <div className="p-16 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mx-auto border border-red-100">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h4 className="text-base font-bold text-slate-800">Error Loading History</h4>
          <p className="text-sm text-slate-500 max-w-sm mx-auto">{error}</p>
          <Button
            size="sm"
            onClick={() => fetchHistory(true)}
            className="bg-[#0F75BC] hover:bg-[#0c5c94] text-white rounded-xl font-bold mt-2"
          >
            Try Again
          </Button>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="p-16 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-slate-50 text-slate-400 flex items-center justify-center mx-auto border border-slate-100">
            <Droplets className="w-7 h-7" />
          </div>
          <h4 className="text-base font-bold text-slate-800">No Donation History Found</h4>
          <p className="text-sm text-slate-500 max-w-sm mx-auto">
            {searchQuery || bloodGroupFilter !== "All" || statusFilter !== "All"
              ? "No donation history records match the current search or filters."
              : "No completed donation transactions recorded yet for this hospital."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto border-t border-slate-100 bg-white">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-100">
                <th className="px-5 md:px-6 py-4.5 text-xs md:text-sm font-extrabold text-slate-700 uppercase tracking-wider whitespace-nowrap text-left">
                  1. Donor Name
                </th>
                <th className="px-5 md:px-6 py-4.5 text-xs md:text-sm font-extrabold text-slate-700 uppercase tracking-wider whitespace-nowrap text-left">
                  2. Donor ID
                </th>
                <th className="px-5 md:px-6 py-4.5 text-xs md:text-sm font-extrabold text-slate-700 uppercase tracking-wider whitespace-nowrap text-left">
                  3. Recipient Patient
                </th>
                <th className="px-5 md:px-6 py-4.5 text-xs md:text-sm font-extrabold text-slate-700 uppercase tracking-wider whitespace-nowrap text-left">
                  4. Blood Group Given
                </th>
                <th className="px-5 md:px-6 py-4.5 text-xs md:text-sm font-extrabold text-slate-700 uppercase tracking-wider whitespace-nowrap text-left">
                  5. Units Actually Given
                </th>
                <th className="px-5 md:px-6 py-4.5 text-xs md:text-sm font-extrabold text-slate-700 uppercase tracking-wider whitespace-nowrap text-left">
                  6. Supplying Hospital
                </th>
                <th className="px-5 md:px-6 py-4.5 text-xs md:text-sm font-extrabold text-slate-700 uppercase tracking-wider whitespace-nowrap text-left">
                  7. Fulfillment Date & Time
                </th>
                <th className="px-5 md:px-6 py-4.5 text-xs md:text-sm font-extrabold text-slate-700 uppercase tracking-wider whitespace-nowrap text-left">
                  8. Transaction Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginatedRecords.map((rec, i) => {
                const { dateStr, timeStr } = formatDateTime(rec.fulfillmentDateTime);
                return (
                  <tr
                    key={rec.id || i}
                    className={`group hover:bg-blue-50/30 transition-colors ${
                      i % 2 === 0 ? "bg-white" : "bg-slate-50/30"
                    }`}
                  >
                    {/* 1. Donor Name */}
                    <td className="px-5 md:px-6 py-4.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-blue-50 text-[#0F75BC] border border-blue-100 flex items-center justify-center shrink-0">
                          <User className="w-4 h-4" />
                        </div>
                        <span className="font-extrabold text-slate-900 text-[14px]">
                          {rec.donorName || "Registered Donor"}
                        </span>
                      </div>
                    </td>

                    {/* 2. Donor ID */}
                    <td className="px-5 md:px-6 py-4.5 whitespace-nowrap">
                      <span className="font-mono text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-200/80">
                        {rec.donorId || "—"}
                      </span>
                    </td>

                    {/* 3. Recipient Patient */}
                    <td className="px-5 md:px-6 py-4.5 whitespace-nowrap">
                      {rec.isInventoryOnly || rec.recipientPatient === "In Hospital Stock" ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold bg-sky-50 text-sky-800 border border-sky-200 shadow-2xs">
                          <Package className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          In Hospital Stock
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5 font-bold text-slate-800 text-[14px]">
                          <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{rec.recipientPatient}</span>
                        </div>
                      )}
                    </td>

                    {/* 4. Blood Group Given */}
                    <td className="px-5 md:px-6 py-4.5 whitespace-nowrap">
                      <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-black bg-red-50 text-red-600 border border-red-100 shadow-2xs">
                        {rec.bloodGroupGiven || "—"}
                      </span>
                    </td>

                    {/* 5. Units Actually Given */}
                    <td className="px-5 md:px-6 py-4.5 whitespace-nowrap">
                      <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-black bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-2xs">
                        {rec.unitsActuallyGiven} {rec.unitsActuallyGiven === 1 ? "Unit" : "Units"}
                      </span>
                    </td>

                    {/* 6. Supplying Hospital */}
                    <td className="px-5 md:px-6 py-4.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-[14px] font-semibold text-slate-800">
                        <Building2 className="w-4 h-4 text-[#0F75BC] shrink-0" />
                        <span>{rec.supplyingHospital}</span>
                      </div>
                    </td>

                    {/* 7. Fulfillment Date and Time */}
                    <td className="px-5 md:px-6 py-4.5 whitespace-nowrap">
                      <div className="text-xs font-semibold text-slate-800 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{dateStr}</span>
                      </div>
                      {timeStr && (
                        <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{timeStr}</span>
                        </div>
                      )}
                    </td>

                    {/* 8. Transaction Status */}
                    <td className="px-5 md:px-6 py-4.5 whitespace-nowrap">
                      {renderStatusBadge(rec)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* ─── Pagination ─── */}
      {!loading && !error && totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/50 gap-4">
          <p className="text-xs md:text-sm text-slate-500 font-semibold">
            Showing {(safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filteredRecords.length)} of {filteredRecords.length} records
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage === 1}
              className="h-9 px-3 rounded-xl border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
            >
              ← Prev
            </Button>
            <span className="text-xs font-bold text-slate-700 px-2">
              Page {safePage} of {totalPages}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage === totalPages}
              className="h-9 px-3 rounded-xl border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
            >
              Next →
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
