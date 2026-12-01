import { useState } from "react";
import { Star, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { submitFeedback } from "@/lib/feedback.functions";

// ─── Constants ────────────────────────────────────────────────────────────────
const CATEGORIES = [
  "Disease & Condition Matching",
  "Symptoms & Body Part Search",
  "Medical Report AI Analysis",
  "Hospital Specialization & Ranking",
  "City, State & Nearby Hospital Search",
  "AI Hospital Recommendations",
  "Hospital Finder Suggestions",
  "General Experience & Feedback",
];

const QUICK_TAGS = [
  "Accurate disease & condition matching",
  "Helpful symptom & body part search",
  "Precise medical report AI analysis",
  "Comprehensive hospital specializations",
  "Fast nearby hospital suggestions",
  "Accurate city and state filtering",
  "Intelligent AI hospital recommendations",
  "Easy to find suitable hospitals",
];

const RATING_LABELS: Record<number, string> = {
  1: "Poor",
  2: "Fair",
  3: "Good",
  4: "Very Good",
  5: "Excellent",
};

// ─── StarRating sub-component ─────────────────────────────────────────────────
function StarRating({ rating, onRate }: { rating: number; onRate: (r: number) => void }) {
  const [hovered, setHovered] = useState(0);
  const active = hovered || rating;

  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`Rate ${n} out of 5`}
          className="focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
          onMouseEnter={() => setHovered(n)}
          onMouseLeave={() => setHovered(0)}
          onClick={() => onRate(n)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onRate(n);
            }
          }}
        >
          <Star
            className={`h-7 w-7 transition-colors ${
              n <= active ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"
            }`}
          />
        </button>
      ))}
      {active > 0 && (
        <span className="ml-2 text-sm font-medium text-muted-foreground">
          {RATING_LABELS[active]}
        </span>
      )}
    </div>
  );
}

