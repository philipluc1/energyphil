"use client";
import type React from "react";

import Icon from "./Icon";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { supabase } from "@/lib/supabaseClient";
import type { ExtractedBill } from "@/lib/billExtraction";
import styles from "./Comparator.module.css";
import snap from "./snap.module.css";

const MAX_DIMENSION = 1600;
/** Photos of one bill read together (page 1, page 2…); matches the server. */
export const MAX_BILL_PAGES = 3;
const JPEG_QUALITY = 0.85;

// Phones can hand us 4000px, multi-megabyte photos. Resizing in the browser
// before upload keeps the request small/fast and keeps the API cost per scan
// down — the model doesn't read numbers any better from a bigger image past
// this point.
async function resizeImage(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);
    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
    return blob ?? file;
  } catch {
    return file;
  }
}

type Status = "idle" | "reading" | "error" | "needEmail";

// The free photo allowance (1 Nov 2026): a random ID for this browser, and the
// email a visitor gave for more free reads. Both stay on this device.
const DEVICE_KEY = "utilo.device";
export const FREE_EMAIL_KEY = "utilo.freeEmail";
function deviceId(): string {
  try {
    let id = window.localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      window.localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}
function savedEmail(): string {
  try { return window.localStorage.getItem(FREE_EMAIL_KEY) ?? ""; } catch { return ""; }
}
type Access = "checking" | "member" | "locked";

// Shown one after another while the bill is being read (it takes a few
// seconds), so the wait feels like progress rather than a frozen button.
const READING_STEPS = ["Finding your usage…", "Reading the rates you pay…", "Working out your network…", "Almost there…"];

export default function BillPhotoUpload({
  onApply,
  variant = "card",
  fuel = "electricity",
  priorPages = [],
  stripTitle,
  stripSub,
  children,
  highlight,
  business = false,
}: {
  /** Hero only (21 Dec 2026): a business check, so the big panel says "business bill". */
  business?: boolean;
  /** Hero only: a line under the points (the savings on today's prices). */
  highlight?: React.ReactNode;
  /** Hero only: other ways in (no bill, type it in), shown inside the card under the photo buttons. */
  children?: React.ReactNode;
  /** The read, and the photos it came from (none for a PDF), so a page can be added later. */
  onApply: (bill: ExtractedBill, pages: Blob[]) => void;
  /** "hero": the big, main way into the check. "card": the smaller reminder elsewhere.
   *  "addPage": one more page of a bill already read; re-reads all pages together. */
  variant?: "hero" | "strip" | "card" | "addPage";
  /** Gas wording for the big panel and the strip; electricity by default. */
  fuel?: "electricity" | "gas";
  /** Pages already read (photos), sent again with the new one so the bill is read as a whole. */
  priorPages?: Blob[];
  /** The strip's own wording, when it isn't sitting above the questions (e.g. on the results). */
  stripTitle?: string;
  stripSub?: string;
}) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [access, setAccess] = useState<Access>("checking");
  const [readingStep, setReadingStep] = useState(0);
  // Over the free allowance: the pages waiting to be read once they add an email, and whether to point at Plus.
  const [pending, setPending] = useState<File[] | null>(null);
  const [gateEmail, setGateEmail] = useState("");
  const [quota, setQuota] = useState(false);

  useEffect(() => {
    if (status !== "reading") return;
    const t = setInterval(() => setReadingStep((n) => Math.min(n + 1, READING_STEPS.length - 1)), 2200);
    return () => clearInterval(t);
  }, [status]);

  // UI hint only — the server re-checks membership on every upload.
  useEffect(() => {
    if (!supabase) {
      Promise.resolve().then(() => setAccess("locked"));
      return;
    }
    let cancelled = false;
    supabase.auth.getSession().then(async ({ data }) => {
      const email = data.session?.user?.email;
      if (!email) return !cancelled && setAccess("locked");
      const res = await fetch("/api/member-status", {
        headers: { authorization: `Bearer ${data.session?.access_token}` },
      }).catch(() => null);
      const body = res ? await res.json().catch(() => null) : null;
      if (!cancelled) setAccess(body?.member ? "member" : "locked");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleFiles(list: File[], emailOverride?: string) {
    setStatus("reading");
    setReadingStep(0);
    setErrorMsg("");
    setQuota(false);

    try {
      // PDFs go to the server as-is (the browser's canvas-based resize only
      // works on images) — they're sent to Claude as a document, not an
      // image, so there's no size benefit to resizing anyway. Photos are
      // pages: any already read go again with the new ones, so the model
      // reads the bill as a whole.
      const pdf = list.find((f) => f.type === "application/pdf");
      let pages: Blob[];
      if (pdf) {
        if (priorPages.length) {
          setStatus("error");
          setErrorMsg("Add the next page as a photo, or upload the whole bill as one PDF from the start.");
          return;
        }
        pages = [pdf];
      } else {
        const fresh = await Promise.all(list.filter((f) => f.type.startsWith("image/")).map(resizeImage));
        pages = [...priorPages, ...fresh].slice(0, MAX_BILL_PAGES);
      }
      if (!pages.length) {
        setStatus("error");
        setErrorMsg("That doesn't look like a photo or PDF.");
        return;
      }
      const form = new FormData();
      pages.forEach((p, i) => form.append("photo", p, pdf ? "bill.pdf" : `page-${i + 1}.jpg`));
      const dev = deviceId();
      if (dev) form.append("device", dev);
      const em = emailOverride ?? savedEmail();
      if (em) form.append("email", em);

      const session = supabase ? (await supabase.auth.getSession()).data.session : null;
      const res = await fetch("/api/extract-bill", {
        method: "POST",
        body: form,
        headers: session ? { authorization: `Bearer ${session.access_token}` } : undefined,
      });
      const body = await res.json().catch(() => ({ ok: false, message: "Something went wrong reading that file." }));

      if (!body.ok) {
        // Over the free allowance with no email yet: ask for one, then read these same pages.
        if (body.needEmail) {
          setPending(list);
          setErrorMsg(body.message || "");
          setStatus("needEmail");
          return;
        }
        setStatus("error");
        setQuota(body.quota === true);
        setErrorMsg(body.message || "Couldn't read that file.");
        return;
      }
      setPending(null);

      setStatus("idle");
      onApply(body.extracted as ExtractedBill, pdf ? [] : pages);
    } catch {
      setStatus("error");
      setErrorMsg("Something went wrong reading that file — please try again, or enter your details manually below.");
    }
  }

  function submitGate(e: React.FormEvent) {
    e.preventDefault();
    const em = gateEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em) || !pending) return;
    try { window.localStorage.setItem(FREE_EMAIL_KEY, em); } catch { /* storage off: still sent with this read */ }
    void handleFiles(pending, em);
  }

  // What shows under the buttons: an error, the email step, or the over-allowance note.
  const note =
    status === "needEmail" ? (
      <form className={snap.gate} onSubmit={submitGate}>
        <b>Your first photo was free.</b>
        <span>Add your email for another free read this quarter. One electricity and one gas photo every 3 months.</span>
        <div className={snap.gateRow}>
          <input type="email" required placeholder="you@example.com" aria-label="Your email" value={gateEmail} onChange={(ev) => setGateEmail(ev.target.value)} />
          <button type="submit">Read my bill</button>
        </div>
        <small>We use it to count your free photos, nothing else unless you ask us to email your result. Or <a href="/pricing">get unlimited photos with Utilo Plus</a>.</small>
      </form>
    ) : status === "error" ? (
      <p className={snap.err}>
        {errorMsg}
        {quota && <> <a href="/pricing" className={snap.errLink}>See Utilo Plus →</a></>}
      </p>
    ) : null;

  function onInputChange(e: ChangeEvent<HTMLInputElement>) {
    const list = Array.from(e.target.files ?? []);
    e.target.value = ""; // allow re-selecting the same file next time
    if (list.length) handleFiles(list);
  }

  const inputs = (
    <>
      <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" aria-label="Take a photo of your bill" tabIndex={-1} className={styles.photoInputHidden} onChange={onInputChange} />
      <input ref={fileInputRef} type="file" accept="image/*,application/pdf" multiple aria-label="Upload your bill (photo, screenshot or PDF)" tabIndex={-1} className={styles.photoInputHidden} onChange={onInputChange} />
    </>
  );

  if (variant === "addPage") {
    const reading = status === "reading";
    const next = priorPages.length + 1;
    return (
      <div className={snap.addPage}>
        {reading ? (
          <div className={snap.reading} role="status" aria-live="polite">
            <span className={snap.spinner} aria-hidden="true" />
            Reading {next} pages together…
          </div>
        ) : (
          <div className={snap.addPageActions}>
            <button type="button" className={snap.addPagePrimary} onClick={() => cameraInputRef.current?.click()}>
              <Icon name="camera" size={18} /> Add page {next}
            </button>
            <button type="button" className={snap.addPageSecondary} onClick={() => fileInputRef.current?.click()}>
              Choose a photo
            </button>
          </div>
        )}
        {note}
        <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" aria-label="Take a photo of your bill" tabIndex={-1} className={styles.photoInputHidden} onChange={onInputChange} />
        <input ref={fileInputRef} type="file" accept="image/*" multiple aria-label="Upload photos of your bill" tabIndex={-1} className={styles.photoInputHidden} onChange={onInputChange} />
      </div>
    );
  }

  if (variant === "strip") {
    const reading = status === "reading";
    return (
      <div className={snap.strip}>
        <div className={snap.stripText}>
          <span>
            <b>{reading ? READING_STEPS[readingStep] : stripTitle ?? "Got your bill? Skip these questions."}</b>
            {!reading && <small>{stripSub ?? (fuel === "gas" ? "A photo fills in your network, the days and the MJ. About 30 seconds." : "A photo fills in everything, including your real rates. About 30 seconds.")}</small>}
          </span>
        </div>
        {reading ? (
          <span className={snap.spinner} aria-hidden="true" />
        ) : (
          <div className={snap.stripActions}>
            <button type="button" className={snap.stripPrimary} onClick={() => cameraInputRef.current?.click()}><Icon name="camera" /> Snap my bill</button>
            <button type="button" className={snap.stripSecondary} onClick={() => fileInputRef.current?.click()}>Upload</button>
          </div>
        )}
        {note}
        {inputs}
      </div>
    );
  }

  if (variant === "hero") {
    const reading = status === "reading";
    return (
      <div className={snap.hero}>
        <div className={snap.art} aria-hidden="true">
          <div className={snap.phone}>
            <div className={snap.bill}>
              <span className={snap.billHead} />
              <span className={snap.billLine} />
              <span className={snap.billLine} />
              <span className={`${snap.billLine} ${snap.billShort}`} />
              <span className={snap.billTotal}>{fuel === "gas" ? "$245.60" : "$425.31"}</span>
            </div>
            <span className={snap.scan} />
          </div>
        </div>
        <div className={snap.body}>
          <span className={snap.kicker}>Takes about 30 seconds</span>
          <h1 className={snap.title}>{fuel === "gas" ? "Start with a photo of your gas bill" : business ? "Start with a photo of your business bill" : "Start with a photo of your bill"}</h1>
          {fuel === "gas" ? (
            <ul className={snap.points}>
              <li>We read your network, the days and the <b>megajoules (MJ) you used</b></li>
              <li>Paper bill, PDF or a screenshot from your retailer&apos;s app</li>
              <li>Gas and electricity on one bill? We read both</li>
            </ul>
          ) : (
            <ul className={snap.points}>
              <li>We read your usage <b>and the rates you actually pay</b></li>
              <li>Paper bill (both pages if it has two: pick them together), PDF or a screenshot from your retailer&apos;s app</li>
              <li>You check what we read, and can change it, before we work anything out</li>
            </ul>
          )}
          {highlight}
          {reading ? (
            <div className={snap.reading} role="status" aria-live="polite">
              <span className={snap.spinner} aria-hidden="true" />
              {READING_STEPS[readingStep]}
            </div>
          ) : (
            <div className={snap.actions}>
              <button type="button" className={snap.primary} onClick={() => cameraInputRef.current?.click()}>
                <Icon name="camera" size={20} /> Take a photo of my bill
              </button>
              <button type="button" className={snap.secondary} onClick={() => fileInputRef.current?.click()}>
                <Icon name="upload" size={18} /> Upload a PDF or screenshot
              </button>
            </div>
          )}
          {note}
          <p className={snap.fine}>
            {access === "member" ? "Unlimited bill photos with Utilo Plus." : "Your first photo is free. Then one free read a quarter with your email."} We only keep the numbers, not the picture.
          </p>
          {children && !reading && (
            <div className={snap.otherWays}>
              <span className={snap.otherLabel}>Or</span>
              <div className={snap.otherBtns}>{children}</div>
            </div>
          )}
        </div>
        {inputs}
      </div>
    );
  }

  if (access === "checking") return null;
  return (
    <div className={styles.photoCard}>
      <div className={styles.stepLabel}>
        <Icon name="camera" /> Got your bill handy?
      </div>
      <p className={styles.helper}>
        Snap a photo, upload the PDF, or screenshot your plan in your retailer&apos;s app. We read your usage <b>and the rates you actually pay</b>, so the answer is exact. You can check everything before we calculate.
        {access === "member" ? "" : " Your first photo is free; then one free read a quarter with your email. Plus members get unlimited photos, and keep every month's result."}
      </p>

      <div className={styles.photoActions}>
        <button
          type="button"
          className={styles.photoBtn}
          onClick={() => cameraInputRef.current?.click()}
          disabled={status === "reading"}
        >
          {status === "reading" ? "Reading your bill…" : "Take a photo"}
        </button>
        <button
          type="button"
          className={`${styles.photoBtn} ${styles.photoBtnSecondary}`}
          onClick={() => fileInputRef.current?.click()}
          disabled={status === "reading"}
        >
          Upload bill, PDF or screenshot
        </button>
      </div>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        aria-label="Take a photo of your bill"
        tabIndex={-1}
        className={styles.photoInputHidden}
        onChange={onInputChange}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/pdf"
        multiple
        aria-label="Upload your bill (photo, screenshot or PDF)"
        tabIndex={-1}
        className={styles.photoInputHidden}
        onChange={onInputChange}
      />

      {note}
    </div>
  );
}
