"use client";

import { motion, useReducedMotion } from "motion/react";
import { SectionHeader } from "@/components/ui/section-header";
import { FoodCard } from "@/features/discovery/components/food-card";
import { MerchantCard } from "@/features/discovery/components/merchant-card";
import type { FoodItem, Merchant } from "@/types/discovery";

interface MarketplaceRailProps {
  title: string;
  description: string;
  merchants?: Merchant[];
  food?: FoodItem[];
}

export function MarketplaceRail({ title, description, merchants, food }: MarketplaceRailProps) {
  const prefersReducedMotion = useReducedMotion();
  return (
    <motion.section
      aria-label={title}
      className="section marketplace-rail"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
      whileInView={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ amount: 0.12, once: true }}
      transition={
        prefersReducedMotion ? undefined : { duration: 0.62, ease: [0.22, 1, 0.36, 1] as const }
      }
    >
      <SectionHeader actionLabel="See all" description={description} title={title} />
      <div className="marketplace-rail__track">
        {merchants?.map((merchant) => (
          <MerchantCard key={merchant.id} merchant={merchant} />
        ))}
        {food?.map((item) => (
          <FoodCard
            item={item}
            key={item.id}
            merchant={merchants?.find((merchant) => merchant.id === item.merchantId)}
          />
        ))}
      </div>
    </motion.section>
  );
}