// ─── Main FeedbackSection component ──────────────────────────────────────────
export function FeedbackSection() {
  // Form state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState("");
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [featureIdea, setFeatureIdea] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  // UI state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<"idle" | "success" | "error">("idle");

  // Validation errors
  const [emailError, setEmailError] = useState("");
  const [messageError, setMessageError] = useState("");

  // ── Helpers ────────────────────────────────────────────────────────────────
  const validateEmail = (val: string) => {
    if (!val) {
      setEmailError("");
      return true;
    }
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
    setEmailError(ok ? "" : "Please enter a valid email address.");
    return ok;
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const resetForm = () => {
    setName("");
    setEmail("");
    setCategory("");
    setRating(0);
    setMessage("");
    setFeatureIdea("");
    setSelectedTags([]);
    setEmailError("");
    setMessageError("");
  };

  // ── Submit ─────────────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    // Validate
    let valid = true;

    if (email && !validateEmail(email)) valid = false;

    if (message.trim().length < 10) {
      setMessageError("Feedback must be at least 10 characters.");
      valid = false;
    } else {
      setMessageError("");
    }

    if (!valid) return;

    setIsSubmitting(true);
    setSubmitStatus("idle");

    try {
      const result = await submitFeedback({
        data: {
          name,
          email,
          category,
          rating,
          message: message.trim(),
          featureIdea: featureIdea.trim(),
          selectedTags,
        },
      });

      if (result.success) {
        setSubmitStatus("success");
        resetForm();
      } else {
        setSubmitStatus("error");
      }
    } catch (err) {
      console.error("[FeedbackSection] Submission error:", err);
      setSubmitStatus("error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Success state ──────────────────────────────────────────────────────────
  if (submitStatus === "success") {
    return (
      <section className="mx-auto max-w-3xl px-6 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Share Your Feedback</h2>
          <div className="mt-6 h-1 w-20 bg-primary mx-auto rounded-full" />
        </div>
        <Card className="shadow-sm border-muted bg-card">
          <CardContent className="p-10 flex flex-col items-center gap-4 text-center">
            <CheckCircle2 className="h-14 w-14 text-green-500" />
            <h3 className="text-xl font-bold">Thank you for your feedback!</h3>
            <p className="text-muted-foreground max-w-md">
              Your feedback helps us improve MediFind hospital recommendations and specialist discovery.
            </p>
            <Button variant="outline" className="mt-4" onClick={() => setSubmitStatus("idle")}>
              Submit another response
            </Button>
          </CardContent>
        </Card>
      </section>
    );
  }

  // ─── Form ───────────────────────────────────────────────────────────────────
  return (
    <section className="bg-muted/20">
      <div className="mx-auto max-w-3xl px-6 py-20">
        {/* Heading */}
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Share Your Feedback</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Help us improve MediFind by sharing your experience on finding hospitals by disease, symptoms, body part, medical reports, or location.
          </p>
          <div className="mt-6 h-1 w-20 bg-primary mx-auto rounded-full" />
        </div>

        <Card className="shadow-sm border-muted bg-card">
          <CardContent className="p-8">
            <form onSubmit={handleSubmit} noValidate className="space-y-6">
              {/* Error banner */}
              {submitStatus === "error" && (
                <div className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  We couldn't submit your feedback right now. Please try again.
                </div>
              )}

              {/* Row: Name + Email */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="fb-name" className="text-sm font-medium">
                    Your Name <span className="text-muted-foreground font-normal">(optional)</span>
                  </label>
                  <Input
                    id="fb-name"
                    type="text"
                    placeholder="Enter your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={100}
                    className="rounded-xl"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="fb-email" className="text-sm font-medium">
                    Email Address{" "}
                    <span className="text-muted-foreground font-normal">(optional)</span>
                  </label>
                  <Input
                    id="fb-email"
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (emailError) validateEmail(e.target.value);
                    }}
                    onBlur={() => validateEmail(email)}
                    maxLength={200}
                    className={`rounded-xl ${emailError ? "border-destructive focus-visible:ring-destructive" : ""}`}
                    aria-describedby={emailError ? "fb-email-error" : undefined}
                    aria-invalid={!!emailError}
                  />
                  {emailError && (
                    <p id="fb-email-error" className="text-xs text-destructive">
                      {emailError}
                    </p>
                  )}
                </div>
              </div>

              {/* Feedback Category */}
              <div className="space-y-1.5">
                <label htmlFor="fb-category" className="text-sm font-medium">
                  Feedback Category
                </label>
                <select
                  id="fb-category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    if (e.target.value !== "Feature Request") setFeatureIdea("");
                  }}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="" disabled>
                    Select feedback category
                  </option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Feature Idea — only when Feature Request is selected */}
              {category === "Feature Request" && (
                <div className="space-y-1.5">
                  <label htmlFor="fb-feature-idea" className="text-sm font-medium">
                    Feature Idea
                  </label>
                  <Input
                    id="fb-feature-idea"
                    type="text"
                    placeholder="Describe hospital finder features or search improvements you'd like to see"
                    value={featureIdea}
                    onChange={(e) => setFeatureIdea(e.target.value)}
                    maxLength={2000}
                    className="rounded-xl"
                  />
                </div>
              )}

              {/* Star Rating */}
              <div className="space-y-2">
                <p className="text-sm font-medium" id="fb-rating-label">
                  Your Rating
                </p>
                <StarRating rating={rating} onRate={setRating} />
              </div>

              {/* Quick-feedback chips */}
              <div className="space-y-2">
                <p className="text-sm font-medium">Quick Feedback</p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_TAGS.map((tag) => {
                    const selected = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleTag(tag)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary
                          ${
                            selected
                              ? "bg-primary text-primary-foreground border-primary"
                              : "bg-background text-foreground border-input hover:bg-muted"
                          }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Feedback Message */}
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between">
                  <label htmlFor="fb-message" className="text-sm font-medium">
                    Your Feedback <span className="text-destructive">*</span>
                  </label>
                  <span className="text-xs text-muted-foreground">{message.length} / 5000</span>
                </div>
                <textarea
                  id="fb-message"
                  placeholder="Tell us about your experience finding hospitals by disease, symptoms, body part, medical reports, or location..."
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (messageError && e.target.value.trim().length >= 10) {
                      setMessageError("");
                    }
                  }}
                  maxLength={5000}
                  rows={5}
                  aria-describedby={messageError ? "fb-message-error" : undefined}
                  aria-invalid={!!messageError}
                  aria-required="true"
                  className={`w-full rounded-xl border border-input bg-background px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y
                    ${messageError ? "border-destructive focus-visible:ring-destructive" : ""}`}
                />
                {messageError && (
                  <p id="fb-message-error" className="text-xs text-destructive">
                    {messageError}
                  </p>
                )}
              </div>

              {/* Submit */}
              <Button
                type="submit"
                size="lg"
                disabled={isSubmitting}
                className="w-full rounded-xl font-semibold"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting…
                  </>
                ) : (
                  "Submit Feedback"
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
