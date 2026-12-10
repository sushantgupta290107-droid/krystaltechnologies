/* The brochure reader: page images in a dialog, with the PDF one tap away. */
const DOCS = {
  'company-profile': { title: 'Mactrol Refu profile', pages: 5, w: 1400, h: 1979 },
  'cranes-hoists': { title: 'Cranes, hoists and winches', pages: 2, w: 1400, h: 1812 },
  'hvac-energy': { title: 'HVAC', pages: 5, w: 1400, h: 1812 },
  'paper-mill': { title: 'Paper mills', pages: 5, w: 1400, h: 1812 },
};

export function initReader() {
  const dlg = document.getElementById('reader');
  if (!dlg || typeof dlg.showModal !== 'function') return;
  const title = document.getElementById('reader-title');
  const pdf = document.getElementById('reader-pdf');
  const pages = document.getElementById('reader-pages');
  let opener = null;

  function open(slug, from) {
    const d = DOCS[slug];
    if (!d) return;
    opener = from;
    title.textContent = d.title;
    pdf.href = `/assets/${slug}.pdf`;
    pdf.setAttribute('download', `${slug}.pdf`);
    pages.replaceChildren(...Array.from({ length: d.pages }, (_, i) => {
      const img = new Image(d.w, d.h);
      img.src = `/assets/docs/${slug}/p${i + 1}.webp`;
      img.alt = `${d.title}, page ${i + 1} of ${d.pages}`;
      img.loading = i ? 'lazy' : 'eager';
      img.decoding = 'async';
      return img;
    }));
    dlg.showModal();
    pages.scrollTop = 0;
    document.documentElement.style.overflow = 'hidden';
  }

  document.querySelectorAll('[data-doc]').forEach((b) => b.addEventListener('click', () => open(b.dataset.doc, b)));
  document.getElementById('reader-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  dlg.addEventListener('close', () => {
    document.documentElement.style.overflow = '';
    opener?.focus();
  });
}
