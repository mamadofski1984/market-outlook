"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { AppLink as Link } from "./AppLink";
import { Icon } from "./Icon";
import styles from "./MarketConstellation.module.css";

const markets = [
  { id: "macro", label: "اقتصاد کلان", route: "macro", color: "#a0e8ff", description: "روند تورم، شاخص قیمت مصرف‌کننده و نماگرهای اقتصاد ایران و جهان را بررسی کنید." },
  { id: "equities", label: "بازار سهام", route: "equities", color: "#66ffe3", description: "شاخص‌های بورس، صورت‌های مالی شرکت‌ها و گزارش‌های کدال را در کنار هم ببینید." },
  { id: "commodities", label: "بورس کالا و انرژی", route: "commodities", color: "#ffb989", description: "قیمت و روند کالاهای پایه و فلزات صنعتی را دنبال کنید و به نمای نفت برنت دسترسی داشته باشید." },
  { id: "gold-fx", label: "طلا، ارز و کالاها", route: "gold-fx", color: "#ffe09b", description: "روند قیمت طلا، دلار و سایر دارایی‌های مرتبط را در بازارهای داخلی و جهانی مقایسه کنید." },
  { id: "housing", label: "بازار مسکن", route: "housing", color: "#b9b5ff", description: "شاخص‌های قیمت مسکن و تغییرات دوره‌ای آن‌ها را بررسی کنید." },
  { id: "money-flow", label: "جریان پول", route: "money-flow", color: "#78f3da", description: "جابه‌جایی سرمایه میان بازارها و روند اوراق اخزا را دنبال کنید." },
];

const asset = (file: string) => (process.env.NEXT_PUBLIC_PAGES_DEMO === "1" ? "/market-outlook" : "") + "/images/entrance/" + file + ".webp";

export function MarketConstellation() {
  const [stage, setStage] = useState<"entry" | "welcome" | "projection">("entry");
  const [selected, setSelected] = useState<number | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const cards = useRef<HTMLDivElement>(null);
  const market = selected === null ? null : markets[selected];

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    if (preference.matches) { setStage("projection"); return; }
    const welcome = window.setTimeout(() => setStage("welcome"), 2000);
    const projection = window.setTimeout(() => setStage("projection"), 4500);
    return () => { clearTimeout(welcome); clearTimeout(projection); };
  }, []);

  useEffect(() => {
    if (selected !== null) title.current?.focus({ preventScroll: true });
  }, [selected]);

  function closePreview() {
    const index = selected;
    setSelected(null);
    requestAnimationFrame(() => {
      if (index !== null) cards.current?.querySelectorAll("button")[index]?.focus();
    });
  }

  return <div className={styles.scene} data-stage={stage} data-preview={Boolean(market)}
    style={{ "--background": `url("${asset("entrance-bg")}")` } as CSSProperties}
    onKeyDown={event => { if (event.key === "Escape" && market) closePreview(); }}>
    <div className={styles.ambience} aria-hidden="true">
      <div className={styles.grid} />
      {Array.from({ length: 24 }, (_, index) => <i key={index} style={{
        left: (index * 67.91 % 100) + "%", top: (index * 36.77 % 100) + "%",
        animationDelay: -(index % 12) / 3 + "s",
      }} />)}
    </div>
    <Link className={styles.skip} href="/dashboard">ورود مستقیم به داشبورد ←</Link>
    <div className={styles.glass} aria-hidden="true" />
    {stage === "welcome" && <section className={styles.welcome} aria-label="خوش‌آمدگویی">
      <Icon name="logo" size={42} />
      <h1>به چشم‌انداز بازارها خوش آمدید</h1>
      <p>پلتفرم یکپارچه تحلیل بنیادی و داده‌محور بازارهای ایران و جهان</p>
      <button type="button" onClick={() => setStage("projection")}>شروع کاوش بازارها ←</button>
    </section>}
    {stage === "projection" && <section className={styles.projection} hidden={Boolean(market)} aria-label="نمای شش بازار">
      <h1>چشم‌انداز بازارها</h1>
      <div className={styles.beams} aria-hidden="true" />
      <div className={styles.cards} ref={cards}>
        {markets.map((item, index) => <button type="button" key={item.id} onClick={() => setSelected(index)}
          style={{ "--accent": item.color, "--index": index, "--turn": (index - 2.5) * 6 + "deg",
            "--lift": Math.abs(index - 2.5) * -10 + "px" } as CSSProperties}>
          <img src={asset("preview-" + item.id + "-card")} alt="" decoding="async" />
          <span>{item.label}</span>
        </button>)}
      </div>
    </section>}
    {market && <section key={market.id} className={styles.expanded} style={{ "--accent": market.color } as CSSProperties}>
      <img className={styles.backdrop} src={asset("preview-" + market.id)} alt="" decoding="async" />
      <div className={styles.panel}>
        <h1 ref={title} tabIndex={-1}>{market.label}</h1>
        <p>{market.description}</p>
        <figure className={styles.figures}>
          <svg viewBox="0 0 180 60" aria-hidden="true">
            <path d="M0 59H180 M0 39H180 M0 19H180" stroke="currentColor" opacity=".28" />
            {[22, 35, 27, 44, 39, 53, 47, 57].map((height, index) =>
              <rect key={index} x={6 + index * 22} y={59 - height} height={height} width="12" rx="2" fill="currentColor" opacity={.48 + index * .07} />)}
          </svg>
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="24" fill="none" stroke="currentColor" strokeWidth="8" opacity=".2" />
            <circle cx="32" cy="32" r="24" fill="none" stroke="currentColor" strokeWidth="8" pathLength="100"
              strokeDasharray="63 37" transform="rotate(-90 32 32)" />
          </svg>
          <figcaption>شماتیک نمودارها</figcaption>
        </figure>
        <Link className={styles.primary} href={"/markets/" + market.route}>ورود به بخش {market.label} ←</Link>
        {market.id === "commodities" && <Link href="/markets/oil">مشاهدهٔ نفت برنت</Link>}
        <button className={styles.back} type="button" onClick={closePreview}>بازگشت به نمای ۶ بازار</button>
        <div className={styles.switcher} role="group" aria-label="انتخاب بازار">
          {markets.map((item, index) => <button type="button" key={item.id} aria-pressed={index === selected}
            onClick={() => setSelected(index)}>{item.label}</button>)}
        </div>
      </div>
    </section>}
  </div>;
}
