"use client";

import { create } from "zustand";

type UiState = {
  mobileNavigationOpen: boolean;
  activeModal: string | null;
  setMobileNavigationOpen: (open: boolean) => void;
  toggleMobileNavigation: () => void;
  openModal: (name: string) => void;
  closeModal: () => void;
};

export const useUiStore = create<UiState>((set) => ({
  mobileNavigationOpen: false,
  activeModal: null,
  setMobileNavigationOpen: (open) => set({ mobileNavigationOpen: open }),
  toggleMobileNavigation: () => set((state) => ({ mobileNavigationOpen: !state.mobileNavigationOpen })),
  openModal: (name) => set({ activeModal: name }),
  closeModal: () => set({ activeModal: null }),
}));
