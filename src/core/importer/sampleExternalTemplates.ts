/**
 * Free, MIT-licensed sample external invitation templates for testing and demonstrating
 * the Mendaraa Template Importer conversion pipeline.
 */

export const SAMPLE_EXTERNAL_JSON_FILENAME = 'garden-velvet-wedding-external.json';

export const SAMPLE_EXTERNAL_JSON_TEMPLATE = {
  schema: 'open-invite-schema/v2',
  metadata: {
    name: 'Garden Velvet Wedding',
    description:
      'A free MIT-licensed external multi-section wedding invitation JSON with editorial typography, countdown, venue details, and RSVP.',
    category: 'luxury',
    eventType: 'wedding',
    version: '1.0.0',
    author: 'OpenInvite Community',
    tags: ['luxury', 'wedding', 'floral', 'editorial'],
    sourceUrl: 'https://github.com/open-invite-templates/garden-velvet',
    repository: 'https://github.com/open-invite-templates/garden-velvet',
    license: {
      spdx: 'MIT',
      name: 'MIT License',
      author: 'OpenInvite Community',
      repository: 'https://github.com/open-invite-templates/garden-velvet',
      attributionRequired: true,
      commercialUseAllowed: true,
      modificationAllowed: true,
      redistributionAllowed: true,
    },
  },
  palette: {
    primary: '#7c5c3e',
    secondary: '#d8c3a5',
    accent: '#9c6644',
    background: '#faf6f0',
    surface: '#ffffff',
    text: '#221d18',
    muted: '#6f655c',
  },
  fonts: {
    heading: 'Cormorant Garamond',
    body: 'Plus Jakarta Sans',
  },
  sections: [
    {
      name: 'Cover',
      transition: 'fade',
      background: '#faf6f0',
      elements: [
        {
          type: 'eyebrow',
          name: 'Invitation Eyebrow',
          text: 'TOGETHER WITH THEIR FAMILIES',
          frame: { x: 212, y: 84, width: 600, height: 34 },
          style: { color: '#7c5c3e', fontSize: 13, letterSpacing: 4, textAlign: 'center' },
          animation: { preset: 'fadeIn', duration: 650, delay: 80 },
        },
        {
          type: 'heading',
          name: 'Couple Display Title',
          text: 'Clara & Adrian',
          frame: { x: 162, y: 132, width: 700, height: 96 },
          style: { color: '#221d18', fontSize: 68, fontWeight: 600, textAlign: 'center' },
          animation: { preset: 'slideUp', duration: 850, delay: 200 },
        },
        {
          type: 'paragraph',
          name: 'Wedding Date Subtitle',
          text: 'Saturday, 14 November 2026 • Ubud Botanical Pavilion, Bali',
          frame: { x: 212, y: 242, width: 600, height: 42 },
          style: { color: '#6f655c', fontSize: 16, textAlign: 'center' },
          animation: { preset: 'fadeIn', duration: 750, delay: 340 },
        },
        {
          type: 'divider',
          name: 'Gold Hairline Divider',
          frame: { x: 352, y: 312, width: 320, height: 18 },
          style: { color: '#9c6644' },
        },
        {
          type: 'countdown',
          name: 'Wedding Countdown',
          label: 'Counting Down To Forever',
          targetDate: '2026-11-14T09:00:00.000Z',
          frame: { x: 232, y: 356, width: 560, height: 112 },
          animation: { preset: 'zoomIn', duration: 700, delay: 420 },
        },
        {
          type: 'cta',
          name: 'Open Invitation Button',
          label: 'Open Invitation',
          action: 'next-page',
          frame: { x: 392, y: 506, width: 240, height: 50 },
          style: { backgroundColor: '#7c5c3e', color: '#ffffff', borderRadius: 999 },
          animation: { preset: 'slideUp', duration: 650, delay: 540 },
        },
        {
          type: 'webgl-confetti-cannon',
          name: 'Unsupported External 3D Widget',
          frame: { x: 0, y: 0, width: 200, height: 200 },
        },
      ],
    },
    {
      name: 'Event & RSVP',
      transition: 'slide-up',
      background: '#f5efe6',
      elements: [
        {
          type: 'heading',
          name: 'Schedule Heading',
          text: 'Ceremony & Dinner',
          frame: { x: 162, y: 56, width: 700, height: 68 },
          style: { color: '#221d18', fontSize: 44, textAlign: 'center' },
          animation: { preset: 'fadeIn', duration: 700 },
        },
        {
          type: 'event',
          name: 'Ceremony Details',
          title: 'Garden Vows & Candlelight Reception',
          date: 'Saturday, 14 November 2026',
          time: '16:30 — 22:00 WITA',
          venue: 'Ubud Botanical Pavilion',
          address: 'Jl. Raya Sanggingan No. 88, Ubud, Bali',
          frame: { x: 212, y: 146, width: 600, height: 196 },
          animation: { preset: 'slideUp', duration: 750, delay: 120 },
        },
        {
          type: 'rsvp-form',
          name: 'Guest RSVP Card',
          heading: 'Kindly Reply',
          subtitle: 'Please confirm your attendance by 1 November 2026.',
          frame: { x: 232, y: 372, width: 560, height: 340 },
          animation: { preset: 'fadeIn', duration: 800, delay: 240 },
        },
      ],
    },
  ],
};

export const SAMPLE_EXTERNAL_HTML_FILENAME = 'minimal-botanical-invite.html';

export const SAMPLE_EXTERNAL_HTML_TEMPLATE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Minimal Botanical Engagement</title>
  <meta name="author" content="OpenInvite HTML Collective" />
  <meta name="license" content="CC0-1.0" />
  <meta name="description" content="Clean HTML/CSS botanical engagement invitation package." />
  <style>
    :root {
      --primary: #4a5d4e;
      --secondary: #d5dfd7;
      --accent: #7f9a83;
      --background: #f7f9f7;
      --text: #1c241e;
    }
  </style>
</head>
<body>
  <section style="background-color: #f7f9f7;">
    <p style="color: #4a5d4e; text-align: center;">ENGAGEMENT CELEBRATION</p>
    <h1 style="color: #1c241e; text-align: center;">Nadia &amp; Dimas</h1>
    <p style="color: #4a5d4e; text-align: center;">Sunday, 20 December 2026 • Glasshouse Conservatory</p>
    <hr />
    <button style="background-color: #4a5d4e; color: #ffffff;">View Details</button>
  </section>
  <section style="background-color: #eef3ef;">
    <h2 style="color: #1c241e; text-align: center;">Confirm Attendance</h2>
    <form></form>
  </section>
</body>
</html>`;
