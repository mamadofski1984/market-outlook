import guide from "../../data/published/educational_guide.json";

const lessons = {
  home: ["نمای کلی بازارها", "رشد درصدی نسبت به مبنا", "تغییر نسبت به مشاهده قطعی قبل", "بازهٔ نمودار", "ناوبری و جست‌وجو"],
  macro: ["کلان", "شاخص قیمت مصرف‌کننده", "نرخ CPI آمریکا", "نرخ بهره بین بانکی آمریکا", "بازده اوراق ۱۰ ساله"],
  "money-flow": ["جریان پول", "میانگین نرخ اخزا", "خالص جریان پول — سهام", "خالص جریان پول — اخزا", "خالص جریان پول — صندوق‌های طلا", "ارزش معاملات — سهام", "ارزش معاملات — اخزا", "ارزش معاملات — صندوق‌های طلا", "نسبت خالص جریان سهام به ارزش معاملات روز", "نسبت خالص جریان اخزا به ارزش معاملات روز", "نسبت خالص جریان صندوق‌های طلا به ارزش معاملات روز"],
  gold: ["قیمت طلای ۱۸ عیار", "انس جهانی طلا"],
  "gold-fx": ["طلا، ارز و کامودیتی", "قیمت طلای ۱۸ عیار", "انس جهانی طلا", "دلار بازار آزاد", "دلار رسمی", "شاخص کامودیتی‌ها"],
  silver: ["انس جهانی نقره"],
  equities: ["سهام، کالا و انرژی", "شاخص کل بورس", "شاخص هم‌وزن", "ارزش معاملات بازار سهام", "حجم معاملات بازار سهام", "بورس کالا", "بورس انرژی", "ارزش معاملات کالا", "ارزش معاملات انرژی"],
  commodities: ["بورس کالا", "شاخص کامودیتی‌ها", "انس جهانی مس", "ارزش معاملات کالا"],
  oil: ["نفت برنت", "بورس انرژی", "ارزش معاملات انرژی"],
  housing: ["مسکن", "میانگین قیمت هر مترمربع"],
  pharma: ["صنعت دارو", "شاخص صنعت دارو"],
  dbalk: ["دبالک", "شاخص‌های عمومی شرکت", "شاخص‌های تخصصی شرکت دارویی", "درآمد عملیاتی", "سود ناخالص", "سود عملیاتی", "سود خالص", "حاشیه سود خالص", "جریان نقد عملیاتی", "بازده حقوق صاحبان سهام", "حاشیه سود ناخالص دارویی", "دوره وصول مطالبات", "نسبت بدهی / تأمین مالی سرمایه در گردش"],
  company: ["تاریخچه مشاهدات", "شاخص‌های عمومی شرکت"],
  "data-charts": ["داده‌ها و نمودارها", "بازهٔ نمودار", "رشد درصدی نسبت به مبنا"],
  scenarios: ["سناریوها"],
} satisfies Record<string, (keyof typeof guide)[]>;

export type Lesson = keyof typeof lessons;

export function EducationalBox({ topic, id, indicators = [] }: { topic: Lesson; id?: string; indicators?: readonly string[] }) {
  const entries = new Set([...lessons[topic], ...indicators]);
  const title = topic === "home" ? "راهنمای خواندن داشبورد و شاخص‌ها" : "راهنمای آموزشی شاخص و بازار";
  return <details className="panel educational-box" id={id} dir="rtl">
    <summary>{title}</summary>
    {[...entries].flatMap((name) => {
      const entry = Object.hasOwn(guide, name) ? guide[name as keyof typeof guide] : undefined;
      if (!entry) return [];
      const [definition, example, application] = entry;
      return [<details key={name} className="educational-entry">
        <summary>{name}</summary>
        <dl>
          <dt>تعریف آموزشی</dt><dd>{definition}</dd>
          <dt>فرمول و مثال</dt><dd>{example}</dd>
          <dt>کاربرد</dt><dd>{application}</dd>
        </dl>
      </details>];
    })}
  </details>;
}
