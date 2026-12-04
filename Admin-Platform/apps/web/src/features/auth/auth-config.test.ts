import { describe, expect, it } from "vitest";
import { authRoute, landingAuthRoutes, parseRole, roleContext } from "@/features/auth/auth-config";
import { nextPasswordVisibility, passwordInputType } from "@/features/auth/auth-ui-state";

describe("role-aware authentication entry", () => {
  it("keeps customer as the default public entry", () => {
    expect(parseRole()).toBe("CUSTOMER");
    expect(parseRole("unknown")).toBe("CUSTOMER");
  });

  it("maps contextual route values to typed roles", () => {
    expect(parseRole("merchant")).toBe("MERCHANT");
    expect(parseRole("worker")).toBe("WORKER");
    expect(parseRole("delivery")).toBe("DELIVERY_PARTNER");
    expect(parseRole("admin")).toBe("ADMIN");
  });

  it("communicates private admin access without public registration", () => {
    expect(roleContext.ADMIN.detail).toContain("no public administrator registration");
  });

  it("builds correct customer and contextual navigation routes", () => {
    expect(authRoute("login", "CUSTOMER")).toBe("/login");
    expect(authRoute("signup", "MERCHANT")).toBe("/signup?role=merchant");
    expect(authRoute("verify", "DELIVERY_PARTNER")).toBe("/verify?role=delivery");
    expect(authRoute("login", "ADMIN")).toBe("/login?role=admin");
    expect(landingAuthRoutes).toEqual({ login: "/login", signup: "/signup" });
  });

  it("toggles the password field between masked and visible states", () => {
    expect(passwordInputType(false)).toBe("password");
    const visible = nextPasswordVisibility(false);
    expect(visible).toBe(true);
    expect(passwordInputType(visible)).toBe("text");
  });
});
