import type { ProfileCompletionState, ProfileFieldDefinition, ProfileFieldKey } from "@/types/auth";

export const customerProfileFields: ProfileFieldDefinition[] = [
  {
    key: "fullName",
    label: "Full name",
    type: "TEXT",
    required: true,
    validation: "NAME",
    order: 1,
    placeholder: "Your full name",
  },
  {
    key: "phoneNumber",
    label: "Mobile number",
    type: "PHONE",
    required: true,
    validation: "PHONE",
    order: 2,
    placeholder: "98765 43210",
  },
  {
    key: "deliveryAddress",
    label: "Primary delivery address",
    type: "ADDRESS",
    required: true,
    validation: "ADDRESS",
    order: 3,
    placeholder: "Flat, street, area and landmark",
  },
  {
    key: "termsConsent",
    label: "I agree to the Terms and acknowledge the Privacy Notice",
    type: "CHECKBOX",
    required: true,
    validation: "CONSENT",
    order: 4,
  },
  {
    key: "preferredLanguage",
    label: "Preferred language",
    type: "SELECT",
    required: false,
    order: 5,
    options: [
      { label: "English", value: "en" },
      { label: "Kannada", value: "kn" },
      { label: "Hindi", value: "hi" },
    ],
  },
];

export function buildProfileCompletionState(
  requestedFields: ProfileFieldKey[],
  completedFields: ProfileFieldKey[] = [],
  skippedFields: ProfileFieldKey[] = [],
): ProfileCompletionState {
  const fields = customerProfileFields
    .filter((field) => requestedFields.includes(field.key))
    .toSorted((left, right) => left.order - right.order);
  const missingRequiredFields = fields
    .filter(
      (field) =>
        field.required &&
        !completedFields.includes(field.key) &&
        !skippedFields.includes(field.key),
    )
    .map((field) => field.key);
  const optionalOutstanding = fields.some(
    (field) =>
      !field.required && !completedFields.includes(field.key) && !skippedFields.includes(field.key),
  );

  return {
    status: missingRequiredFields.length
      ? "REQUIRED_ACTION"
      : optionalOutstanding || skippedFields.length
        ? "PARTIAL"
        : "COMPLETE",
    fields,
    missingRequiredFields,
    completedFields,
    currentStep: Math.min(completedFields.length, Math.max(0, fields.length - 1)),
  };
}
