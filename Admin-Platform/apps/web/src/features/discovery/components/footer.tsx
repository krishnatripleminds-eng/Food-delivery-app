"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { publicConfig } from "@/config/public-config";

type FooterLink = string | ManagedFooterItem;
type FooterGroup = { title: string; links: FooterLink[] };

const defaultFooterGroups: FooterGroup[] = [
  { title: "Product", links: ["Discover", "Offers", "Popular food", "How it works"] },
  { title: "Customer", links: ["Account", "Orders", "Addresses"] },
  {
    title: "Restaurant Partners",
    links: ["Partner with us", "Partner information", "Restaurant and hotel support"],
  },
  { title: "Support", links: ["Help centre", "Order issues", "Accessibility"] },
  { title: "Company", links: ["About", "Careers", "Contact"] },
];

type ManagedFooterItem = {
  sectionKey: string | null;
  label: string | null;
  destination: string | null;
  displayOrder: number;
};

const sectionTitles: Record<string, string> = {
  company: "Company",
  customer: "Customer",
  partners: "Restaurant Partners",
  product: "Product",
  support: "Support",
};

export function Footer() {
  const [footerGroups, setFooterGroups] = useState<FooterGroup[]>(defaultFooterGroups);
  useEffect(() => {
    let active = true;
    fetch(`${publicConfig.apiBaseUrl}/public/platform/content?kind=FOOTER_LINK`)
      .then((response) => (response.ok ? response.json() : []))
      .then((items: ManagedFooterItem[]) => {
        if (!active || !Array.isArray(items) || !items.length) return;
        const managed = Object.entries(
          items.reduce<Record<string, ManagedFooterItem[]>>((groups, item) => {
            if (item.sectionKey && item.label && item.destination) {
              (groups[item.sectionKey] ??= []).push(item);
            }
            return groups;
          }, {}),
        )
          .map(([sectionKey, links]) => ({
            title: sectionTitles[sectionKey] ?? sectionKey,
            links: links.sort((a, b) => a.displayOrder - b.displayOrder),
          }))
          .filter((group) => group.links.length);
        if (managed.length) setFooterGroups(managed);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  return (
    <footer className="footer">
      <div className="footer__top">
        <div className="footer__brand">
          <a className="brand brand--footer" href="/" aria-label="Mealora home">
            <Image className="mealora-logo mealora-logo--footer" src="/mealora-logo.png" alt="Mealora" width={150} height={48} />
          </a>
          <p>
            Food from neighbourhood favourites and trusted hotel kitchens, brought to your door.
          </p>
          <div className="footer__placeholders">
            <span>Mobile apps planned after website approval</span>
            <span>Demo photography: Unsplash</span>
          </div>
        </div>
        <div className="footer__links">
          {footerGroups.map((group) => (
            <div key={group.title}>
              <h3>{group.title}</h3>
              <ul>
                {group.links.map((item) => {
                  const label = typeof item === "string" ? item : item.label;
                  const destination = typeof item === "string" ? null : item.destination;
                  return (
                  <li key={label}>
                    {label === "Discover" ? (
                      <Link href="/discover">{label}</Link>
                    ) : label === "Partner with us" ? (
                      <Link href="/login?role=merchant&continue=partner">{label}</Link>
                    ) : label === "Account" ? (
                      <Link href="/login">{label}</Link>
                    ) : label === "Orders" ? (
                      <Link href="/orders">{label}</Link>
                    ) : label === "Offers" ? (
                      <Link href="/discover">Offers</Link>
                    ) : label === "Popular food" ? (
                      <Link href="/discover">Popular food</Link>
                    ) : label === "How it works" ? (
                      <Link href="#how-it-works">{label}</Link>
                    ) : label === "Requirements" ? (
                      <Link href="#requirements">{label}</Link>
                    ) : label === "Help & support" ? (
                      <Link href="#support">{label}</Link>
                    ) : label === "About" ? (
                      <Link href="#about">{label}</Link>
                    ) : label === "Careers" ? (
                      <Link href="#careers">{label}</Link>
                    ) : label === "Contact" ? (
                      <Link href="#contact">{label}</Link>
                    ) : label === "Partner information" ? (
                      <Link href="/partner/compliance">{label}</Link>
                    ) : label === "Restaurant and hotel support" ? (
                      <Link href="/partner/compliance">{label}</Link>
                    ) : label === "Order issues" ? (
                      <Link href="/orders">{label}</Link>
                    ) : label === "Accessibility" ? (
                      <Link href="#accessibility">{label}</Link>
                    ) : label === "Partner with us" ? (
                      <Link href="/login?role=merchant&continue=partner">{label}</Link>
                    ) : label === "Restaurant and hotel support" ? (
                      <Link href="/partner/compliance">{label}</Link>
                    ) : label === "Help centre" ? (
                      <Link href="#support">{label}</Link>
                    ) : label === "Order issues" ? (
                      <Link href="/orders">{label}</Link>
                    ) : destination ? (
                      destination.startsWith("/") || destination.startsWith("#") ? (
                        <Link href={destination}>{label}</Link>
                      ) : (
                        <a href={destination} target="_blank" rel="noreferrer">{label}</a>
                      )
                    ) : (
                      <span>{label}</span>
                    )}
                  </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="footer__bottom">
        <span>Product environment</span>
        <nav aria-label="Legal placeholders">
          <Link href="#privacy">Privacy</Link>
          <Link href="#terms">Terms</Link>
          <Link href="#accessibility">Accessibility</Link>
        </nav>
      </div>
    </footer>
  );
}
