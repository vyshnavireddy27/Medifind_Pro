import { useState } from "react";
import {
  HelpCircle,
  Headphones,
  FileQuestion,
  AlertCircle,
  PhoneCall,
  Mail,
  Send,
  Loader2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { submitFeedback } from "@/lib/feedback.functions";

// ─── Blood Bank FAQ Data ──────────────────────────────────────────────────────
const BLOOD_BANK_FAQS = [
  {
    question: "Who is eligible to donate blood through MediFind?",
    answer:
      "Most healthy adults aged 18 to 65 weighing at least 50 kg (110 lbs) are eligible to donate. You must be free of active infections and wait at least 56 days between whole blood donations. A quick medical screening is conducted prior to donation.",
  },
  {
    question: "How does AI emergency blood matching work?",
    answer:
      "When a hospital submits an emergency request, our intelligent matching system analyzes real-time blood inventories, donor ABO/Rh compatibility, and geographic proximity to alert the closest eligible donors and partner blood centers within seconds.",
  },
  {
    question: "How do hospitals verify blood safety and inventory?",
    answer:
      "All registered blood units undergo stringent multi-tier testing for infectious markers (including HIV, Hepatitis B & C, and Syphilis) and accurate component cross-matching at certified hospital laboratories before distribution.",
  },
  {
    question: "Is there any fee for using the MediFind Blood Bank network?",
    answer:
      "No. MediFind is a non-profit emergency coordination network. There are no fees for donors, patients, or hospital emergency matching. Our mission is to accelerate life-saving blood delivery.",
  },
  {
    question: "How do donors update their availability status?",
    answer:
      "Registered donors can log into the Donor Portal at any time to toggle their status between 'Available' and 'Unavailable', log recent donations, or update contact and location details.",
  },
];

export function HelpSupportSection() {
  // Modal states
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [showInlineFaqs, setShowInlineFaqs] = useState(false);
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  // Problem reporting form state
  const [reportCategory, setReportCategory] = useState("Hospital Data Discrepancy");
  const [reporterName, setReporterName] = useState("");
  const [reporterEmail, setReporterEmail] = useState("");
  const [reportDescription, setReportDescription] = useState("");
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);
  const [reportError, setReportError] = useState("");

  // Contact form quick message state
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactMsg, setContactMsg] = useState("");
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactSuccess, setContactSuccess] = useState(false);

  // Toggle single FAQ accordion item
  const toggleFaq = (idx: number) => {
    setExpandedFaq((prev) => (prev === idx ? null : idx));
  };

  // Handle report submission
  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportDescription.trim()) {
      setReportError("Please describe the issue you encountered.");
      return;
    }

    setIsSubmittingReport(true);
    setReportError("");

    try {
      const res = await submitFeedback({
        data: {
          name: reporterName.trim() || "Anonymous Blood Bank User",
          email: reporterEmail.trim(),
          category: "Blood Bank Issue",
          rating: 0,
          message: `[Blood Bank Problem Report - ${reportCategory}]\n${reportDescription.trim()}`,
          featureIdea: "",
          selectedTags: ["Blood Bank", reportCategory],
        },
      });

      if (res.success) {
        setReportSuccess(true);
        setReportDescription("");
        setReporterName("");
        setReporterEmail("");
      } else {
        setReportError("Unable to submit report right now. Please try calling our hotline.");
      }
    } catch (err) {
      console.error("Failed to submit blood bank problem report:", err);
      setReportError("A network error occurred. Please try again or reach us by phone.");
    } finally {
      setIsSubmittingReport(false);
    }
  };

  // Handle quick support message
  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactMsg.trim()) return;

    setContactSubmitting(true);
    try {
      await submitFeedback({
        data: {
          name: contactName.trim() || "MediFind User",
          email: contactEmail.trim(),
          category: "Website Experience",
          rating: 5,
          message: `[Blood Bank Support Message]\n${contactMsg.trim()}`,
          featureIdea: "",
          selectedTags: ["Blood Bank Support Inquiry"],
        },
      });
      setContactSuccess(true);
      setContactMsg("");
    } catch (err) {
      console.error(err);
    } finally {
      setContactSubmitting(false);
    }
  };

  return (
    <section
      id="help-and-support"
      className="relative w-full py-12 sm:py-16 bg-slate-50/70 dark:bg-background border-t border-slate-200/80 dark:border-border/80 overflow-hidden scroll-mt-10 transition-colors"
      style={{ marginTop: "44px" }}
    >
      {/* Decorative healthcare ambient blur */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden opacity-30 dark:opacity-20">
        <div className="absolute -top-20 left-1/4 w-72 h-72 rounded-full bg-[#0F75BC]/5 blur-3xl" />
        <div className="absolute -bottom-20 right-1/4 w-72 h-72 rounded-full bg-[#18B6C8]/5 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-6xl px-6">
        {/* Section Header */}
        <div className="text-center mb-10 flex flex-col items-center">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl text-slate-900 dark:text-foreground relative">
            Help & Support
            <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-12 h-1 bg-gradient-to-r from-[#0F75BC] to-[#18B6C8] rounded-full" />
          </h2>
        </div>

        {/* 3 Support Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {/* Card 1: Contact Support */}
          <Card className="rounded-[20px] border border-slate-200/80 dark:border-border bg-white dark:bg-card shadow-sm hover:shadow-md dark:shadow-none hover:border-[#0F75BC]/40 dark:hover:border-[#0F75BC]/60 hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group overflow-hidden relative">
            <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-[#0F75BC] to-[#18B6C8] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <CardContent className="p-7 flex flex-col h-full justify-between">
              <div>
                <div className="w-13 h-13 rounded-2xl bg-[#0F75BC]/10 dark:bg-[#0F75BC]/20 text-[#0F75BC] dark:text-[#38BDF8] flex items-center justify-center mb-5 group-hover:scale-105 transition-transform duration-300">
                  <Headphones className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-foreground mb-2.5 group-hover:text-[#0F75BC] dark:group-hover:text-[#38BDF8] transition-colors">
                  Contact Support
                </h3>
                <p className="text-slate-500 dark:text-muted-foreground text-sm leading-relaxed mb-4">
                  Connect with the MediFind support team for help with donor registration, hospital coordination, or emergency requests.
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-border/60">
                <Button
                  onClick={() => setIsContactOpen(true)}
                  className="w-full bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold rounded-xl shadow-sm hover:shadow transition-all duration-200 gap-2 cursor-pointer"
                >
                  <PhoneCall className="w-4 h-4" /> Contact Support
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Frequently Asked Questions */}
          <Card className="rounded-[20px] border border-slate-200/80 dark:border-border bg-white dark:bg-card shadow-sm hover:shadow-md dark:shadow-none hover:border-[#0F75BC]/40 dark:hover:border-[#0F75BC]/60 hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group overflow-hidden relative">
            <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-[#0F75BC] to-[#18B6C8] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <CardContent className="p-7 flex flex-col h-full justify-between">
              <div>
                <div className="w-13 h-13 rounded-2xl bg-[#18B6C8]/10 dark:bg-[#18B6C8]/20 text-[#18B6C8] dark:text-[#2DD4BF] flex items-center justify-center mb-5 group-hover:scale-105 transition-transform duration-300">
                  <FileQuestion className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-foreground mb-2.5 group-hover:text-[#0F75BC] dark:group-hover:text-[#38BDF8] transition-colors">
                  Frequently Asked Questions
                </h3>
                <p className="text-slate-500 dark:text-muted-foreground text-sm leading-relaxed mb-4">
                  Review answers to common questions regarding donor eligibility, emergency timelines, and hospital blood safety.
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-border/60">
                <Button
                  variant="outline"
                  onClick={() => setShowInlineFaqs((prev) => !prev)}
                  className="w-full border-slate-200 dark:border-border text-slate-700 dark:text-slate-200 font-bold rounded-xl hover:bg-slate-50 dark:hover:bg-muted/50 transition-all duration-200 gap-2 cursor-pointer"
                >
                  <FileQuestion className="w-4 h-4 text-[#0F75BC] dark:text-[#38BDF8]" />
                  {showInlineFaqs ? "Hide FAQs" : "View FAQs"}
                  {showInlineFaqs ? <ChevronUp className="w-4 h-4 ml-auto text-slate-500 dark:text-slate-400" /> : <ChevronDown className="w-4 h-4 ml-auto text-slate-500 dark:text-slate-400" />}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Card 3: Report a Problem */}
          <Card className="rounded-[20px] border border-slate-200/80 dark:border-border bg-white dark:bg-card shadow-sm hover:shadow-md dark:shadow-none hover:border-[#0F75BC]/40 dark:hover:border-[#0F75BC]/60 hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between group overflow-hidden relative">
            <div className="absolute top-0 left-0 w-full h-[3px] bg-gradient-to-r from-[#0F75BC] to-[#18B6C8] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <CardContent className="p-7 flex flex-col h-full justify-between">
              <div>
                <div className="w-13 h-13 rounded-2xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-5 group-hover:scale-105 transition-transform duration-300">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-foreground mb-2.5 group-hover:text-[#0F75BC] dark:group-hover:text-[#38BDF8] transition-colors">
                  Report a Problem
                </h3>
                <p className="text-slate-500 dark:text-muted-foreground text-sm leading-relaxed mb-4">
                  Encountered an issue with an emergency request, hospital profile, or system feature? Let our technical team know.
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-border/60">
                <Button
                  variant="outline"
                  onClick={() => setIsReportOpen(true)}
                  className="w-full border-slate-200 dark:border-border text-slate-700 dark:text-slate-200 font-bold rounded-xl hover:bg-slate-50 dark:hover:bg-muted/50 transition-all duration-200 gap-2 cursor-pointer"
                >
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" /> Report Issue
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Inline Expandable FAQ Accordion */}
        {showInlineFaqs && (
          <div className="mt-8 bg-white dark:bg-card border border-slate-200 dark:border-border rounded-[20px] p-6 sm:p-8 shadow-sm transition-all duration-300 animate-in fade-in slide-in-from-top-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-border pb-4 mb-4">
              <div className="flex items-center gap-2.5">
                <FileQuestion className="w-5 h-5 text-[#0F75BC] dark:text-[#38BDF8]" />
                <h4 className="font-bold text-lg text-slate-900 dark:text-foreground">
                  Blood Bank FAQs & Answers
                </h4>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowInlineFaqs(false)}
                className="text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              >
                Close FAQs
              </Button>
            </div>

            <div className="space-y-3">
              {BLOOD_BANK_FAQS.map((faq, idx) => {
                const isOpen = expandedFaq === idx;
                return (
                  <div
                    key={idx}
                    className="border border-slate-200/70 dark:border-border/60 rounded-xl overflow-hidden bg-slate-50/50 dark:bg-muted/20"
                  >
                    <button
                      onClick={() => toggleFaq(idx)}
                      className="w-full p-4 text-left font-bold text-sm sm:text-base text-slate-800 dark:text-slate-100 flex items-center justify-between hover:text-[#0F75BC] dark:hover:text-[#38BDF8] transition-colors focus:outline-none"
                    >
                      <span>{faq.question}</span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-[#0F75BC] dark:text-[#38BDF8] shrink-0 ml-3" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0 ml-3" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 pt-1 border-t border-slate-100 dark:border-border/60 bg-white dark:bg-card">
                        <p className="text-sm text-slate-600 dark:text-muted-foreground leading-relaxed">
                          {faq.answer}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ─── Contact Support Dialog ────────────────────────────────────────── */}
      <Dialog open={isContactOpen} onOpenChange={setIsContactOpen}>
        <DialogContent className="max-w-lg bg-white dark:bg-card rounded-[22px] border border-slate-200 dark:border-border shadow-2xl p-6 sm:p-8 text-foreground">
          <DialogHeader className="text-left space-y-1.5 pb-3 border-b border-slate-100 dark:border-border">
            <DialogTitle className="text-2xl font-bold text-slate-900 dark:text-foreground flex items-center gap-2.5">
              <Headphones className="w-6 h-6 text-[#0F75BC] dark:text-[#38BDF8]" />
              MediFind Blood Bank Support
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-500 dark:text-muted-foreground font-medium">
              Get in touch with our emergency response and blood bank assistance desk.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-4">
            {/* Quick Contact Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href="tel:18006334346"
                className="p-4 rounded-xl bg-blue-50/70 dark:bg-muted/30 border border-blue-100 dark:border-border flex flex-col gap-1 hover:bg-blue-100/50 dark:hover:bg-muted/50 transition-colors group cursor-pointer"
              >
                <div className="flex items-center justify-between text-[#0F75BC] dark:text-[#38BDF8]">
                  <PhoneCall className="w-4 h-4" />
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-[#0F75BC]/10 dark:bg-[#0F75BC]/20 px-2 py-0.5 rounded-full">
                    24/7 Toll-Free
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-500 dark:text-muted-foreground mt-1">Emergency Hotline</p>
                <p className="font-bold text-slate-900 dark:text-foreground text-base group-hover:text-[#0F75BC] dark:group-hover:text-[#38BDF8] transition-colors">
                  1-800-MEDIFIND
                </p>
              </a>

              <a
                href="mailto:support@medifind.com?subject=MediFind%20Blood%20Bank%20Inquiry"
                className="p-4 rounded-xl bg-teal-50/70 dark:bg-muted/30 border border-teal-100 dark:border-border flex flex-col gap-1 hover:bg-teal-100/50 dark:hover:bg-muted/50 transition-colors group cursor-pointer"
              >
                <div className="flex items-center justify-between text-[#18B6C8] dark:text-[#2DD4BF]">
                  <Mail className="w-4 h-4" />
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-[#18B6C8]/10 dark:bg-[#18B6C8]/20 px-2 py-0.5 rounded-full">
                    Fast Reply
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-500 dark:text-muted-foreground mt-1">Email Desk</p>
                <p className="font-bold text-slate-900 dark:text-foreground text-sm group-hover:text-[#18B6C8] dark:group-hover:text-[#2DD4BF] transition-colors truncate">
                  support@medifind.com
                </p>
              </a>
            </div>

            {/* Quick Support Message Form */}
            {contactSuccess ? (
              <div className="p-5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
                <p className="font-bold text-emerald-800 dark:text-emerald-300 text-sm">
                  Support message sent!
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-400">
                  Our coordination desk has received your note and will follow up shortly.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setContactSuccess(false)}
                  className="mt-2 text-xs border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300"
                >
                  Send another inquiry
                </Button>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="space-y-3 pt-2">
                <p className="text-xs font-bold text-slate-500 dark:text-muted-foreground uppercase tracking-wider">
                  Send Direct Inquiry
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <Input
                    placeholder="Your Name (optional)"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="rounded-xl text-xs h-9 bg-background border-input text-foreground placeholder:text-muted-foreground"
                  />
                  <Input
                    type="email"
                    placeholder="Your Email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="rounded-xl text-xs h-9 bg-background border-input text-foreground placeholder:text-muted-foreground"
                  />
                </div>
                <textarea
                  rows={3}
                  placeholder="How can we assist with blood donation or coordination?"
                  value={contactMsg}
                  onChange={(e) => setContactMsg(e.target.value)}
                  className="w-full rounded-xl border border-input bg-background text-foreground p-2.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none placeholder:text-muted-foreground"
                  required
                />
                <Button
                  type="submit"
                  disabled={contactSubmitting}
                  className="w-full bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold rounded-xl text-xs h-9"
                >
                  {contactSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> Sending...
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5 mr-1.5" /> Send Message
                    </>
                  )}
                </Button>
              </form>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ─── Report a Problem Dialog ───────────────────────────────────────── */}
      <Dialog open={isReportOpen} onOpenChange={setIsReportOpen}>
        <DialogContent className="max-w-lg bg-white dark:bg-card rounded-[22px] border border-slate-200 dark:border-border shadow-2xl p-6 sm:p-8 text-foreground">
          <DialogHeader className="text-left space-y-1.5 pb-3 border-b border-slate-100 dark:border-border">
            <DialogTitle className="text-2xl font-bold text-slate-900 dark:text-foreground flex items-center gap-2.5">
              <AlertCircle className="w-6 h-6 text-amber-600 dark:text-amber-400" />
              Report a Problem
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-500 dark:text-muted-foreground font-medium">
              Submit an issue regarding blood requests, hospital listings, or technical performance.
            </DialogDescription>
          </DialogHeader>

          {reportSuccess ? (
            <div className="py-8 text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 dark:text-emerald-400 mx-auto animate-in zoom-in-75 duration-300" />
              <h4 className="text-lg font-bold text-slate-900 dark:text-foreground">
                Report Submitted Successfully
              </h4>
              <p className="text-xs text-slate-500 dark:text-muted-foreground max-w-sm mx-auto leading-relaxed">
                Thank you for notifying us. Our technical and hospital coordination team will review the issue promptly.
              </p>
              <Button
                variant="outline"
                onClick={() => {
                  setReportSuccess(false);
                  setIsReportOpen(false);
                }}
                className="mt-4 rounded-xl font-semibold text-xs border-slate-200 dark:border-border text-slate-700 dark:text-slate-200"
              >
                Close Window
              </Button>
            </div>
          ) : (
            <form onSubmit={handleReportSubmit} className="space-y-4 pt-3">
              {reportError && (
                <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{reportError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Issue Category
                </label>
                <select
                  value={reportCategory}
                  onChange={(e) => setReportCategory(e.target.value)}
                  className="w-full rounded-xl border border-input bg-background text-foreground px-3 py-2 text-xs shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="Hospital Data Discrepancy" className="bg-background text-foreground">Hospital Data / Inventory Discrepancy</option>
                  <option value="Emergency Request Delay" className="bg-background text-foreground">Emergency Request Delay or Notification Issue</option>
                  <option value="Donor Portal Glitch" className="bg-background text-foreground">Donor Account / Registration Problem</option>
                  <option value="Technical Glitch" className="bg-background text-foreground">Technical Glitch / System Bug</option>
                  <option value="General Blood Bank Inquiry" className="bg-background text-foreground">Other Blood Bank Issue</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Your Name <span className="text-muted-foreground font-normal">(optional)</span>
                  </label>
                  <Input
                    placeholder="Enter name"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    className="rounded-xl text-xs h-9 bg-background border-input text-foreground placeholder:text-muted-foreground"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Your Email <span className="text-muted-foreground font-normal">(optional)</span>
                  </label>
                  <Input
                    type="email"
                    placeholder="Enter email"
                    value={reporterEmail}
                    onChange={(e) => setReporterEmail(e.target.value)}
                    className="rounded-xl text-xs h-9 bg-background border-input text-foreground placeholder:text-muted-foreground"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Description of Issue <span className="text-destructive">*</span>
                </label>
                <textarea
                  rows={4}
                  placeholder="Please describe what happened, hospital or request ID if applicable..."
                  value={reportDescription}
                  onChange={(e) => setReportDescription(e.target.value)}
                  className="w-full rounded-xl border border-input bg-background text-foreground p-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y placeholder:text-muted-foreground"
                  required
                />
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsReportOpen(false)}
                  className="w-1/3 rounded-xl text-xs h-9 border-slate-200 dark:border-border text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmittingReport}
                  className="w-2/3 bg-[#0F75BC] hover:bg-[#0F75BC]/90 text-white font-bold rounded-xl text-xs h-9"
                >
                  {isSubmittingReport ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> Submitting...
                    </>
                  ) : (
                    "Submit Report"
                  )}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
