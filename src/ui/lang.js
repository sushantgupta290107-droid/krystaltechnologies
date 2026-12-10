/* Languages through Google Translate, loaded only once someone picks one. */
const LANGS = 'en,hi,pa,bn,gu,mr,ta,te,kn,ml,or,ur';

function setCookie(lang) {
  const value = lang === 'en' ? '' : `/en/${lang}`;
  const expires = lang === 'en' ? '; expires=Thu, 01 Jan 1970 00:00:00 GMT' : '';
  document.cookie = `googtrans=${value}; path=/${expires}`;
  const host = location.hostname;
  if (host.includes('.') && !/^\d+(\.\d+){3}$/.test(host)) {
    document.cookie = `googtrans=${value}; path=/; domain=.${host.replace(/^www\./, '')}${expires}`;
  }
}

let loading = false;
function load() {
  if (loading) return;
  loading = true;
  window.krystalTranslate = () => {
    try {
      new window.google.translate.TranslateElement({ pageLanguage: 'en', includedLanguages: LANGS, autoDisplay: false }, 'gt');
    } catch {
      /* the page stays in English */
    }
  };
  const s = document.createElement('script');
  s.src = 'https://translate.google.com/translate_a/element.js?cb=krystalTranslate';
  s.async = true;
  document.head.appendChild(s);
}

export function initLang() {
  // one picker in the bar on wide screens, one in the menu on small ones; they stay in step
  const sels = [...document.querySelectorAll('select[data-lang]')];
  if (!sels.length) return;
  const current = (document.cookie.match(/(?:^|;\s*)googtrans=\/en\/([a-z-]+)/i) || [])[1] || 'en';
  const known = [...sels[0].options].some((o) => o.value === current) ? current : 'en';
  sels.forEach((s) => (s.value = known));
  if (known !== 'en') load();
  for (const sel of sels) sel.addEventListener('change', () => {
    const lang = sel.value;
    sels.forEach((s) => (s.value = lang));
    setCookie(lang);
    if (lang === 'en') {
      location.reload();
      return;
    }
    const combo = document.querySelector('.goog-te-combo');
    if (combo) {
      combo.value = lang;
      combo.dispatchEvent(new Event('change'));
    } else load();
  });
}
