"use client";

import { AppLink as Link } from "./AppLink";
import { usePathname, useSearchParams } from "next/navigation";
import { useId, useRef, useState } from "react";
import type { EquitiesCatalog } from "../types/equities";
import type { SidebarCatalog } from "../lib/market/service";
import { indicatorHref, navigation } from "../lib/market/navigation";
import { Icon } from "./Icon";

const icons = ["home", "macro", "charts", "gold", "flow", "equities", "housing", "scenarios"] as const;

export function Sidebar({ catalog, equities }: { catalog: SidebarCatalog; equities: EquitiesCatalog }) {
  const path = usePathname();
  const query = useSearchParams();
  const instance = useId();
  const drawer = useRef<HTMLDialogElement>(null);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});

  function links(scope: string, close?: () => void) {
    return <>
      <Link href="/" className="brand" onClick={close}>
        <span className="brand-mark"><Icon name="logo" size={24} /></span>
        <span>چشم‌انداز بازارها<small>داشبورد بین‌بازاری</small></span>
      </Link>
      <nav className="sidebar-nav" aria-label="ناوبری اصلی">
        {navigation.map(([href, label], index) => {
          const active = path === href || path.startsWith(href + "/");
          const entries = catalog[href] ?? [];
          const divider = index === 1 || index === 7 || undefined;
          const equityRoute = href === "/markets/equities";
          if (!entries.length && !equityRoute) return <Link href={href} key={href} data-divider={divider}
            aria-current={active ? "page" : undefined} onClick={close}>
            <Icon name={icons[index]} />{label}
          </Link>;

          const panelId = instance + "-" + scope + "-" + index;
          const overrideKey = path + "|" + href;
          const expanded = overrides[overrideKey] ?? active;
          const selectedId = query.get("entity_id");
          const selected = path === href ? entries.find(({ indicator, entity, entity_id }) => indicator === query.get("indicator") &&
            (selectedId ? entity_id === selectedId : !query.has("entity") || entity === query.get("entity"))) : undefined;
          return <div className="sidebar-group" key={href} data-divider={divider}>
            <button type="button" className="sidebar-toggle" aria-expanded={expanded}
              aria-controls={panelId} data-active={active || undefined}
              onClick={() => setOverrides((current) => ({ ...current, [overrideKey]: !expanded }))}>
              <Icon name={icons[index]} /><span>{label}</span>
              <svg className="sidebar-chevron" aria-hidden="true" width="14" height="14" viewBox="0 0 16 16">
                <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <ul className="sidebar-indicators" id={panelId} hidden={!expanded}>
              <li><Link href={href} onClick={close} aria-current={path === href && !query.size ? "page" : undefined}>نمای کلی بازار</Link></li>
              {equityRoute && equities.industries.map(industry => <li key={industry.id}>
                <details open={path === "/markets/equities/industry/" + industry.id ||
                  equities.companies.some(company => company.industry_id === industry.id && path === href + "/" + company.id)}>
                  <summary>{industry.name}</summary>
                  <ul className="sidebar-indicators">
                    <li><Link href={href + "/industry/" + industry.id} onClick={close}>نمای صنعت</Link></li>
                    {equities.companies.filter(company => company.industry_id === industry.id).map(company =>
                      <li key={company.id}><Link href={href + "/" + company.id} onClick={close}
                        aria-current={path === href + "/" + company.id ? "page" : undefined}>{company.ticker}</Link></li>)}
                  </ul>
                </details>
              </li>)}
              {entries.map((entry) => <li key={JSON.stringify([entry.indicator, entry.entity_id])}>
                <Link href={indicatorHref(href, entry.indicator, entry.entity, undefined, entry.entity_id)} onClick={close}
                  aria-current={entry === selected ? "page" : undefined}>
                  <span>{entry.indicator}</span><small>{entry.entity}</small>
                </Link>
              </li>)}
            </ul>
          </div>;
        })}
      </nav>
    </>;
  }

  return <>
    <aside className="sidebar">{links("desktop")}</aside>
    <button type="button" className="menu-trigger" aria-label="باز کردن منو" aria-haspopup="dialog"
      onClick={() => drawer.current?.showModal()}><Icon name="menu" size={22} /></button>
    <dialog className="drawer" ref={drawer} aria-label="منوی داشبورد" onClick={(event) => {
      if (event.target === event.currentTarget) drawer.current?.close();
    }}>
      <div className="drawer-content">
        <button className="menu-close" type="button" aria-label="بستن منو" onClick={() => drawer.current?.close()}>
          <Icon name="close" />
        </button>
        {links("mobile", () => drawer.current?.close())}
      </div>
    </dialog>
  </>;
}
