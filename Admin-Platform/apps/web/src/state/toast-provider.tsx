"use client";

import type { ReactNode } from "react";
import { Toaster } from "sonner";

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Toaster
        closeButton
        position="top-right"
        toastOptions={{
          classNames: {
            error: "fd-toast fd-toast--error",
            success: "fd-toast fd-toast--success",
          },
        }}
      />
    </>
  );
}
