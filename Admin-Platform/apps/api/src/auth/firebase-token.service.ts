import { UnauthorizedException } from "@nestjs/common";
import { type App, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import type { VerifiedPrincipal } from "./auth.types";

export interface FirebaseAdminSettings {
  enabled: boolean;
  projectId?: string;
  clientEmail?: string;
  privateKey?: string;
}

export class FirebaseTokenService {
  private readonly app?: App;

  constructor(settings: FirebaseAdminSettings) {
    if (settings.enabled && settings.projectId && settings.clientEmail && settings.privateKey) {
      this.app =
        getApps()[0] ??
        initializeApp({
          credential: cert({
            projectId: settings.projectId,
            clientEmail: settings.clientEmail,
            privateKey: settings.privateKey.replace(/\\n/g, "\n"),
          }),
        });
    }
  }

  async verify(authorization: string | undefined): Promise<VerifiedPrincipal> {
    const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) throw new UnauthorizedException("Authentication is required.");
    if (!this.app) throw new UnauthorizedException("Authentication is not configured.");
    try {
      const decoded = await getAuth(this.app).verifyIdToken(token);
      return {
        firebaseUid: decoded.uid,
        email: decoded.email,
        phone: decoded.phone_number,
        displayName: decoded.name,
        // Only Firebase Admin can issue this signed custom claim. Never infer
        // administrative privileges from a client supplied email or request.
        platformRole: decoded.platformRole === "ADMIN" ? "ADMIN" : undefined,
      };
    } catch {
      throw new UnauthorizedException("The authentication token is invalid or expired.");
    }
  }
}
