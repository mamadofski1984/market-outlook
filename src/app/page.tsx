import { connection } from "next/server";
import { MarketChart } from "../components/MarketChart";
import { StatusCard, formatNumber } from "../components/StatusCard";
import { Icon } from "../components/Icon";
import { DailyMarketBrief } from "../features/daily-market-brief/DailyMarketBrief";
import { EconomicNewsFeed } from "../features/economic-news/EconomicNewsFeed";
import { getOverview } from "../lib/market/service";
import { MarketCover } from "../components/MarketCover";
import { EducationalBox } from "../components/EducationalBox";
import { AppLink as Link } from "../components/AppLink";

type ComparisonGroup = Pick<Awaited<ReturnType<typeof getOverview>>, "cards" | "comparison">;

function MarketComparison({ cards, comparison, title }: ComparisonGroup & { title: string }) {
  return <>
    <div className="kpis">{cards.map(({ key, latest }) => {
      const points = comparison.find(({ label }) => label === key.indicator)?.points;
      const current = points?.at(-1);
      const previous = points?.at(-2);
      const trend = latest?.status === "قطعی" && current && previous && current.date === latest.date
        ? current.value > previous.value ? "up" : current.value < previous.value ? "down" : "flat"
        : undefined;
      return <StatusCard key={key.indicator} label={key.indicator} observation={latest} trend={trend} />;
    })}</div>
    <MarketChart title={title} series={comparison} mode="growth"
      note="رشد هر سری نسبت به مبنای همان بازه، فقط با مشاهدات قطعی" />
  </>;
}

export default async function Home() {
  if (process.env.NEXT_PUBLIC_PAGES_DEMO !== "1") await connection();
  const { global, macroCards, ...domestic } = await getOverview();
  const cards = [...domestic.cards, ...global.cards, ...macroCards];
  const official = cards.filter(({ latest }) => latest?.status === "قطعی").length;
  const estimates = cards.filter(({ latest }) => latest?.status === "تخمینی").length;
  const latestDate = cards.flatMap(({ latest }) => latest ? [latest.date] : []).sort().at(-1);
  return <div className="stack dashboard">
    <section className="hero market-visual">
      <MarketCover name="home" eager />
      <div className="hero-content">
        <span className="hero-context"><Icon name="logo" size={17} /> نمای کلی بازارها</span>
        <h1>به پلتفرم هوشمند<br className="hero-break" /> چشم‌انداز بازارها خوش آمدید</h1>
        <p>روند بازارهای ایران و جهان را در یک نگاه دنبال کنید.</p>
        <div className="actions"><a href="#text-guide"><Icon name="book" />راهنمای متنی</a><a href="#video-guide"><Icon name="play" />راهنمای ویدیویی</a></div>
      </div>
      <dl className="pulse" aria-label="نبض بازار">
        <div><dt>شاخص رسمی</dt><dd>{formatNumber(official)}</dd></div>
        <div><dt>برآورد هوش مصنوعی</dt><dd>{formatNumber(estimates)}</dd></div>
        {latestDate && <div><dt>آخرین دورهٔ مشاهده</dt><dd><bdi>{latestDate}</bdi></dd></div>}
      </dl>
    </section>
    <section className="stack market-section" aria-labelledby="domestic-title">
      <header className="market-banner market-banner-domestic market-visual">
        <MarketCover name="macro" />
        <div className="market-banner-copy">
          <h2 id="domestic-title">بازارهای داخلی</h2>
          <p>بورس، اخزا، شاخص قیمت مصرف‌کننده، طلا، ارز و مسکن</p>
          <nav className="market-cover-links" aria-label="بازارهای داخلی">
            <Link href="/markets/macro">اقتصاد کلان</Link><Link href="/markets/equities">بورس</Link>
            <Link href="/markets/gold">طلا</Link><Link href="/markets/housing">مسکن</Link>
          </nav>
        </div>
      </header>
      <MarketComparison {...domestic} title="مقایسهٔ روند بازارهای داخلی" />
    </section>
    <section className="stack market-section" aria-labelledby="global-title">
      <header className="market-banner market-banner-global market-visual">
        <MarketCover name="global" />
        <div className="market-banner-copy">
          <h2 id="global-title">بازارهای جهانی</h2>
          <p>کالاهای پایه و داده‌های مرجع اقتصاد آمریکا</p>
          <nav className="market-cover-links" aria-label="بازارهای جهانی">
            <Link href="/markets/silver">نقره</Link><Link href="/markets/commodities">کالا و فلزات</Link>
            <Link href="/markets/oil">نفت برنت</Link>
          </nav>
        </div>
      </header>
      <MarketComparison {...global} title="مقایسهٔ روند کالاهای جهانی" />
      <section className="stack macro-strip" aria-labelledby="global-macro-title">
        <h3 id="global-macro-title">شاخص‌های مرجع اقتصاد آمریکا</h3>
        <div className="kpis kpis-reference">{macroCards.map(({ key, latest }) =>
          <StatusCard key={key.indicator} label={key.indicator} observation={latest} />
        )}</div>
      </section>
    </section>
    <div className="two-columns"><DailyMarketBrief /><EconomicNewsFeed items={[]} /></div>
    <div className="two-columns"><EducationalBox topic="home" id="text-guide" />
      <section className="panel guide" id="video-guide"><h2>راهنمای ویدیویی</h2><p>ویدیوی راهنما هنوز منتشر نشده است.</p></section></div>
  </div>;
}
