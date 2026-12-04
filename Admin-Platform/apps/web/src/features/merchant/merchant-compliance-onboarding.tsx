"use client";

import Link from "next/link";
import {
  type CSSProperties,
  cloneElement,
  isValidElement,
  type ReactElement,
  type ReactNode,
  useMemo,
  useState,
} from "react";
import { OperationsShell } from "@/features/operations/operations-foundation";
import styles from "./merchant-compliance.module.css";

const steps = ["Business Details", "Documents & Payout", "Review & Submit"];
const stepDescriptions = [
  "Add owner, business, location, and operating details in one clear stage.",
  "Provide the primary documents, payout details, and any applicable licences.",
  "Review your application, accept the declaration, and submit it for Admin review.",
];
const entities = [
  "Proprietorship",
  "Partnership",
  "LLP",
  "Private Limited Company",
  "Public Limited Company",
  "HUF",
  "Society/Trust/Association",
  "Other",
];
const docStates = [
  "REQUIRED",
  "INCOMPLETE",
  "UPLOADED",
  "FORMAT VALID",
  "UNDER_REVIEW",
  "VERIFIED",
  "REJECTED",
];

function Field({ label, children, help }: { label: string; children: ReactNode; help?: string }) {
  const controlId = `compliance-${label.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-")}`;
  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<{ id?: string }>, { id: controlId })
    : children;
  return (
    <label className={styles.field} htmlFor={controlId}>
      <span>{label}</span>
      {control}
      {help ? <small>{help}</small> : null}
    </label>
  );
}
function Input({ placeholder, type = "text" }: { placeholder?: string; type?: string }) {
  return <input type={type} placeholder={placeholder} />;
}

type UploadKey = "pan" | "fssai" | "bankProof" | "menu" | "profileImage" | "gst";

function UploadRequirement({
  title,
  description,
  accept,
  fileName,
  onChange,
  helper,
  actionLabel = "Upload document",
}: {
  title: string;
  description: string;
  accept: string;
  fileName?: string;
  onChange: (file: File | undefined) => void;
  helper?: ReactNode;
  actionLabel?: string;
}) {
  return (
    <div className={styles.uploadRequirement}>
      <div className={styles.uploadCopy}>
        <strong>{title}</strong>
        <p>{description}</p>
        {helper ? <small>{helper}</small> : null}
      </div>
      <label className={styles.uploadAction}>
        <span>{fileName ? "Replace file" : actionLabel}</span>
        <input
          accept={accept}
          type="file"
          onChange={(event) => onChange(event.target.files?.[0])}
        />
      </label>
      <span className={`${styles.uploadStatus} ${fileName ? styles.uploadStatusSelected : ""}`}>
        {fileName ? `Selected · ${fileName}` : "Upload required"}
      </span>
    </div>
  );
}

