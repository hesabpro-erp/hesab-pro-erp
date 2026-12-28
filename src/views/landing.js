import { doc, publicNav, publicFooter, esc, globeIcon } from './layout.js';
import { money, num, arShortDate } from '../format.js';

function bars(series, cls = 'mini-bars') {
  const max = Math.max(...series.map((s) => s.total), 1);
  return `<div class="${cls}">
      ${series
        .map((s) => {
          const h = Math.max(8, Math.round((s.total / max) * 100));
          return `<span style="height:${h}%" title="${esc(arShortDate(s.day))} · ${esc(money(s.total))}"></span>`;
        })
        .join('\n      ')}
    </div>`;
}

const PHOTOS = { 1: 'phone', 2: 'laptop', 3: 'headphones', 4: 'printer' };

export function landingPage({ kpis, series, topProducts }) {
  const body = `${publicNav({ active: 'الرئيسية' })}
<main id="top">
  <section class="hero">
    <div class="hero-inner">
      <div class="hero-copy">
        <h1>تحكم في حساباتك ومخزنك<br />من مكان واحد</h1>
        <p>نظام سهل وسريع على الكمبيوتر والموبايل، بالعربي والإنجليزي.</p>
        <div class="hero-actions">
          <a class="btn" href="/login">جرّب دلوقتي</a>
          <a class="btn btn-ghost" href="#features">شاهد العرض</a>
        </div>
      </div>
      <div class="hero-card">
        <div class="mini-grid">
          <div class="mini-kpi"><div class="v">${num(kpis.todaySales)} ج</div><div class="l">مبيعات اليوم</div></div>
          <div class="mini-kpi"><div class="v">${num(kpis.todayProfit)} ج</div><div class="l">صافي الربح</div></div>
          <div class="mini-kpi"><div class="v">${num(kpis.lowStock)}</div><div class="l">أصناف ناقصة</div></div>
        </div>
        ${bars(series.slice(-12))}
      </div>
    </div>
    <div class="hero-phone">
      <div class="phone-mock">
        <div class="phone-screen">
          <div class="phone-head">Sales overview</div>
          <div class="phone-rows">
            ${topProducts
              .map(
                (p) => `<div class="phone-row"><span>${esc(p.name)}</span><span class="q">${num(p.qty)}</span></div>`
              )
              .join('\n            ')}
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="products-strip">
    <div class="strip-inner">
      <div></div>
      <div class="strip-cards">
        ${topProducts
          .map((p) => {
            const photo = PHOTOS[p.id];
            return `<div class="product-card">
          <div class="product-thumb">${
            photo
              ? `<img src="/img/${photo}.jpg" alt="${esc(p.name)}" width="800" height="600" loading="lazy" />`
              : esc(p.icon)
          }</div>
          <h4>${esc(p.name)}</h4>
          <span>${num(p.qty)} ${esc(p.unit)}</span>
        </div>`;
          })
          .join('\n        ')}
      </div>
    </div>
  </section>

  <section class="section" id="features">
    <div class="section-head">
      <h2>كل حاجة محتاجها في مكان واحد</h2>
      <p>من أول فاتورة البيع لحد تقرير نهاية الشهر، النظام ماشي معاك خطوة بخطوة.</p>
    </div>
    <div class="feature-grid">
      <div class="feature"><div class="ico"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.6h12v17l-3-1.8-3 1.8-3-1.8-3 1.8z"/><path d="M9 8.4h6M9 12h6M9 15.4h3.6"/></svg></div><h3>فواتير بيع وشراء</h3><p>أصدر فاتورة في ثانية، اطبعها حرارية أو A4، وسجل الآجل والمدفوع.</p></div>
      <div class="feature"><div class="ico"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.4 20.4 8v8L12 20.6 3.6 16V8z"/><path d="M3.6 8 12 12.6 20.4 8M12 12.6v8"/></svg></div><h3>مخازن متعددة</h3><p>تابع الكميات في كل مخزن، وحوّل بين المخازن مع سجل كامل للحركة.</p></div>
      <div class="feature"><div class="ico"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V4"/><path d="M4 20h16"/><rect x="7" y="12" width="3" height="5"/><rect x="12" y="8.5" width="3" height="8.5"/><rect x="17" y="5.5" width="3" height="11.5"/></svg></div><h3>تقارير فورية</h3><p>مبيعات اليوم، أرباحك الحقيقية، والأصناف الناقصة قبل ما تخلص.</p></div>
      <div class="feature"><div class="ico"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9.4" cy="8.6" r="3.2"/><path d="M3.6 19.4c.8-3 3.2-4.6 5.8-4.6s5 1.6 5.8 4.6"/><path d="M16 5.9a3 3 0 0 1 0 5.6M17.4 15.2c1.7.5 2.8 1.9 3.2 3.9"/></svg></div><h3>صلاحيات للموظفين</h3><p>المدير يشوف كل حاجة، وأمين المخزن والمندوب يشوفوا شغلهم بس.</p></div>
    </div>
  </section>

  <section class="section" id="steps" style="padding-top:0">
    <div class="section-head">
      <h2>يشتغل من الكمبيوتر والموبايل</h2>
      <p>لوحة تحكم للمدير، وتطبيقين للموبايل لأمين المخزن ومندوب المبيعات.</p>
    </div>
    <div class="steps">
      <div class="step"><div class="n">1</div><h3>أضف أصنافك ومخازنك</h3><p>أدخل الأصناف بأسعار البيع والتكلفة، وحدد حد الطلب لكل صنف.</p></div>
      <div class="step"><div class="n">2</div><h3>سجّل البيع والاستلام</h3><p>الكاشير أو المندوب يسجل الفاتورة، وأمين المخزن يستلم ويحوّل.</p></div>
      <div class="step"><div class="n">3</div><h3>تابع من لوحة التحكم</h3><p>تشوف المبيعات والربح والمخزون لحظة بلحظة من أي جهاز.</p></div>
    </div>
  </section>

  <section class="section" id="reports" style="padding-top:0">
    <div class="card" style="padding:26px">
      <div class="card-head">
        <h3 style="font-size:20px">الأداء خلال 14 يوم</h3>
        <span class="muted">إجمالي المبيعات ${esc(money(series.reduce((a, s) => a + s.total, 0)))}</span>
      </div>
      <div class="chart" style="height:180px">
        ${series
          .map((s, i) => {
            const max = Math.max(...series.map((x) => x.total), 1);
            const h = Math.max(8, Math.round((s.total / max) * 100));
            return `<div class="col"><div class="val">${esc(num(s.total))}</div><div class="bar" style="height:${h}%"></div><div class="cap">${esc(arShortDate(s.day))}</div></div>`;
          })
          .join('\n        ')}
      </div>
    </div>
  </section>

  <section class="section" id="pricing" style="padding-top:0">
    <div class="section-head">
      <h2>أسعار واضحة بدون مفاجآت</h2>
      <p>ابدأ مجانًا 14 يوم، وبعدها اختار الباقة اللي تناسب حجم شغلك.</p>
    </div>
    <div class="plans">
      <div class="plan">
        <h3>أساسي</h3>
        <div class="price">199 ج<small> / شهريًا</small></div>
        <ul><li>مخزن واحد</li><li>فاتورة وطباعة</li><li>تقرير مبيعات يومي</li><li>مستخدم واحد</li></ul>
        <a class="btn btn-outline" href="/login">ابدأ الآن</a>
      </div>
      <div class="plan highlight">
        <h3>متقدم</h3>
        <div class="price">399 ج<small> / شهريًا</small></div>
        <ul><li>مخازن غير محدودة</li><li>تطبيق الموبايل للمندوب والمخزن</li><li>تقارير أرباح ومخزون</li><li>5 مستخدمين وصلاحيات</li></ul>
        <a class="btn" href="/login">ابدأ الآن</a>
      </div>
      <div class="plan">
        <h3>شركات</h3>
        <div class="price">799 ج<small> / شهريًا</small></div>
        <ul><li>كل مميزات المتقدم</li><li>فروع متعددة وتقارير موحدة</li><li>ربط مع المحاسب</li><li>دعم أولوية</li></ul>
        <a class="btn btn-outline" href="/login">تواصل معنا</a>
      </div>
    </div>
  </section>

  <section class="section" style="padding-top:0">
    <div class="cta-band">
      <div>
        <h2>جاهز تجرب Hesab Pro ERP؟</h2>
        <p>ثلاث حسابات تجريبية جاهزة: مدير، أمين مخزن، وتاجر.</p>
      </div>
      <a class="btn" href="/login">دخول التجربة</a>
    </div>
  </section>
</main>
${publicFooter()}`;

  return doc({
    title: 'Hesab Pro ERP · تحكم في حساباتك ومخزنك من مكان واحد',
    description:
      'نظام محاسبة ومخازن عربي للمحلات والشركات: فواتير، مخزون متعدد، تقارير أرباح، وتطبيقات موبايل لأمين المخزن ومندوب المبيعات.',
    body,
    bodyClass: 'public',
  });
}
