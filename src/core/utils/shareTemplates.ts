export interface ShareMessagePreset {
  id: string;
  name: string;
  body: string;
}

export const DEFAULT_SHARE_MESSAGE_TEMPLATE = `Kepada Yth. {{guest.name}},

Dengan penuh kebahagiaan, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri acara {{event.name}}.

Berikut tautan undangan digital khusus untuk Anda:
{{invitation.url}}

Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Anda berkenan hadir dan memberikan doa restu.

Terima kasih.`;

export const SHARE_MESSAGE_PRESETS: ShareMessagePreset[] = [
  {
    id: 'islami-formal',
    name: 'Islami & Formal',
    body: `Assalamu'alaikum Wr. Wb.

Kepada Yth. {{guest.name}},
Tanpa mengurangi rasa hormat, perkenankan kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri acara {{event.name}}.

Berikut tautan undangan digital Anda:
{{invitation.url}}

Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir dan memberikan doa restu.

Wassalamu'alaikum Wr. Wb.`,
  },
  {
    id: 'elegan-nasional',
    name: 'Elegan / Nasional',
    body: DEFAULT_SHARE_MESSAGE_TEMPLATE,
  },
  {
    id: 'santai-sahabat',
    name: 'Santai / Sahabat',
    body: `Halo {{guest.name}}!

Kami mau mengundang kamu untuk ikut merayakan {{event.name}}.
Detail acara, lokasi, dan konfirmasi kehadiran (RSVP) bisa langsung dilihat di link undangan khusus buat kamu:

{{invitation.url}}

Ditunggu kehadirannya ya!`,
  },
  {
    id: 'english-formal',
    name: 'English Formal',
    body: `Dear {{guest.name}},

You are warmly invited to celebrate {{event.name}}.
Please open your personalized invitation and confirm your attendance here:

{{invitation.url}}

We look forward to celebrating this special day with you.`,
  },
];

export function renderShareMessage(
  template: string,
  vars: {
    guestName: string;
    guestGroup?: string;
    eventName: string;
    invitationUrl: string;
  }
): string {
  const source = template.trim() || DEFAULT_SHARE_MESSAGE_TEMPLATE;
  return source
    .replace(/\{\{\s*guest\.name\s*\}\}/gi, vars.guestName)
    .replace(/\{\{\s*guest\.group\s*\}\}/gi, vars.guestGroup || 'Guest')
    .replace(/\{\{\s*event\.name\s*\}\}/gi, vars.eventName)
    .replace(/\{\{\s*invitation\.url\s*\}\}/gi, vars.invitationUrl);
}

export function buildWhatsAppShareUrl(message: string, rawPhone?: string): string {
  const digits = (rawPhone || '').replace(/[^\d]/g, '');
  const normalizedPhone = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  const encoded = encodeURIComponent(message);
  return normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}
