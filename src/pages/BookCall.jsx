import { useCallback, useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import Navbar from "../components/shared/Navbar";
import Footer from "../components/shared/Footer";
import { trackEvent } from "../utils/clarity";
import { useCurrency } from "../context/CurrencyContext";
import {
  RiTimeLine,
  RiCheckLine,
  RiArrowRightUpLine,
  RiSparklingLine,
  RiCloseLine,
  RiLockLine,
  RiLoader4Line,
  RiErrorWarningLine,
} from "react-icons/ri";

const FREE_CALL_POINTS = [
  "30-minute focused introduction with a senior strategist",
  "Quick alignment on your goals, timeline, and scope",
  "Honest guidance on whether we are the right fit",
  "Zero obligation or sales pressure",
];

const PAID_CALL_POINTS = [
  "Full 75-minute deep-dive brand & strategy advisory session",
  "Live audit of your current positioning, identity, or digital presence",
  "Actionable next steps you can execute immediately",
  "Concise written direction memo delivered after the call",
];

const FREE_CALL_URL = "https://koalendar.com/e/free-30-minute-strategy-call";

const BookCall = () => {
  const containerRef = useRef(null);
  const headlineRef = useRef(null);
  const cardsRef = useRef(null);
  const { currency, currencies, getPrice } = useCurrency();
  const activeCurrency = currencies.find((c) => c.code === currency) || currencies[0];
  const clarityPrice = getPrice("Brand Clarity Session");
  const settlesInUsd = currency !== "NGN" && currency !== "USD";

  const [nigeriaTime, setNigeriaTime] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  const [paymentStatus, setPaymentStatus] = useState("idle"); // idle | verifying | paid | pending | cancelled | failed
  const [paymentRef, setPaymentRef] = useState("");
  const [verifiedBooking, setVerifiedBooking] = useState(null);
  const [verifyError, setVerifyError] = useState("");

  const verifyPaymentReference = useCallback(async (ref) => {
    if (!ref) return;
    setPaymentStatus("verifying");
    setVerifyError("");
    try {
      const res = await fetch(
        `/api/payments/verify?ref=${encodeURIComponent(ref)}`,
        { cache: "no-store" }
      );
      const data = await res.json();

      if (!res.ok) {
        setPaymentStatus("failed");
        setVerifyError(data?.error || "Could not verify payment reference.");
        return;
      }

      if (data.paid && data.bookingUrl) {
        setPaymentStatus("paid");
        setVerifiedBooking(data);
        trackEvent("clarity_payment_verified");
      } else if (data.status === "Failed") {
        setPaymentStatus("failed");
        setVerifyError("This payment was not completed. Please try again.");
      } else {
        setPaymentStatus("pending");
      }
    } catch {
      setPaymentStatus("pending");
      setVerifyError("Network error while verifying payment. Please re-check.");
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;

    const handleReturnParams = async () => {
      await Promise.resolve();
      if (cancelled) return;

      const params = new URLSearchParams(window.location.search);
      const status = params.get("status");
      const ref = params.get("ref") || "";

      if (ref) setPaymentRef(ref);

      if (status === "cancelled") {
        setPaymentStatus("cancelled");
      } else if (status === "success" && ref) {
        await verifyPaymentReference(ref);
      }
    };

    handleReturnParams();
    return () => {
      cancelled = true;
    };
  }, [verifyPaymentReference]);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const options = {
        timeZone: "Africa/Lagos",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      };
      setNigeriaTime(new Intl.DateTimeFormat([], options).format(now));
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        headlineRef.current,
        { y: 36, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.85, ease: "power3.out" },
      );
      gsap.fromTo(
        ".call-tier-card",
        { y: 32, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.8,
          stagger: 0.12,
          ease: "power3.out",
          delay: 0.15,
        },
      );
    }, containerRef);

    return () => ctx.revert();
  }, []);

  const handleOpenCheckoutModal = () => {
    trackEvent("clarity_session_selected");
    setFormError("");
    setIsModalOpen(true);
  };

  const handleCheckoutSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName || !trimmedEmail) {
      setFormError("Please enter your full name and email address.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/payments/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          currency,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data?.checkoutUrl) {
        setFormError(data?.error || "Unable to start checkout. Please try again.");
        setIsSubmitting(false);
        return;
      }

      trackEvent("clarity_checkout_started");
      window.location.href = data.checkoutUrl;
    } catch {
      setFormError("Network error while connecting to payment gateway.");
      setIsSubmitting(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className="bg-paper min-h-screen text-ink font-body"
    >
      <Navbar />

      <main className="pt-28 md:pt-36 pb-20 md:pb-28">
        {/* ── Top Header Deck ── */}
        <div
          ref={headlineRef}
          className="px-6 md:px-14 max-w-350 mx-auto pb-12"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3">
              <span className="label text-slate text-[11px] tracking-[0.14em]">
                § BOOK A CALL
              </span>
              <span className="text-line text-xs">/</span>
              <span className="label text-ink text-[11px] font-semibold">
                DISCOVERY &amp; CLARITY
              </span>
            </div>

            <div className="flex items-center gap-2 label text-slate text-[11px]">
              <RiTimeLine className="text-signal-red w-3.5 h-3.5" />
              <span>NIGERIA WAT (UTC+1):</span>
              <span className="text-ink font-semibold">
                {nigeriaTime || "12:00:00"}
              </span>
            </div>
          </div>

          <h1 className="font-display font-extrabold text-ink text-[clamp(40px,6vw,88px)] leading-[0.92] tracking-tight uppercase m-0 max-w-260">
            CHOOSE HOW YOU <br />
            <span className="text-deep-red">WANT TO TALK.</span>
            <span className="text-signal-red ml-2 inline-block">●</span>
          </h1>

          <p className="text-slate text-sm md:text-base leading-relaxed max-w-180 mt-6 font-normal">
            Whether you need a quick 30-minute chemistry check or a full
            75-minute strategic clarity session, pick the format that fits
            where your brand is right now.
          </p>

          {paymentStatus !== "idle" && (
            <div
              className={`mt-8 border-2 p-6 md:p-8 ${
                paymentStatus === "paid"
                  ? "bg-ink text-paper border-ink"
                  : paymentStatus === "failed" || paymentStatus === "cancelled"
                    ? "bg-white text-ink border-deep-red"
                    : "bg-white text-ink border-ink"
              }`}
            >
              {paymentStatus === "verifying" && (
                <div className="flex items-center gap-3">
                  <RiLoader4Line className="w-5 h-5 text-signal-red animate-spin shrink-0" />
                  <div>
                    <p className="font-display font-bold uppercase text-sm m-0">
                      Confirming your payment...
                    </p>
                    <p className="text-slate text-xs mt-1 m-0">
                      Reference: {paymentRef}
                    </p>
                  </div>
                </div>
              )}

              {paymentStatus === "paid" && verifiedBooking?.bookingUrl && (
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div>
                    <span className="label text-signal-red text-[11px] font-bold tracking-[0.14em]">
                      PAYMENT VERIFIED · {verifiedBooking.reference}
                    </span>
                    <h2 className="font-display font-extrabold text-2xl md:text-3xl uppercase mt-2 mb-1">
                      You&apos;re cleared to book your 75-Min Session.
                    </h2>
                    <p className="text-paper/75 text-sm m-0">
                      Please use the same email ({verifiedBooking.customer?.email || "from checkout"}) when selecting your slot on the calendar.
                    </p>
                  </div>
                  <a
                    href={verifiedBooking.bookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-between gap-4 px-6 py-4 bg-signal-red text-ink font-display text-xs font-extrabold uppercase tracking-wider hover:bg-white transition-all duration-200 no-underline shrink-0"
                  >
                    <span>Open 75-Min Calendar</span>
                    <RiArrowRightUpLine className="w-4 h-4" />
                  </a>
                </div>
              )}

              {paymentStatus === "pending" && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <RiTimeLine className="w-5 h-5 text-signal-red shrink-0 mt-0.5" />
                    <div>
                      <p className="font-display font-bold uppercase text-sm m-0">
                        Payment is still processing
                      </p>
                      <p className="text-slate text-xs mt-1 m-0">
                        {verifyError ||
                          `Reference ${paymentRef} hasn't settled yet. If you just paid, wait a few seconds and re-check.`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => verifyPaymentReference(paymentRef)}
                    className="px-5 py-3 bg-ink text-paper font-display text-xs font-extrabold uppercase tracking-wider hover:bg-signal-red hover:text-ink transition-all duration-200 cursor-pointer shrink-0"
                  >
                    Re-check Status
                  </button>
                </div>
              )}

              {(paymentStatus === "cancelled" || paymentStatus === "failed") && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <RiErrorWarningLine className="w-5 h-5 text-deep-red shrink-0 mt-0.5" />
                    <div>
                      <p className="font-display font-bold uppercase text-sm m-0">
                        {paymentStatus === "cancelled"
                          ? "Checkout was cancelled"
                          : "Payment not completed"}
                      </p>
                      <p className="text-slate text-xs mt-1 m-0">
                        {verifyError ||
                          "No charge was completed. You can restart checkout whenever you're ready."}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenCheckoutModal}
                    className="px-5 py-3 bg-signal-red text-ink font-display text-xs font-extrabold uppercase tracking-wider hover:bg-ink hover:text-paper transition-all duration-200 cursor-pointer shrink-0"
                  >
                    Try Again
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Two Call Sections Grid ── */}
        <section
          ref={cardsRef}
          className="px-6 md:px-14 max-w-350 mx-auto"
        >
          <div className="flex justify-between items-center gap-5 pt-3 pb-2 border-t border-ink mb-8 md:mb-10">
            <span className="flex items-center gap-2 text-[10px] md:text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink select-none">
              § CALL FORMATS / 01 &amp; 02
            </span>
            <span className="flex items-center gap-2 text-[10px] md:text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink select-none">
              SENIOR-LED SESSIONS
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
            {/* ── Section 1: 30-Min Free Call ── */}
            <div className="call-tier-card bg-white border-2 border-ink p-8 md:p-10 flex flex-col justify-between shadow-sm">
              <div>
                <div className="flex items-center justify-between gap-4 pb-5 border-b border-line mb-6">
                  <span className="label text-slate text-[11px] font-bold tracking-[0.14em]">
                    01 / INTRODUCTORY
                  </span>
                  <span className="inline-flex items-center px-3 py-1 bg-paper border border-line text-ink text-[11px] font-bold uppercase tracking-wider">
                    30 MINUTES
                  </span>
                </div>

                <h2 className="font-display font-extrabold text-ink text-[clamp(28px,3.2vw,42px)] leading-[0.98] uppercase tracking-tight m-0">
                  30-Min Free Discovery Call
                </h2>

                <div className="mt-4 flex items-baseline gap-3">
                  <span className="font-display font-extrabold text-2xl md:text-3xl text-ink">
                    Free
                  </span>
                  <span className="text-slate text-xs uppercase tracking-wider font-semibold">
                    / {activeCurrency.symbol}0 · No commitment
                  </span>
                </div>

                <p className="text-slate text-sm md:text-base leading-relaxed mt-4 mb-6">
                  Best if you have a defined project in mind and want to see if
                  Deezaina is the right studio to execute it.
                </p>

                <ul className="space-y-3 mb-8 list-none p-0 m-0">
                  {FREE_CALL_POINTS.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-3 text-sm text-ink"
                    >
                      <RiCheckLine className="w-4 h-4 text-signal-red shrink-0 mt-0.5" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6 border-t border-line">
                <a
                  href={FREE_CALL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent("free_call_selected")}
                  className="w-full inline-flex items-center justify-between gap-4 px-6 py-4 bg-ink text-paper font-display text-xs font-extrabold uppercase tracking-wider hover:bg-signal-red hover:text-ink transition-all duration-200 no-underline cursor-pointer"
                >
                  <span>Book 30-Min Free Call</span>
                  <RiArrowRightUpLine className="w-4 h-4" />
                </a>
              </div>
            </div>

            {/* ── Section 2: Full Call (75 Minutes) ── */}
            <div className="call-tier-card bg-ink text-paper border-2 border-ink p-8 md:p-10 flex flex-col justify-between shadow-xl">
              <div>
                <div className="flex items-center justify-between gap-4 pb-5 border-b border-white/15 mb-6">
                  <span className="label text-signal-red text-[11px] font-bold tracking-[0.14em] flex items-center gap-1.5">
                    <RiSparklingLine className="w-3.5 h-3.5" />
                    02 / DEEP-DIVE ADVISORY
                  </span>
                  <span className="inline-flex items-center px-3 py-1 bg-white/10 border border-white/20 text-paper text-[11px] font-bold uppercase tracking-wider">
                    75 MINUTES
                  </span>
                </div>

                <h2 className="font-display font-extrabold text-paper text-[clamp(28px,3.2vw,42px)] leading-[0.98] uppercase tracking-tight m-0">
                  Full Brand Clarity Session
                </h2>

                <div className="mt-4 flex items-baseline gap-3">
                  <span className="font-display font-extrabold text-2xl md:text-3xl text-signal-red">
                    {clarityPrice}
                  </span>
                  <span className="text-paper/60 text-xs uppercase tracking-wider font-semibold">
                    / Full working session + memo
                  </span>
                </div>

                <p className="text-paper/75 text-sm md:text-base leading-relaxed mt-4 mb-6">
                  Best if you need real strategic answers right now, before
                  committing to a full rebrand, website, or retainer.
                </p>

                <ul className="space-y-3 mb-8 list-none p-0 m-0">
                  {PAID_CALL_POINTS.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-3 text-sm text-paper/90"
                    >
                      <RiCheckLine className="w-4 h-4 text-signal-red shrink-0 mt-0.5" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6 border-t border-white/15">
                {paymentStatus === "paid" && verifiedBooking?.bookingUrl ? (
                  <a
                    href={verifiedBooking.bookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-between gap-4 px-6 py-4 bg-signal-red text-ink font-display text-xs font-extrabold uppercase tracking-wider hover:bg-white hover:text-ink transition-all duration-200 no-underline cursor-pointer"
                  >
                    <span>Open 75-Min Calendar</span>
                    <RiArrowRightUpLine className="w-4 h-4" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={handleOpenCheckoutModal}
                    className="w-full inline-flex items-center justify-between gap-4 px-6 py-4 bg-signal-red text-ink font-display text-xs font-extrabold uppercase tracking-wider hover:bg-white hover:text-ink transition-all duration-200 cursor-pointer"
                  >
                    <span>Pay &amp; Book 75-Min Call ({clarityPrice})</span>
                    <RiArrowRightUpLine className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ── Pre-Payment Details Modal ── */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/75 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clarity-checkout-title"
        >
          <div className="bg-paper text-ink border-2 border-ink w-full max-w-lg p-6 md:p-8 shadow-2xl relative">
            <button
              type="button"
              onClick={() => !isSubmitting && setIsModalOpen(false)}
              aria-label="Close modal"
              className="absolute top-5 right-5 text-ink hover:text-signal-red transition-colors cursor-pointer bg-transparent border-0 p-1"
            >
              <RiCloseLine className="w-6 h-6" />
            </button>

            <div className="flex items-center gap-2 label text-signal-red text-[11px] font-bold tracking-[0.14em] mb-2">
              <RiLockLine className="w-3.5 h-3.5" />
              <span>STEP 1 OF 2 · SECURE CHECKOUT</span>
            </div>

            <h2
              id="clarity-checkout-title"
              className="font-display font-extrabold text-2xl md:text-3xl uppercase tracking-tight m-0"
            >
              Brand Clarity Session
            </h2>
            <p className="text-slate text-sm mt-2 mb-6">
              Enter your name and email to proceed to Tsara checkout ({clarityPrice}). Once payment succeeds, you&apos;ll unlock the 75-minute calendar.
            </p>

            {settlesInUsd && (
              <p className="text-xs bg-white border border-line px-3 py-2 text-slate mb-5">
                Note: Displayed in {currency} ({clarityPrice}). Checkout settles in USD ($50) via Tsara.
              </p>
            )}

            <form onSubmit={handleCheckoutSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="clarity-name"
                  className="block label text-[11px] font-bold uppercase tracking-wider text-ink mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="clarity-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ada Lovelace"
                  className="w-full bg-white border border-ink px-4 py-3 text-sm text-ink focus:outline-none focus:border-signal-red"
                />
              </div>

              <div>
                <label
                  htmlFor="clarity-email"
                  className="block label text-[11px] font-bold uppercase tracking-wider text-ink mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="clarity-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ada@company.com"
                  className="w-full bg-white border border-ink px-4 py-3 text-sm text-ink focus:outline-none focus:border-signal-red"
                />
              </div>

              {formError && (
                <p className="text-deep-red text-xs font-semibold m-0">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-between gap-4 px-6 py-4 bg-ink text-paper font-display text-xs font-extrabold uppercase tracking-wider hover:bg-signal-red hover:text-ink transition-all duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-2"
              >
                <span>
                  {isSubmitting
                    ? "Redirecting to Tsara..."
                    : `Continue to Payment (${settlesInUsd ? "$50" : clarityPrice})`}
                </span>
                {isSubmitting ? (
                  <RiLoader4Line className="w-4 h-4 animate-spin" />
                ) : (
                  <RiArrowRightUpLine className="w-4 h-4" />
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
};

export default BookCall;
