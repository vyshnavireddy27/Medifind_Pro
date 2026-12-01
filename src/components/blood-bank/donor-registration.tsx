import { useState, useEffect } from "react";
import { CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { registerDonor, searchHospitalsByCity, validateGovId, formatGovIdInput, getGovIdPlaceholder } from "@/lib/blood-bank.functions";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

type FormData = {
  name: string;
  age: string;
  gender: string;
  bloodGroup: string;
  unitsProviding: string;
  phone: string;
  email: string;
  state: string;
  city: string;
  preferredHospitalId: string;
  preferredHospitalName: string;
  preferredHospitalCity: string;
  preferredHospitalAddress: string;
  preferredHospitalLat: string;
  preferredHospitalLng: string;
  hospitalEmail: string;
  hospitalPhone: string;
  hasDonatedBefore: "yes" | "no" | "";
  lastDonationDate: string;
  takingMedication: "yes" | "no" | "";
  medications: string;
  medicationReason: string;
  underTreatment: "yes" | "no" | "";
  treatmentDetails: string;
  allergies: string;
  recentSurgery: "yes" | "no" | "";
  surgeryDetails: string;
  recentInfection: boolean;
  existingConditions: string;
  additionalNotes: string;
  weight: string;
  govIdType: string;
  govIdNumber: string;
  available: boolean;
  emergencyAvailable: boolean;
  consent: boolean;
};

const initial: FormData = {
  name: "",
  age: "",
  gender: "",
  bloodGroup: "",
  unitsProviding: "1 Unit",
  phone: "",
  email: "",
  state: "",
  city: "",
  preferredHospitalId: "",
  preferredHospitalName: "",
  preferredHospitalCity: "",
  preferredHospitalAddress: "",
  preferredHospitalLat: "",
  preferredHospitalLng: "",
  hospitalEmail: "",
  hospitalPhone: "",
  hasDonatedBefore: "",
  lastDonationDate: "",
  takingMedication: "",
  medications: "",
  medicationReason: "",
  underTreatment: "",
  treatmentDetails: "",
  allergies: "",
  recentSurgery: "",
  surgeryDetails: "",
  recentInfection: false,
  existingConditions: "",
  additionalNotes: "",
  weight: "",
  govIdType: "",
  govIdNumber: "",
  available: true,
  emergencyAvailable: false,
  consent: false,
};

function FieldLabel({
  htmlFor,
  children,
  required,
}: {
  htmlFor: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-medium mb-1.5">
      {children}
      {required && <span className="text-red-600 ml-1">*</span>}
    </label>
  );
}

export function DonorRegistrationForm({ initialData }: { initialData?: Partial<FormData> }) {
  const [form, setForm] = useState<FormData>(() => ({ ...initial, ...initialData }));
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ success: boolean; id?: string } | null>(null);
  const [serverError, setServerError] = useState("");

  const [hospitals, setHospitals] = useState<
    {
      id: string;
      name: string;
      address: string;
      city: string;
      lat?: number;
      lng?: number;
      email?: string;
      phone?: string;
    }[]
  >([]);
  const [loadingHospitals, setLoadingHospitals] = useState(false);
  const [hospitalSearchQuery, setHospitalSearchQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [fetchError, setFetchError] = useState(false);

  const [hospitalEmailReadOnly, setHospitalEmailReadOnly] = useState(false);
  const [hospitalPhoneReadOnly, setHospitalPhoneReadOnly] = useState(false);

  const set = (field: keyof FormData, value: string | boolean) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const isFirstRender = useState(true);

  // Dynamic hospital fetching
  useEffect(() => {
    if (isFirstRender[0]) {
      isFirstRender[1](false);
    } else {
      // Clear previously selected hospital if city or state changes
      setForm((prev) => ({
        ...prev,
        preferredHospitalId: "",
        preferredHospitalName: "",
        preferredHospitalCity: "",
        preferredHospitalAddress: "",
        preferredHospitalLat: "",
        preferredHospitalLng: "",
        hospitalEmail: "",
        hospitalPhone: "",
      }));
      setHospitalEmailReadOnly(false);
      setHospitalPhoneReadOnly(false);
      setHospitalSearchQuery("");
    }

    const fetchHospitals = async () => {
      const city = form.city.trim();
      const state = form.state.trim();
      if (!city || !state) {
        setHospitals([]);
        return;
      }
      setLoadingHospitals(true);
      setFetchError(false);
      try {
        const res = await searchHospitalsByCity({ data: { city, state } });
        if (res.success && res.hospitals) {
          setHospitals(res.hospitals);
        } else {
          setHospitals([]);
          setFetchError(true);
        }
      } catch (err) {
        console.error("[DonorRegistration] failed to fetch hospitals", err);
        setHospitals([]);
        setFetchError(true);
      } finally {
        setLoadingHospitals(false);
      }
    };

    fetchHospitals();
  }, [form.city, form.state]);

  const validate = (): boolean => {
    const e: Partial<Record<keyof FormData, string>> = {};
    if (!form.name.trim()) e.name = "Full name is required.";
    const age = parseInt(form.age);
    if (!form.age || isNaN(age) || age < 18 || age > 65) e.age = "Age must be between 18 and 65.";
    if (!form.gender) e.gender = "Gender is required.";
    if (!form.bloodGroup) e.bloodGroup = "Blood group is required.";
    if (!form.phone.trim() || form.phone.length !== 10)
      e.phone = "Phone number must contain exactly 10 digits.";
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = "Invalid email format.";
    if (!form.state.trim()) e.state = "State is required.";
    if (!form.city.trim()) e.city = "City is required.";
    if (!form.preferredHospitalId) {
      e.preferredHospitalId = "Preferred donation hospital is required.";
    } else {
      if (!form.hospitalEmail.trim()) {
        e.hospitalEmail = "Hospital email is required.";
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.hospitalEmail)) {
        e.hospitalEmail = "Invalid email format.";
      }
      if (!form.hospitalPhone.trim() || form.hospitalPhone.length !== 10) {
        e.hospitalPhone = "Hospital contact number must contain exactly 10 digits.";
      }
    }
    if (form.hasDonatedBefore === "yes" && !form.lastDonationDate)
      e.lastDonationDate = "Previous donation date is required.";
    const w = parseFloat(form.weight);
    if (!form.weight || isNaN(w) || w < 45) e.weight = "Weight must be at least 45 kg.";
    if (!form.govIdType) {
      e.govIdType = "Government ID is required.";
    } else {
      const gCheck = validateGovId(form.govIdType, form.govIdNumber);
      if (!gCheck.isValid) {
        e.govIdNumber = gCheck.error;
      }
    }
    if (!form.consent) e.consent = "You must provide consent to register.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError("");
    if (!validate() || submitting) return;
    setSubmitting(true);
    try {
      const parsedUnits = parseInt(form.unitsProviding) || 1;
      const res = await registerDonor({
        data: {
          name: form.name.trim(),
          age: parseInt(form.age),
          gender: form.gender as "Male" | "Female" | "Other",
          bloodGroup: form.bloodGroup as (typeof BLOOD_GROUPS)[number],
          unitsProviding: parsedUnits,
          phone: form.phone.trim(),
          email: form.email.trim(),
          state: form.state.trim(),
          city: form.city.trim(),
          preferredHospitalId: form.preferredHospitalId,
          preferredHospitalName: form.preferredHospitalName,
          preferredHospitalCity: form.preferredHospitalCity,
          preferredHospitalAddress: form.preferredHospitalAddress,
          preferredHospitalLat: form.preferredHospitalLat
            ? parseFloat(form.preferredHospitalLat)
            : undefined,
          preferredHospitalLng: form.preferredHospitalLng
            ? parseFloat(form.preferredHospitalLng)
            : undefined,
          hospitalEmail: form.hospitalEmail.trim(),
          hospitalPhone: form.hospitalPhone.trim(),
          hasDonatedBefore: form.hasDonatedBefore === "yes",
          lastDonationDate: form.hasDonatedBefore === "yes" ? form.lastDonationDate : "",
          takingMedication: form.takingMedication === "yes",
          medications: form.takingMedication === "yes" ? form.medications.trim() : "",
          medicationReason: form.takingMedication === "yes" ? form.medicationReason.trim() : "",
          underTreatment: form.underTreatment === "yes",
          treatmentDetails: form.underTreatment === "yes" ? form.treatmentDetails.trim() : "",
          allergies: form.allergies.trim(),
          recentSurgery: form.recentSurgery === "yes",
          surgeryDetails: form.recentSurgery === "yes" ? form.surgeryDetails.trim() : "",
          recentInfection: form.recentInfection,
          existingConditions: form.existingConditions.trim(),
          additionalNotes: form.additionalNotes.trim(),
          weight: parseFloat(form.weight),
          govIdType: form.govIdType,
          govIdNumber: form.govIdNumber,
          available: form.available,
          emergencyAvailable: form.emergencyAvailable,
          consent: form.consent as true,
        },
      });
      if (res.success) {
        setResult({ success: true, id: res.id });
        setForm(initial);
        setHospitalSearchQuery("");
        setErrors({});
      } else {
        setServerError(
          res.error === "A donor with this phone number is already registered."
            ? res.error
            : "We couldn't complete your registration right now. Please try again.",
        );
      }
    } catch (err) {
      console.error("[DonorForm] Error:", err);
      setServerError("We couldn't complete your registration right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (result?.success) {
    return (
      <Card className="max-w-lg mx-auto border-green-200">
        <CardContent className="p-10 flex flex-col items-center gap-4 text-center">
          <CheckCircle2 className="h-14 w-14 text-green-500" />
          <h2 className="text-xl font-bold">Registration Successful!</h2>
          <p className="text-muted-foreground hover:text-foreground transition-colors text-sm font-medium">
            Thank you for registering as a blood donor. Your information has been saved. Our
            coordinators may reach out when your blood group is needed nearby.
          </p>
          {result.id && (
            <p className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded font-mono">
              Donor ID: {result.id}
            </p>
          )}
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mt-2">
            Note: Final eligibility to donate is determined by qualified medical staff at the time
            of donation, in accordance with applicable blood donation guidelines.
          </p>
          <Button
            onClick={() => setResult(null)}
            className="mt-2 bg-primary hover:bg-primary/90 text-white"
          >
            Register Another Donor
          </Button>
        </CardContent>
      </Card>
    );
  }

  const err = (field: keyof FormData) =>
    errors[field] ? <p className="text-xs text-red-600 mt-1">{errors[field]}</p> : null;

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h2 className="text-2xl font-bold">Donor Registration</h2>
        <p className="text-muted-foreground mt-2">
          Register as a blood donor. This information is used for preliminary screening only. Final
          medical eligibility is determined by qualified staff at the time of donation.
        </p>
      </div>

      <Card>
        <CardContent className="p-8">
          <form onSubmit={handleSubmit} noValidate className="space-y-8">
            {serverError && (
              <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-red-600">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {serverError}
              </div>
            )}

            {/* Personal Information */}
            <section className="space-y-4">
              <h3 className="font-semibold text-base border-b pb-2">Personal Information</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="d-name" required>
                    Full Name
                  </FieldLabel>
                  <Input
                    id="d-name"
                    placeholder="Enter your full name"
                    value={form.name}
                    onChange={(e) => set("name", e.target.value)}
                    className={errors.name ? "border-red-400" : ""}
                  />
                  {err("name")}
                </div>
                <div>
                  <FieldLabel htmlFor="d-age" required>
                    Age
                  </FieldLabel>
                  <Input
                    id="d-age"
                    type="number"
                    placeholder="18–65"
                    min={18}
                    max={65}
                    value={form.age}
                    onChange={(e) => set("age", e.target.value)}
                    className={errors.age ? "border-red-400" : ""}
                  />
                  {err("age")}
                </div>
                <div>
                  <FieldLabel htmlFor="d-gender" required>
                    Gender
                  </FieldLabel>
                  <select
                    id="d-gender"
                    value={form.gender}
                    onChange={(e) => set("gender", e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2 text-sm bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${errors.gender ? "border-red-400" : "border-input"}`}
                  >
                    <option value="">Select gender</option>
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                  </select>
                  {err("gender")}
                </div>
                <div>
                  <FieldLabel htmlFor="d-bg" required>
                    Blood Group
                  </FieldLabel>
                  <select
                    id="d-bg"
                    value={form.bloodGroup}
                    onChange={(e) => set("bloodGroup", e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2 text-sm bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${errors.bloodGroup ? "border-red-400" : "border-input"}`}
                  >
                    <option value="">Select blood group</option>
                    {BLOOD_GROUPS.map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </select>
                  {err("bloodGroup")}
                </div>
                <div>
                  <FieldLabel htmlFor="d-units-providing" required>
                    Units Providing
                  </FieldLabel>
                  <select
                    id="d-units-providing"
                    value={form.unitsProviding}
                    onChange={(e) => set("unitsProviding", e.target.value)}
                    className="w-full rounded-xl border border-input px-3 py-2 text-sm bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-ring font-medium"
                  >
                    <option value="1 Unit">1 Unit</option>
                    <option value="2 Units">2 Units</option>
                    <option value="3 Units">3 Units</option>
                    <option value="4 Units">4 Units</option>
                  </select>
                </div>
                <div>
                  <FieldLabel htmlFor="d-weight" required>
                    Weight (kg)
                  </FieldLabel>
                  <Input
                    id="d-weight"
                    type="number"
                    placeholder="Min. 45 kg"
                    min={45}
                    value={form.weight}
                    onChange={(e) => set("weight", e.target.value)}
                    className={errors.weight ? "border-red-400" : ""}
                  />
                  {err("weight")}
                </div>
                <div>
                  <FieldLabel htmlFor="d-govid-type" required>
                    Government ID
                  </FieldLabel>
                  <select
                    id="d-govid-type"
                    value={form.govIdType}
                    onChange={(e) => {
                      set("govIdType", e.target.value);
                      set("govIdNumber", "");
                    }}
                    className={`w-full rounded-xl border px-3 py-2 text-sm bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${errors.govIdType ? "border-red-400" : "border-input"}`}
                  >
                    <option value="">Select ID Type</option>
                    <option value="Aadhaar Card">Aadhaar Card</option>
                    <option value="PAN Card">PAN Card</option>
                    <option value="Driving License">Driving License</option>
                    <option value="Passport">Passport</option>
                    <option value="Voter ID">Voter ID</option>
                  </select>
                  {err("govIdType")}
                </div>
                {form.govIdType && (
                  <div>
                    <FieldLabel htmlFor="d-govid-num" required>
                      ID Number
                    </FieldLabel>
                    <Input
                      id="d-govid-num"
                      placeholder={getGovIdPlaceholder(form.govIdType)}
                      value={form.govIdNumber}
                      onChange={(e) => {
                        set("govIdNumber", formatGovIdInput(form.govIdType, e.target.value));
                      }}
                      className={errors.govIdNumber ? "border-red-400" : ""}
                    />
                    {err("govIdNumber")}
                  </div>
                )}
              </div>
            </section>


            {/* Donation Details */}
            <section className="space-y-4">
              <h3 className="font-semibold text-base border-b pb-2">
                Donation Details
              </h3>

              <div>
                <FieldLabel htmlFor="d-hdb" required>
                  Have you donated blood before?
                </FieldLabel>
                <div className="flex gap-4 mt-2 mb-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="hasDonatedBefore"
                      checked={form.hasDonatedBefore === "yes"}
                      onChange={() => {
                        set("hasDonatedBefore", "yes");
                      }}
                      className="h-4 w-4 accent-primary cursor-pointer"
                    />
                    <span className="text-sm">Yes</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="hasDonatedBefore"
                      checked={form.hasDonatedBefore === "no"}
                      onChange={() => {
                        set("hasDonatedBefore", "no");
                        set("lastDonationDate", "");
                      }}
                      className="h-4 w-4 accent-primary cursor-pointer"
                    />
                    <span className="text-sm">No</span>
                  </label>
                </div>
              </div>

              {form.hasDonatedBefore === "yes" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel htmlFor="d-ldd" required>
                      Last Donation Date
                    </FieldLabel>
                    <Input
                      id="d-ldd"
                      type="date"
                      value={form.lastDonationDate}
                      onChange={(e) => set("lastDonationDate", e.target.value)}
                      className={errors.lastDonationDate ? "border-red-400" : ""}
                    />
                    {err("lastDonationDate")}
                  </div>
                </div>
              )}

              <div>
                <FieldLabel htmlFor="d-meds" required>
                  Are you currently taking any medicines or tablets?
                </FieldLabel>
                <div className="flex gap-4 mt-2 mb-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="takingMedication"
                      checked={form.takingMedication === "yes"}
                      onChange={() => set("takingMedication", "yes")}
                      className="h-4 w-4 accent-primary cursor-pointer"
                    />
                    <span className="text-sm">Yes</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="takingMedication"
                      checked={form.takingMedication === "no"}
                      onChange={() => {
                        set("takingMedication", "no");
                        set("medications", "");
                        set("medicationReason", "");
                      }}
                      className="h-4 w-4 accent-primary cursor-pointer"
                    />
                    <span className="text-sm">No</span>
                  </label>
                </div>
              </div>

              {form.takingMedication === "yes" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel htmlFor="d-med-names" required>
                      Medicine/Tablet Name(s)
                    </FieldLabel>
                    <textarea
                      id="d-med-names"
                      placeholder="List your medicines"
                      value={form.medications}
                      onChange={(e) => set("medications", e.target.value)}
                      rows={2}
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                    />
                  </div>
                  <div>
                    <FieldLabel htmlFor="d-med-reason">
                      Reason for taking the medicine <span className="text-muted-foreground font-normal">(optional)</span>
                    </FieldLabel>
                    <textarea
                      id="d-med-reason"
                      placeholder="Reason for taking the medicine"
                      value={form.medicationReason}
                      onChange={(e) => set("medicationReason", e.target.value)}
                      rows={2}
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                    />
                  </div>
                </div>
              )}

              <div>
                <FieldLabel htmlFor="d-treatment" required>
                  Are you currently under any doctor's treatment?
                </FieldLabel>
                <div className="flex gap-4 mt-2 mb-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="underTreatment"
                      checked={form.underTreatment === "yes"}
                      onChange={() => set("underTreatment", "yes")}
                      className="h-4 w-4 accent-primary cursor-pointer"
                    />
                    <span className="text-sm">Yes</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="underTreatment"
                      checked={form.underTreatment === "no"}
                      onChange={() => {
                        set("underTreatment", "no");
                        set("treatmentDetails", "");
                      }}
                      className="h-4 w-4 accent-primary cursor-pointer"
                    />
                    <span className="text-sm">No</span>
                  </label>
                </div>
              </div>

              {form.underTreatment === "yes" && (
                <div>
                  <FieldLabel htmlFor="d-treatment-details" required>
                    Treatment Details
                  </FieldLabel>
                  <textarea
                    id="d-treatment-details"
                    placeholder="Details about your treatment"
                    value={form.treatmentDetails}
                    onChange={(e) => set("treatmentDetails", e.target.value)}
                    rows={2}
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                  />
                </div>
              )}

              <div>
                <FieldLabel htmlFor="d-allergies">
                  Any allergies? <span className="text-muted-foreground font-normal">(optional)</span>
                </FieldLabel>
                <Input
                  id="d-allergies"
                  placeholder="E.g. Penicillin, Peanuts, None"
                  value={form.allergies}
                  onChange={(e) => set("allergies", e.target.value)}
                />
              </div>

              <div>
                <FieldLabel htmlFor="d-surgery" required>
                  Any recent surgery in the last 6 months?
                </FieldLabel>
                <div className="flex gap-4 mt-2 mb-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="recentSurgery"
                      checked={form.recentSurgery === "yes"}
                      onChange={() => set("recentSurgery", "yes")}
                      className="h-4 w-4 accent-primary cursor-pointer"
                    />
                    <span className="text-sm">Yes</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="recentSurgery"
                      checked={form.recentSurgery === "no"}
                      onChange={() => {
                        set("recentSurgery", "no");
                        set("surgeryDetails", "");
                      }}
                      className="h-4 w-4 accent-primary cursor-pointer"
                    />
                    <span className="text-sm">No</span>
                  </label>
                </div>
              </div>

              {form.recentSurgery === "yes" && (
                <div>
                  <FieldLabel htmlFor="d-surgery-details" required>
                    Surgery Details
                  </FieldLabel>
                  <textarea
                    id="d-surgery-details"
                    placeholder="Details about your recent surgery"
                    value={form.surgeryDetails}
                    onChange={(e) => set("surgeryDetails", e.target.value)}
                    rows={2}
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                  />
                </div>
              )}

              <div>
                <FieldLabel htmlFor="d-cond">
                  Any chronic medical condition? <span className="text-muted-foreground font-normal">(optional)</span>
                </FieldLabel>
                <textarea
                  id="d-cond"
                  placeholder="Examples: Diabetes, Hypertension, Thyroid, Asthma, Heart Disease, None"
                  value={form.existingConditions}
                  onChange={(e) => set("existingConditions", e.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                />
              </div>

              <div>
                <FieldLabel htmlFor="d-notes">
                  Additional Notes <span className="text-muted-foreground font-normal">(optional)</span>
                </FieldLabel>
                <textarea
                  id="d-notes"
                  placeholder="Any other important information..."
                  value={form.additionalNotes}
                  onChange={(e) => set("additionalNotes", e.target.value)}
                  rows={2}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
                />
              </div>
            </section>


            {/* Contact */}
            <section className="space-y-4">
              <h3 className="font-semibold text-base border-b pb-2">Contact Information</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="d-phone" required>
                    Phone Number
                  </FieldLabel>
                  <Input
                    id="d-phone"
                    type="tel"
                    placeholder="Your phone number"
                    value={form.phone}
                    maxLength={10}
                    onChange={(e) => set("phone", e.target.value.replace(/\D/g, "").slice(0, 10))}
                    className={errors.phone ? "border-red-400" : ""}
                  />
                  {err("phone")}
                </div>
                <div>
                  <FieldLabel htmlFor="d-email">
                    Email Address{" "}
                    <span className="text-muted-foreground font-normal">(optional)</span>
                  </FieldLabel>
                  <Input
                    id="d-email"
                    type="email"
                    placeholder="Your email"
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                    className={errors.email ? "border-red-400" : ""}
                  />
                  {err("email")}
                </div>
                <div>
                  <FieldLabel htmlFor="d-state" required>
                    State
                  </FieldLabel>
                  <Input
                    id="d-state"
                    placeholder="State"
                    value={form.state}
                    onChange={(e) => {
                      set("state", e.target.value);
                      set("preferredHospitalId", "");
                      set("preferredHospitalName", "");
                    }}
                    className={errors.state ? "border-red-400" : ""}
                  />
                  {err("state")}
                </div>
                <div>
                  <FieldLabel htmlFor="d-city" required>
                    City
                  </FieldLabel>
                  <Input
                    id="d-city"
                    placeholder="City"
                    value={form.city}
                    onChange={(e) => {
                      set("city", e.target.value);
                      set("preferredHospitalId", "");
                      set("preferredHospitalName", "");
                    }}
                    className={errors.city ? "border-red-400" : ""}
                  />
                  {err("city")}
                </div>
                <div className="sm:col-span-2 relative">
                  <FieldLabel htmlFor="d-hospital" required>
                    Preferred Donation Hospital
                  </FieldLabel>
                  <div
                    id="d-hospital"
                    onClick={() => {
                      if (form.state && form.city && !loadingHospitals) {
                        setDropdownOpen(true);
                      }
                    }}
                    className={`w-full rounded-xl border px-3 py-2 text-sm bg-background cursor-pointer min-h-[42px] flex items-center justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${errors.preferredHospitalId ? "border-red-400" : "border-input"}`}
                  >
                    <span
                      className={
                        form.preferredHospitalName
                          ? "text-red-900 font-medium"
                          : "text-muted-foreground"
                      }
                    >
                      {form.preferredHospitalName
                        ? `${form.preferredHospitalName} – ${form.preferredHospitalAddress.split(",")[0] || ""}, ${form.preferredHospitalCity}`
                        : !form.state || !form.city
                          ? "Please enter State and City first"
                          : "Select preferred donation hospital"}
                    </span>
                    <span className="text-xs text-muted-foreground shrink-0 ml-2">▼</span>
                  </div>

                  {dropdownOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setDropdownOpen(false)} />
                      <div className="absolute z-50 w-full mt-1 bg-background border rounded-xl shadow-lg p-2 space-y-2 max-h-72 flex flex-col">
                        <Input
                          placeholder="Type to search hospital by name…"
                          value={hospitalSearchQuery}
                          onChange={(e) => setHospitalSearchQuery(e.target.value)}
                          className="h-9 text-xs rounded-lg"
                          autoFocus
                        />

                        <div className="overflow-y-auto flex-1 divide-y">
                          {loadingHospitals ? (
                            <div className="p-4 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Loading hospitals...
                            </div>
                          ) : fetchError ? (
                            <div className="p-4 text-center text-xs text-red-600">
                              Error loading hospitals. Please try again.
                            </div>
                          ) : hospitals.length === 0 ? (
                            <div className="p-4 text-center text-xs text-muted-foreground font-medium">
                              No blood donation hospitals are currently available in this city.
                            </div>
                          ) : hospitals.filter(
                              (h) =>
                                h.name.toLowerCase().includes(hospitalSearchQuery.toLowerCase()) ||
                                h.address.toLowerCase().includes(hospitalSearchQuery.toLowerCase()),
                            ).length === 0 ? (
                            <div className="p-4 text-center text-xs text-muted-foreground">
                              No matching hospitals found
                            </div>
                          ) : (
                            hospitals
                              .filter(
                                (h) =>
                                  h.name
                                    .toLowerCase()
                                    .includes(hospitalSearchQuery.toLowerCase()) ||
                                  h.address
                                    .toLowerCase()
                                    .includes(hospitalSearchQuery.toLowerCase()),
                              )
                              .map((h) => {
                                const area = h.address.split(",")[0]?.trim() || "";
                                return (
                                  <button
                                    key={h.id}
                                    type="button"
                                    onClick={() => {
                                      set("preferredHospitalId", h.id);
                                      set("preferredHospitalName", h.name);
                                      set("preferredHospitalCity", h.city);
                                      set("preferredHospitalAddress", h.address);
                                      set("preferredHospitalLat", h.lat ? String(h.lat) : "");
                                      set("preferredHospitalLng", h.lng ? String(h.lng) : "");
                                      set("hospitalEmail", h.email || "");
                                      set("hospitalPhone", h.phone || "");
                                      setHospitalEmailReadOnly(!!h.email);
                                      setHospitalPhoneReadOnly(!!h.phone);
                                      setHospitalSearchQuery("");
                                      setDropdownOpen(false);
                                    }}
                                    className="w-full text-left px-3 py-2 text-xs hover:bg-muted transition-colors flex flex-col gap-0.5 border-b last:border-b-0"
                                  >
                                    <p className="font-semibold text-red-900">
                                      {h.name} – {area ? area + ", " : ""}
                                      {h.city}
                                    </p>
                                    {h.address && (
                                      <p className="text-[10px] text-muted-foreground truncate">
                                        {h.address}
                                      </p>
                                    )}
                                  </button>
                                );
                              })
                          )}
                        </div>
                      </div>
                    </>
                  )}
                  {err("preferredHospitalId")}
                </div>
              </div>

              {form.preferredHospitalId && (
                <div className="grid gap-4 sm:grid-cols-2 mt-4">
                  <div>
                    <FieldLabel htmlFor="d-hospital-email" required>
                      Hospital Email
                    </FieldLabel>
                    <Input
                      id="d-hospital-email"
                      placeholder="Hospital email (e.g. contact@hospital.com)"
                      value={form.hospitalEmail}
                      onChange={(e) => set("hospitalEmail", e.target.value)}
                      readOnly={hospitalEmailReadOnly}
                      className={`${errors.hospitalEmail ? "border-red-400" : ""} ${hospitalEmailReadOnly ? "bg-muted cursor-not-allowed text-muted-foreground" : ""}`}
                    />
                    {err("hospitalEmail")}
                  </div>
                  <div>
                    <FieldLabel htmlFor="d-hospital-phone" required>
                      Hospital Contact Number
                    </FieldLabel>
                    <Input
                      id="d-hospital-phone"
                      placeholder="Hospital phone (10 digits)"
                      value={form.hospitalPhone}
                      onChange={(e) =>
                        set("hospitalPhone", e.target.value.replace(/\D/g, "").slice(0, 10))
                      }
                      readOnly={hospitalPhoneReadOnly}
                      className={`${errors.hospitalPhone ? "border-red-400" : ""} ${hospitalPhoneReadOnly ? "bg-muted cursor-not-allowed text-muted-foreground" : ""}`}
                    />
                    {err("hospitalPhone")}
                  </div>
                </div>
              )}
            </section>

            {/* Availability */}
            <section className="space-y-4">
              <h3 className="font-semibold text-base border-b pb-2">Availability & Consent</h3>
              <div className="space-y-3">
                {[
                  {
                    field: "available" as const,
                    label: "I am currently available to donate blood",
                  },
                  {
                    field: "emergencyAvailable" as const,
                    label: "I am available for emergency blood donation requests",
                  },
                ].map(({ field, label }) => (
                  <label key={field} className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form[field] as boolean}
                      onChange={(e) => set(field, e.target.checked)}
                      className="h-4 w-4 rounded border-input accent-primary"
                    />
                    <span className="text-sm">{label}</span>
                  </label>
                ))}
                <label
                  className={`flex items-start gap-3 cursor-pointer p-4 rounded-xl border ${errors.consent ? "border-red-400 bg-primary/5/50" : "border-input"}`}
                >
                  <input
                    type="checkbox"
                    checked={form.consent}
                    onChange={(e) => set("consent", e.target.checked)}
                    className="h-4 w-4 mt-0.5 rounded border-input accent-primary"
                  />
                  <span className="text-sm">
                    <span className="font-medium text-red-600">*</span> I consent to being contacted
                    by authorized MediFind coordinators when my blood group is needed nearby. I
                    understand that my contact information will not be shared publicly.
                  </span>
                </label>
                {err("consent")}
              </div>
            </section>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-6 text-base rounded-xl shadow-md shadow-primary/10 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Registering…
                </>
              ) : (
                "Register as Donor"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
