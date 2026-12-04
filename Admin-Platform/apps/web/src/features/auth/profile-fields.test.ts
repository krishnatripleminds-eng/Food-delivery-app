import { describe, expect, it } from "vitest";
import { buildProfileCompletionState } from "@/features/auth/profile-fields";

describe("profile completion state", () => {
  it("marks outstanding required fields as required action", () => {
    expect(buildProfileCompletionState(["phoneNumber", "deliveryAddress"])).toMatchObject({
      status: "REQUIRED_ACTION",
      missingRequiredFields: ["phoneNumber", "deliveryAddress"],
    });
  });

  it("marks optional skips as a partial profile", () => {
    expect(
      buildProfileCompletionState(
        ["phoneNumber", "preferredLanguage"],
        ["phoneNumber"],
        ["preferredLanguage"],
      ),
    ).toMatchObject({ status: "PARTIAL", missingRequiredFields: [] });
  });

  it("marks a profile complete when every requested field is complete", () => {
    expect(
      buildProfileCompletionState(
        ["phoneNumber", "deliveryAddress"],
        ["phoneNumber", "deliveryAddress"],
      ),
    ).toMatchObject({ status: "COMPLETE", missingRequiredFields: [] });
  });
});
