/* Contact: the map loads only when asked for, and the quote form posts to the host's
   form handler, with WhatsApp as the way out if that is not available. */
const MAP = 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3424.4787910408573!2d75.86438061453916!3d30.873289081588667!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x391a830b8004fdb7%3A0x8bb9d628dd16584c!2sNew%20Janta%20Nagar%2C%20Ludhiana%2C%20Punjab%20141003!5e0!3m2!1sen!2sin!4v1684305417855!5m2!1sen!2sin';
const PHONE = '919815023846';

export function initContact() {
  const btn = document.getElementById('map-btn');
  const map = document.getElementById('map');
  btn?.addEventListener('click', () => {
    if (!map.firstChild) {
      const f = document.createElement('iframe');
      f.src = MAP;
      f.title = 'Map of New Janta Nagar, Ludhiana';
      f.loading = 'lazy';
      f.referrerPolicy = 'no-referrer-when-downgrade';
      map.append(f);
    }
    const show = map.hidden;
    map.hidden = !show;
    btn.setAttribute('aria-expanded', String(show));
    btn.textContent = show ? 'Hide the map' : 'Show the map here';
  });

  const form = document.getElementById('quote');
  const status = document.getElementById('quote-status');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    if (data.get('bot-field')) return;
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    status.textContent = 'Sending your request.';
    try {
      const res = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(data).toString(),
      });
      if (!res.ok) throw new Error(String(res.status));
      const name = String(data.get('name') || '').trim();
      form.reset();
      status.textContent = `Sent. Thank you${name ? `, ${name}` : ''}: Krystal will call you back.`;
    } catch {
      const msg = [
        'Hi Krystal Technologies, I would like a quote.',
        `Need: ${data.get('need')}`,
        `Name: ${data.get('name')}`,
        `Phone: ${data.get('phone')}`,
        data.get('email') ? `Email: ${data.get('email')}` : '',
        data.get('city') ? `City: ${data.get('city')}` : '',
        data.get('message') ? `Details: ${data.get('message')}` : '',
      ].filter(Boolean).join('\n');
      const a = document.createElement('a');
      a.href = `https://wa.me/${PHONE}?text=${encodeURIComponent(msg)}`;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = 'send it on WhatsApp instead';
      status.replaceChildren('The form could not be sent from here. You can ', a, '.');
    } finally {
      submit.disabled = false;
    }
  });
}