export function MerchantComplianceOnboarding({ onSubmit }: { onSubmit?: () => Promise<void> }) {
  const [step, setStep] = useState(0);
  const [maxVisitedStep, setMaxVisitedStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const [businessType, setBusinessType] = useState<"RESTAURANT" | "HOTEL">("RESTAURANT");
  const [entity, setEntity] = useState("Proprietorship");
  const [turnover, setTurnover] = useState("3000000");
  const [ownership, setOwnership] = useState("RENTED");
  const [gst, setGst] = useState("NOT_APPLICABLE");
  const [catering, setCatering] = useState(false);
  const [accountHolder, setAccountHolder] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [uploads, setUploads] = useState<Partial<Record<UploadKey, string>>>({});
  const [uploadError, setUploadError] = useState("");
  const [applicationStatus, setApplicationStatus] = useState("DRAFT");
  const [submissionMessage, setSubmissionMessage] = useState("");
  const [declarationAccepted, setDeclarationAccepted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const fssaiCategory =
    Number(turnover) > 50000000
      ? "CENTRAL LICENSE"
      : Number(turnover) > 15000000
        ? "STATE LICENSE"
        : "REGISTRATION";
  const conditionalDocs = useMemo(
    () =>
      [
        ownership === "OWNED" ? "Ownership evidence" : "Lease/rent agreement + lessor evidence",
        entity === "Partnership" ? "Partnership deed and partner register" : null,
        entity === "LLP" ? "LLP agreement and designated partner register" : null,
        entity.includes("Company")
          ? "CIN, incorporation documents, MOA/AOA and board authorization"
          : null,
      ].filter(Boolean) as string[],
    [entity, ownership],
  );
  const documentsCompleted = [
    Boolean(uploads.pan),
    Boolean(uploads.fssai),
    Boolean(accountHolder && accountNumber && ifsc),
    gst === "NOT_APPLICABLE" || Boolean(uploads.gst),
    Boolean(uploads.menu && uploads.profileImage),
  ].filter(Boolean).length;
  function selectUpload(key: UploadKey, file?: File) {
    if (!file) return;
    const allowed =
      key === "profileImage"
        ? file.type.startsWith("image/")
        : file.type.startsWith("image/") || file.type === "application/pdf";
    if (!allowed) {
      setUploadError("Choose a PDF, JPG, PNG, or WebP file. Profile food images must be an image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError("Choose a file smaller than 10 MB.");
      return;
    }
    setUploadError("");
    setUploads((current) => ({ ...current, [key]: file.name }));
  }
  const currentGuidance =
    step === 1
      ? "Keep the five primary partner documents ready. A format state is not the same as government verification."
      : step === 2
        ? "Check the summary carefully. Sensitive values remain masked and the saved application remains editable."
        : stepDescriptions[step];

  function next() {
    setCompletedSteps((current) => new Set(current).add(step));
    setMaxVisitedStep((current) => Math.max(current, Math.min(steps.length - 1, step + 1)));
    setStep((value) => Math.min(steps.length - 1, value + 1));
  }
  function previous() {
    setStep((value) => Math.max(0, value - 1));
  }

  return (
    <OperationsShell
      portal="partner"
      eyebrow="RESTAURANT PARTNER / COMPLIANCE REGISTRATION"
      title="Register your restaurant"
      description="Complete your business information and required documents to submit your application for platform review."
      modeLabel="LIVE / AUTHENTICATED"
      navItems={[{ label: "Onboarding", href: "/partner/onboarding" }]}
      compactHeader
    >
      <div className={styles.notice}>
        <strong>Partner onboarding</strong>
        <span>
          Complete all required sections before submitting. Admin approval remains a separate
          server-controlled decision.
        </span>
      </div>
      <div className={styles.workflow}>
        <nav className={styles.progress} aria-label="Registration progress">
          <div className={styles.progressMobileLabel}>
            <span>
              STEP {String(step + 1).padStart(2, "0")} OF {steps.length}
            </span>
            <strong>{steps[step]}</strong>
          </div>
          <ol
            style={{ "--progress-width": `${((step + 1) / steps.length) * 100}%` } as CSSProperties}
          >
            {steps.map((label, index) => (
              <li
                className={index === step ? styles.active : index < step ? styles.complete : ""}
                key={label}
              >
                <button
                  type="button"
                  disabled={index > maxVisitedStep}
                  onClick={() => setStep(index)}
                  aria-current={index === step ? "step" : undefined}
                >
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <b>{label}</b>
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <section className={styles.formCard} aria-labelledby="compliance-step-title">
          <div className={styles.cardHead}>
            <div>
              <p className={styles.eyebrow}>STEP {String(step + 1).padStart(2, "0")} / 3</p>
              <h2 id="compliance-step-title">{steps[step]}</h2>
              <p className={styles.stepDescription}>{stepDescriptions[step]}</p>
            </div>
            <span className={styles.status}>{applicationStatus}</span>
          </div>
          {step === 0 && (
            <div className={styles.fields}>
              <div className={styles.fieldGrid}>
                <Field label="Full legal name">
                  <Input placeholder="Owner or authorized person" />
                </Field>
                <Field label="Role / status">
                  <select defaultValue="Proprietor">
                    <option>Proprietor</option>
                    <option>Partner</option>
                    <option>Director</option>
                    <option>Designated Partner</option>
                    <option>Authorized Signatory</option>
                    <option>Other Authorized Representative</option>
                  </select>
                </Field>
                <Field label="Mobile">
                  <Input placeholder="+91" type="tel" />
                </Field>
                <Field label="Email">
                  <Input placeholder="owner@business.com" type="email" />
                </Field>
                <Field label="PAN">
                  <Input placeholder="PAN (masked in summaries)" />
                </Field>
              </div>
              <p className={styles.help}>
                Only information needed for platform KYC and review is collected. Sensitive values
                are masked in summaries and never exposed publicly.
              </p>
            </div>
          )}
          {step === 0 && (
            <div className={styles.fields}>
              <Field label="Legal entity type">
                <select value={entity} onChange={(e) => setEntity(e.target.value)}>
                  {entities.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </Field>
              <div className={styles.conditional}>
                <strong>{entity} requirements</strong>
                <p>
                  {entity === "Proprietorship"
                    ? "Proprietor declaration and proprietor identity."
                    : entity === "Partnership"
                      ? "Partner list, ownership/profit share, partnership deed."
                      : entity === "LLP"
                        ? "LLP identifiers, designated partners, LLP agreement."
                        : entity.includes("Company")
                          ? "Legal name, CIN, directors, authorized signatory, board authorization, incorporation documents."
                          : "Constitution document and authorized representative details."}
                </p>
              </div>
              <div className={styles.fieldGrid}>
                <Field label="Legal business name">
                  <Input placeholder="Registered legal name" />
                </Field>
                <Field label="CIN / LLP identifier (if applicable)">
                  <Input placeholder="Identifier" />
                </Field>
              </div>
            </div>
          )}
          {step === 0 && (
            <div className={styles.fields}>
              <div className={styles.choiceRow}>
                <label
                  className={businessType === "RESTAURANT" ? styles.choiceActive : styles.choice}
                >
                  <input
                    type="radio"
                    checked={businessType === "RESTAURANT"}
                    onChange={() => setBusinessType("RESTAURANT")}
                  />
                  Restaurant<span>Food delivery, takeaway and dining.</span>
                </label>
                <label className={businessType === "HOTEL" ? styles.choiceActive : styles.choice}>
                  <input
                    type="radio"
                    checked={businessType === "HOTEL"}
                    onChange={() => setBusinessType("HOTEL")}
                  />
                  Hotel<span>Hotel kitchen, dining and room service.</span>
                </label>
              </div>
              <div className={styles.fieldGrid}>
                <Field label="Restaurant / hotel display name">
                  <Input placeholder="Customer-facing name" />
                </Field>
                <Field label="Brand name">
                  <Input placeholder="Brand, if different" />
                </Field>
                <Field label="Year established">
                  <Input placeholder="YYYY" />
                </Field>
                <Field label="Annual turnover (₹)">
                  <input
                    type="number"
                    value={turnover}
                    onChange={(e) => setTurnover(e.target.value)}
                  />
                </Field>
              </div>
              <div className={styles.checkGrid}>
                <label>
                  <input type="checkbox" defaultChecked /> Dine-in
                </label>
                <label>
                  <input type="checkbox" defaultChecked /> Takeaway
                </label>
                <label>
                  <input type="checkbox" defaultChecked /> Delivery
                </label>
                <label>
                  <input type="checkbox" /> Cloud kitchen
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={catering}
                    onChange={(e) => setCatering(e.target.checked)}
                  />{" "}
                  Catering
                </label>
                {businessType === "HOTEL" && (
                  <label>
                    <input type="checkbox" /> Room service
                  </label>
                )}
              </div>
            </div>
          )}
          {step === 0 && (
            <div className={styles.fields}>
              <div className={styles.fieldGrid}>
                <Field label="Unit / shop / building">
                  <Input placeholder="Unit number" />
                </Field>
                <Field label="Floor / locality">
                  <Input placeholder="Floor · locality" />
                </Field>
                <Field label="City / district">
                  <Input placeholder="City · district" />
                </Field>
                <Field label="State / PIN">
                  <Input placeholder="State · PIN" />
                </Field>
                <Field label="Google/location pin">
                  <Input placeholder="Map link (optional)" />
                </Field>
                <Field label="Premises ownership">
                  <select value={ownership} onChange={(e) => setOwnership(e.target.value)}>
                    <option value="OWNED">Owned</option>
                    <option value="RENTED">Rented</option>
                    <option value="LEASED">Leased</option>
                    <option value="SHARED">Licensed/shared</option>
                  </select>
                </Field>
                <Field label="Premises owner name">
                  <Input placeholder="Owner / lessor" />
                </Field>
                <Field label="Start date of occupancy">
                  <Input type="date" />
                </Field>
              </div>
              <div className={styles.conditional}>
                <strong>Expected premises evidence</strong>
                <p>
                  {ownership === "OWNED"
                    ? "Ownership evidence plus property-tax/electricity evidence where applicable."
                    : "Rent/lease agreement, lessor ownership evidence and consent/NOC where applicable."}
                </p>
              </div>
            </div>
          )}
          {step === 1 && (
            <div className={styles.simpleDocuments}>
              <p className={styles.help}>
                Upload the documents needed for review. We only ask for payout details required by
                the current partner workflow; uploads remain pending review until Admin verifies
                them.
              </p>
              <UploadRequirement
                title="PAN card"
                description="Upload a clear image of your PAN card."
                accept="application/pdf,image/jpeg,image/png,image/webp"
                fileName={uploads.pan}
                onChange={(file) => selectUpload("pan", file)}
              />
              <UploadRequirement
                title="FSSAI licence"
                description="Upload your FSSAI registration or licence."
                accept="application/pdf,image/jpeg,image/png,image/webp"
                fileName={uploads.fssai}
                onChange={(file) => selectUpload("fssai", file)}
                helper={
                  <>
                    Don&apos;t have an FSSAI licence?{" "}
                    <a href="https://foscos.fssai.gov.in/" rel="noreferrer" target="_blank">
                      Apply here.
                    </a>
                  </>
                }
              />
              <section className={styles.compactSection}>
                <div className={styles.sectionHeading}>
                  <strong>Bank account details</strong>
                  <small>Used only for the supported payout workflow.</small>
                </div>
                <div className={styles.fieldGrid}>
                  <Field label="Account holder name">
                    <input
                      value={accountHolder}
                      onChange={(event) => setAccountHolder(event.target.value)}
                      placeholder="Must match the legal entity"
                    />
                  </Field>
                  <Field label="Bank account number">
                    <input
                      value={accountNumber}
                      onChange={(event) => setAccountNumber(event.target.value.replace(/\D/g, ""))}
                      inputMode="numeric"
                      placeholder="Account number"
                    />
                  </Field>
                  <Field label="IFSC code">
                    <input
                      value={ifsc}
                      onChange={(event) => setIfsc(event.target.value.toUpperCase())}
                      placeholder="e.g. SBIN0001234"
                    />
                  </Field>
                </div>
                <UploadRequirement
                  title="Cancelled cheque or bank proof"
                  description="Add one supporting document if required for payout review."
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  fileName={uploads.bankProof}
                  onChange={(file) => selectUpload("bankProof", file)}
                />
              </section>
              <section className={styles.compactSection}>
                <div className={styles.sectionHeading}>
                  <strong>GST registration</strong>
                  <small>Add details only if your business is registered.</small>
                </div>
                <div className={styles.choiceRow}>
                  <label className={gst === "REGISTERED" ? styles.choiceActive : styles.choice}>
                    <input
                      type="radio"
                      checked={gst === "REGISTERED"}
                      onChange={() => setGst("REGISTERED")}
                    />
                    Registered for GST
                  </label>
                  <label className={gst === "NOT_APPLICABLE" ? styles.choiceActive : styles.choice}>
                    <input
                      type="radio"
                      checked={gst === "NOT_APPLICABLE"}
                      onChange={() => setGst("NOT_APPLICABLE")}
                    />
                    Not applicable
                  </label>
                </div>
                {gst === "REGISTERED" ? (
                  <div className={styles.fieldGrid}>
                    <Field label="GSTIN">
                      <Input placeholder="15-character GSTIN" />
                    </Field>
                    <UploadRequirement
                      title="GST certificate"
                      description="Upload the certificate for manual review."
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      fileName={uploads.gst}
                      onChange={(file) => selectUpload("gst", file)}
                    />
                  </div>
                ) : (
                  <p className={styles.help}>
                    GST will be treated as not applicable, subject to server-side compliance rules.
                  </p>
                )}
              </section>
              <section className={styles.compactSection}>
                <div className={styles.sectionHeading}>
                  <strong>Menu and profile food image</strong>
                  <small>Upload the materials used for restaurant review and publication.</small>
                </div>
                <div className={styles.uploadStack}>
                  <UploadRequirement
                    title="Menu"
                    description="Upload your menu as an image or PDF."
                    accept="application/pdf,image/jpeg,image/png,image/webp"
                    fileName={uploads.menu}
                    onChange={(file) => selectUpload("menu", file)}
                  />
                  <UploadRequirement
                    title="Profile food image"
                    description="Upload one clear image representing your restaurant's food."
                    accept="image/jpeg,image/png,image/webp"
                    fileName={uploads.profileImage}
                    onChange={(file) => selectUpload("profileImage", file)}
                    actionLabel="Upload image"
                    helper={
                      <a href="#profile-food-image-help">
                        What is a profile food image? Learn more.
                      </a>
                    }
                  />
                </div>
                <p className={styles.checklistFootnote} id="profile-food-image-help">
                  A profile image is reviewed before publication; it does not create menu items or
                  prices automatically.
                </p>
              </section>
              <p className={styles.uploadNotice}>
                {documentsCompleted} of 5 document requirements complete. A selected file is not
                marked verified until the existing authorized review flow confirms it.
              </p>
              {uploadError ? <p className={styles.uploadError}>{uploadError}</p> : null}
            </div>
          )}
          {step === 2 && (
            <ReviewSummary
              businessType={businessType}
              entity={entity}
              fssaiCategory={fssaiCategory}
              ownership={ownership}
              gst={gst}
              conditionalDocs={conditionalDocs}
              uploads={uploads}
              accountHolder={accountHolder}
              accountNumber={accountNumber}
              ifsc={ifsc}
            />
          )}
          {step === 2 && (
            <div className={styles.submit}>
              <div className={styles.declaration}>
                <input
                  checked={declarationAccepted}
                  id="declaration"
                  onChange={(event) => setDeclarationAccepted(event.target.checked)}
                  type="checkbox"
                />
                <label htmlFor="declaration">
                  I confirm the information and documents supplied will be reviewed by the platform.
                  I understand this is not government verification and no approval is being
                  represented as final.
                </label>
              </div>
              <button
                className={styles.primary}
                disabled={completedSteps.size < steps.length - 1 || !declarationAccepted}
                type="button"
                onClick={async () => {
                  if (completedSteps.size < steps.length - 1 || !declarationAccepted) {
                    setSubmissionMessage(
                      "Complete all onboarding stages and accept the declaration before submitting.",
                    );
                    return;
                  }
                  setSubmissionMessage("Submitting…");
                  try {
                    await onSubmit?.();
                    setApplicationStatus("SUBMITTED");
                    setSubmissionMessage("Application submitted for Admin review.");
                    setSubmitted(true);
                  } catch (error) {
                    setSubmissionMessage(
                      error instanceof Error ? error.message : "Application submission failed.",
                    );
                  }
                }}
              >
                Submit for Admin review
              </button>
              <p className={styles.help}>
                {submissionMessage ||
                  "Submission changes the server-controlled approval state to SUBMITTED. Only Admin can approve it."}
              </p>
            </div>
          )}
        </section>
        <div className={styles.actions}>
          <button type="button" onClick={previous} disabled={step === 0}>
            Back
          </button>
          <span>
            Step {step + 1} of {steps.length}
          </span>
          {step < steps.length - 1 ? (
            <button className={styles.primary} type="button" onClick={next}>
              Save & continue
            </button>
          ) : (
            <button type="button" onClick={() => setStep(2)}>
              Review application
            </button>
          )}
        </div>
        <aside className={styles.onboardingRail} aria-label="Application progress summary">
          <div className={styles.railBlock}>
            <p className={styles.eyebrow}>YOUR APPLICATION</p>
            <div className={styles.railProgress}>
              <strong>{step === 1 ? documentsCompleted : completedSteps.size}</strong>
              <span>
                {step === 1
                  ? "of 5 document requirements complete"
                  : `of ${steps.length} sections complete`}
              </span>
            </div>
            <div aria-hidden="true" className={styles.railProgressTrack}>
              <span
                style={{
                  width: `${step === 1 ? (documentsCompleted / 5) * 100 : (completedSteps.size / steps.length) * 100}%`,
                }}
              />
            </div>
          </div>
          <div className={styles.railBlock}>
            <p className={styles.eyebrow}>CURRENT SECTION</p>
            <strong>{steps[step]}</strong>
            <p className={styles.railMuted}>{currentGuidance}</p>
          </div>
          <div className={styles.railBlock}>
            <p className={styles.eyebrow}>AFTER SUBMISSION</p>
            <p className={styles.railMuted}>
              Admin reviews your restaurant registration. You will see the application status in
              Partner Overview.
            </p>
          </div>
        </aside>
      </div>
      {submitted ? (
        <div className={styles.modalBackdrop} role="presentation">
          <section
            aria-labelledby="application-submitted-title"
            aria-modal="true"
            className={styles.modal}
            role="dialog"
          >
            <p className={styles.eyebrow}>Submission received</p>
            <h2 id="application-submitted-title">Application submitted</h2>
            <p>Your restaurant registration is waiting for Admin approval.</p>
            <Link className={styles.primary} href="/partner">
              Continue to Partner Overview
            </Link>
          </section>
        </div>
      ) : null}
    </OperationsShell>
  );
}

function _DocumentChecklist({
  title,
  docs,
  states = false,
}: {
  title: string;
  docs: string[];
  states?: boolean;
}) {
  return (
    <div className={styles.documentBlock}>
      <h3>{title}</h3>
      {docs.map((doc) => (
        <div className={styles.documentRow} key={doc}>
          <div>
            <strong>{doc}</strong>
            <small>Issuing authority · number · issue/expiry · validity type</small>
          </div>
          {states ? (
            <select aria-label={`${doc} status`} defaultValue="NOT_UPLOADED">
              {docStates.map((state) => (
                <option key={state}>{state}</option>
              ))}
            </select>
          ) : (
            <span className={styles.muted}>REQUIRED / CONDITIONAL</span>
          )}
        </div>
      ))}
    </div>
  );
}

function _PartnerDocumentChecklist() {
  // biome-ignore lint/correctness/useHookAtTopLevel: retained legacy helper is not rendered
  const [statuses, setStatuses] = useState<Record<string, string>>({
    pan: "REQUIRED",
    fssai: "REQUIRED",
    bank: "REQUIRED",
    gst: "REQUIRED",
    images: "REQUIRED",
  });
  const documents = [
    { id: "pan", label: "PAN card" },
    {
      id: "fssai",
      label: "FSSAI licence",
      helper: (
        <>
          Don't have a FSSAI license?{" "}
          <a href="https://foscos.fssai.gov.in/" rel="noreferrer" target="_blank">
            Apply here.
          </a>
        </>
      ),
    },
    { id: "bank", label: "Bank account details" },
    { id: "gst", label: "GST number, if applicable" },
    {
      id: "images",
      label: "Menu and profile food image",
      helper: (
        <>
          What is profile food image? <a href="#profile-food-image-help">Refer here.</a>
        </>
      ),
    },
  ];
  return (
    <div className={styles.documentBlock}>
      <div className={styles.checklistHeading}>
        <div>
          <p className={styles.eyebrow}>DOCUMENTS</p>
          <h3>Complete your partner checklist</h3>
        </div>
        <span className={styles.muted}>5 requirements</span>
      </div>
      <div className={styles.partnerChecklist}>
        {documents.map((document) => {
          const status = statuses[document.id] ?? "REQUIRED";
          const icon = status === "VERIFIED" ? "✓" : status === "REJECTED" ? "!" : "○";
          return (
            <div className={styles.partnerChecklistRow} key={document.id}>
              <span
                aria-label={status}
                className={`${styles.checklistIcon} ${styles[`checklistIcon${status.replaceAll(" ", "")}`]}`}
                role="img"
              >
                {icon}
              </span>
              <div className={styles.partnerChecklistCopy}>
                <strong>{document.label}</strong>
                {document.helper ? <small>{document.helper}</small> : null}
              </div>
              <select
                aria-label={`${document.label} status`}
                onChange={(event) =>
                  setStatuses((current) => ({ ...current, [document.id]: event.target.value }))
                }
                value={status}
              >
                {docStates.map((option) => (
                  <option key={option} value={option}>
                    {option.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>
      <p className={styles.checklistFootnote} id="profile-food-image-help">
        Upload a clear menu image and one food image that represents the restaurant profile. These
        materials are reviewed before publication.
      </p>
    </div>
  );
}
function ReviewSummary({
  businessType,
  entity,
  fssaiCategory,
  ownership,
  gst,
  conditionalDocs,
  uploads,
  accountHolder,
  accountNumber,
  ifsc,
}: {
  businessType: string;
  entity: string;
  fssaiCategory: string;
  ownership: string;
  gst: string;
  conditionalDocs: string[];
  uploads: Partial<Record<UploadKey, string>>;
  accountHolder: string;
  accountNumber: string;
  ifsc: string;
}) {
  return (
    <div className={styles.review}>
      <p className={styles.help}>
        Review summaries mask sensitive values. Documents are available only to privileged Admin
        review after a future backend integration.
      </p>
      <dl>
        <div>
          <dt>Business</dt>
          <dd>
            {businessType} · {entity}
          </dd>
        </div>
        <div>
          <dt>PAN card</dt>
          <dd>{uploads.pan ? `Selected — ${uploads.pan}` : "Upload required"}</dd>
        </div>
        <div>
          <dt>FSSAI licence</dt>
          <dd>{uploads.fssai ? `Selected — ${uploads.fssai}` : "Upload required"}</dd>
        </div>
        <div>
          <dt>Expected FSSAI category</dt>
          <dd>{fssaiCategory}</dd>
        </div>
        <div>
          <dt>Premises</dt>
          <dd>{ownership}</dd>
        </div>
        <div>
          <dt>Bank account</dt>
          <dd>
            {accountHolder && accountNumber && ifsc
              ? `${accountHolder} · •••• ${accountNumber.slice(-4)}`
              : "Payout details incomplete"}
          </dd>
        </div>
        <div>
          <dt>GST</dt>
          <dd>
            {gst === "NOT_APPLICABLE"
              ? "Not applicable"
              : uploads.gst
                ? `Selected — ${uploads.gst}`
                : "GST details incomplete"}
          </dd>
        </div>
        <div>
          <dt>Menu</dt>
          <dd>{uploads.menu ? `Selected — ${uploads.menu}` : "Upload required"}</dd>
        </div>
        <div>
          <dt>Profile food image</dt>
          <dd>{uploads.profileImage ? `Selected — ${uploads.profileImage}` : "Upload required"}</dd>
        </div>
        <div>
          <dt>Conditional items</dt>
          <dd>{conditionalDocs.length} checklist item(s)</dd>
        </div>
      </dl>
      <div className={styles.statusLegend}>
        <span>REQUIRED</span>
        <span>UPLOADED</span>
        <span>UNDER PLATFORM REVIEW</span>
        <span>REJECTED</span>
        <span>NOT APPLICABLE</span>
      </div>
    </div>
  );
}
