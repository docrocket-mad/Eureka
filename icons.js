// ═══════════════════════════════════════════════════════
// icons.js — Eureka custom icon set [ticket-1289]
//
// One coherent 24×24 line-glyph family. No emoji anywhere in the UI.
// Every glyph draws with currentColor so it picks up whatever the
// surrounding element's text colour is.
// ═══════════════════════════════════════════════════════

const ICON_PATHS = {

  // ── Core science ──
  atom: `<circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none"/>
         <ellipse cx="12" cy="12" rx="9.6" ry="4.2"/>
         <ellipse cx="12" cy="12" rx="9.6" ry="4.2" transform="rotate(60 12 12)"/>
         <ellipse cx="12" cy="12" rx="9.6" ry="4.2" transform="rotate(120 12 12)"/>`,

  radiation: `<circle cx="12" cy="12" r="1.9"/>
              <path d="M10 8.54 7 3.34a10 10 0 0 1 10 0l-3 5.2a4 4 0 0 0-4 0z" fill="currentColor" stroke="none"/>
              <path d="M10 8.54 7 3.34a10 10 0 0 1 10 0l-3 5.2a4 4 0 0 0-4 0z" fill="currentColor" stroke="none" transform="rotate(120 12 12)"/>
              <path d="M10 8.54 7 3.34a10 10 0 0 1 10 0l-3 5.2a4 4 0 0 0-4 0z" fill="currentColor" stroke="none" transform="rotate(240 12 12)"/>`,

  skull: `<path d="M12 3c-4.4 0-7.5 3-7.5 7 0 2.4 1.1 4 2.5 5v2.4A1.6 1.6 0 0 0 8.6 19h6.8a1.6 1.6 0 0 0 1.6-1.6V15c1.4-1 2.5-2.6 2.5-5 0-4-3.1-7-7.5-7z"/>
          <circle cx="9.2" cy="10.4" r="1.5" fill="currentColor" stroke="none"/>
          <circle cx="14.8" cy="10.4" r="1.5" fill="currentColor" stroke="none"/>
          <path d="M10.6 15.2v1.6M13.4 15.2v1.6"/>`,

  biohazard: `<circle cx="12" cy="12.6" r="2"/>
              <circle cx="12" cy="6.2" r="3.3"/>
              <circle cx="6.6" cy="15.4" r="3.3"/>
              <circle cx="17.4" cy="15.4" r="3.3"/>`,

  flask: `<path d="M9.4 3h5.2M10.4 3v12.4a1.6 1.6 0 0 0 3.2 0V3"/>
          <path d="M10.4 11.6h3.2"/>
          <path d="M10.4 15.4a1.6 1.6 0 0 0 3.2 0v5.2a1.6 1.6 0 0 1-3.2 0z"/>`,

  retort: `<path d="M9.4 3h5.2M10.6 3v5.5L5.7 17.3A2 2 0 0 0 7.4 20.3h9.2a2 2 0 0 0 1.7-3L13.4 8.5V3"/>
           <path d="M8.3 14h7.4"/>`,

  dna: `<path d="M8 3c0 4.5 8 4.5 8 9s-8 4.5-8 9M16 3c0 4.5-8 4.5-8 9s8 4.5 8 9"/>
        <path d="M9.3 6.6h5.4M8 12h8M9.3 17.4h5.4"/>`,

  bolt: `<path d="M13.4 2.6 5.9 13.1h4.9l-.2 8.3 7.5-10.6h-4.9z"/>`,

  fire: `<path d="M12 21.4c3.5 0 6.1-2.4 6.1-5.8 0-4.5-4.3-6.1-3.5-11.4-2.6 1-4.5 3.3-4.5 5.9 0 1.5-.9 2.2-1.7 1.5-.6-.5-.8-1.5-.8-1.5-1 1.4-1.7 3.2-1.7 5.5 0 3.4 2.6 5.8 6.1 5.8z"/>`,

  boom: `<path d="m12 2.5 2.1 5.1 5.4-1.4-3.3 4.5 4.3 3.5-5.5.6 1 5.4-4-3.8-4 3.8 1-5.4-5.5-.6 4.3-3.5-3.3-4.5 5.4 1.4z"/>`,

  bulb: `<path d="M8.5 13.9a5.5 5.5 0 1 1 7 0c-.9.8-1.3 1.6-1.4 2.7H9.9c-.1-1.1-.5-1.9-1.4-2.7z"/>
         <path d="M9.9 19h4.2M10.7 21.3h2.6"/>`,

  battery: `<rect x="2.8" y="7.4" width="15.4" height="9.2" rx="2.2"/>
            <path d="M20.8 10.6v2.8"/><path d="M6.4 10.6v2.8M10 10.6v2.8"/>`,

  gem: `<path d="M6.2 3h11.6l3.2 5.4L12 21 3 8.4z"/>
        <path d="M3 8.4h18M8.7 8.4 12 21l3.3-12.6M6.2 3l2.5 5.4M17.8 3l-2.5 5.4"/>`,

  phone: `<rect x="6.6" y="2.6" width="10.8" height="18.8" rx="2.4"/>
          <path d="M10.6 5.4h2.8"/><circle cx="12" cy="18.2" r="1"/>`,

  plane: `<path d="M10.5 2.6a1.5 1.5 0 0 1 3 0v6.1l7.5 4.3v2.4l-7.5-2.3v3.8l2.6 2v1.6L12 19.6l-4.1.9v-1.6l2.6-2v-3.8L3 15.4V13l7.5-4.3z"/>`,

  droplet: `<path d="M12 2.8c3.6 4.3 6 7.3 6 10.2a6 6 0 0 1-12 0c0-2.9 2.4-5.9 6-10.2z"/>`,

  blooddrop: `<path d="M12 2.8c3.6 4.3 6 7.3 6 10.2a6 6 0 0 1-12 0c0-2.9 2.4-5.9 6-10.2z"/>
              <circle cx="12" cy="13.6" r="2.4"/>`,

  wind: `<path d="M3 8.4h9.6a3 3 0 1 0-3-3"/><path d="M3 13h13a3 3 0 1 1-3 3"/><path d="M3 17.6h6.4"/>`,

  fog: `<path d="M3.4 8.6h17.2M5.6 12.2h13M3.4 15.8h17.2M7.6 19.4h8.8"/>`,

  cube: `<path d="M12 2.8 20.8 7.4v9.2L12 21.2 3.2 16.6V7.4z"/>
         <path d="M3.2 7.4 12 12l8.8-4.6M12 12v9.2"/>`,

  powder: `<path d="M2.8 18.6c2.4-6.4 5.4-9.6 9.2-9.6s6.8 3.2 9.2 9.6z"/>
           <path d="M2.8 18.6h18.4"/>
           <circle cx="12" cy="5.4" r="1.2"/>`,

  ice: `<rect x="4.2" y="4.2" width="15.6" height="15.6" rx="3"/>
        <path d="M4.2 12h15.6M12 4.2v15.6"/>
        <path d="m7.2 7.2 1.6 1.6"/>`,

  sparkle: `<path d="m12 2.4 1.9 6 6 1.9-6 1.9-1.9 6-1.9-6-6-1.9 6-1.9z"/>
            <path d="m18.8 16.6.6 1.8 1.8.6-1.8.6-.6 1.8-.6-1.8-1.8-.6 1.8-.6z"/>`,

  // ── Body & life ──
  bone: `<path d="m8.7 15.3 6.6-6.6"/>
         <circle cx="6.4" cy="15.1" r="2.5"/><circle cx="8.9" cy="17.6" r="2.5"/>
         <circle cx="17.6" cy="8.9" r="2.5"/><circle cx="15.1" cy="6.4" r="2.5"/>`,

  tooth: `<path d="M6.6 4.6C8 3.3 9.8 3 12 3s4 .3 5.4 1.6c1.2 1.1 1.2 3 .7 5.2-.5 2.2-.9 3.6-1.3 6.2-.3 2-.7 4-1.9 4s-1.5-2.4-1.9-4.4c-.2-1.1-.4-1.8-1-1.8s-.8.7-1 1.8c-.4 2-.7 4.4-1.9 4.4s-1.6-2-1.9-4c-.4-2.6-.8-4-1.3-6.2-.5-2.2-.5-4.1.7-5.2z"/>`,

  heart: `<path d="M12 20.4 4.7 13.1a4.8 4.8 0 0 1 7.3-6.1 4.8 4.8 0 0 1 7.3 6.1z"/>`,

  lungs: `<path d="M12 3.4v7.2"/>
          <path d="M9.6 10.6c0-1.6-1-2.6-2.2-2.6-1.6 0-2.8 1.4-3 3.4l-.7 5.5c-.2 1.8.8 3.1 2.4 3.1h1.5a2 2 0 0 0 2-2z"/>
          <path d="M14.4 10.6c0-1.6 1-2.6 2.2-2.6 1.6 0 2.8 1.4 3 3.4l.7 5.5c.2 1.8-.8 3.1-2.4 3.1h-1.5a2 2 0 0 1-2-2z"/>`,

  stomach: `<path d="M9 3.4v4.2c0 2.4-3.4 3-3.4 7 0 3.6 3 6.6 6.8 6.6 3.4 0 5.6-2.2 5.6-5 0-2.2-1.2-3.4-2.6-3.4-1 0-1.8.6-1.8 1.6"/>
            <path d="M7.4 3.4h3.2"/>`,

  ghost: `<path d="M4.6 20.6V10a7.4 7.4 0 0 1 14.8 0v10.6l-2.5-2-2.5 2-2.4-2-2.4 2-2.5-2z"/>
          <circle cx="9.6" cy="9.8" r="1.1" fill="currentColor" stroke="none"/>
          <circle cx="14.4" cy="9.8" r="1.1" fill="currentColor" stroke="none"/>`,

  laugh: `<circle cx="12" cy="12" r="9"/>
          <path d="M7.9 14.2h8.2a4.3 4.3 0 0 1-8.2 0z"/>
          <path d="M7 9.6c.6-.8 1.4-1.2 2.4-1.2M14.6 8.4c1 0 1.8.4 2.4 1.2"/>`,

  hospital: `<rect x="3.6" y="6.6" width="16.8" height="14.8" rx="2"/>
             <path d="M12 9.8v6M9 12.8h6"/>
             <path d="M8.6 6.6V3.4h6.8v3.2"/>`,

  cow: `<path d="M4.6 8.6c0-2.6 1.4-4.2 3-4.2 1.4 0 2 .8 2.4 1.6h4c.4-.8 1-1.6 2.4-1.6 1.6 0 3 1.6 3 4.2 0 1.4-.6 2.4-1.4 3v4.2a4 4 0 0 1-4 4h-3.6a4 4 0 0 1-4-4v-4.2c-.8-.6-1.4-1.6-1.4-3z"/>
         <circle cx="10" cy="11.6" r=".9" fill="currentColor" stroke="none"/>
         <circle cx="14" cy="11.6" r=".9" fill="currentColor" stroke="none"/>
         <path d="M10.4 15.8h3.2"/>`,

  rat: `<path d="M3.4 17.6c0-3.7 3-6.6 6.8-6.6 3 0 5.6 1.8 6.6 4.4l3.8 2.2H3.4z"/>
        <circle cx="7" cy="8.6" r="2.4"/>
        <path d="M20.6 17.6c1 .9 1 2.2 0 3"/>`,

  bat: `<path d="M12 8.6 9.6 5.4V8C7.4 6.6 4 6.4 2.4 8c2 .4 2.6 2 2.4 3.6 1.6-1 3.4-.6 4.4.6.8 1 1.6 2.6 2.8 2.6s2-1.6 2.8-2.6c1-1.2 2.8-1.6 4.4-.6-.2-1.6.4-3.2 2.4-3.6-1.6-1.6-5-1.4-7.2.6V5.4z"/>`,

  hero: `<path d="M12 2.8 20 5.6v6.1c0 4.6-3.2 8-8 9.5-4.8-1.5-8-4.9-8-9.5V5.6z"/>
         <path d="m12 8 1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4-2.6 1.4.5-3-2.2-2.1 3-.4z"/>`,

  // ── Nature & weather ──
  leaf: `<path d="M4.4 19.6C3 13 7.4 4.6 19.6 4.4c.2 12.2-8.4 16.6-15.2 15.2z"/>
         <path d="M9.6 14.4 19.6 4.4"/>`,

  sprout: `<path d="M12 21v-7"/>
           <path d="M12 14c0-3.4-2.4-5.4-5.6-5.4 0 3.4 2.2 5.4 5.6 5.4z"/>
           <path d="M12 14c0-4 2.6-6 6-6 0 3.8-2.6 6-6 6z"/>`,

  wheat: `<path d="M12 21V9"/>
          <path d="M12 9c0-2.3 1.6-3.9 3.5-3.9 0 2.3-1.6 3.9-3.5 3.9zM12 9c0-2.3-1.6-3.9-3.5-3.9 0 2.3 1.6 3.9 3.5 3.9z"/>
          <path d="M12 14.4c0-2.3 1.6-3.9 3.5-3.9 0 2.3-1.6 3.9-3.5 3.9zM12 14.4c0-2.3-1.6-3.9-3.5-3.9 0 2.3 1.6 3.9 3.5 3.9z"/>`,

  wave: `<path d="M2.6 8.6c1.8-1.6 3.6-1.6 5.4 0s3.6 1.6 5.4 0 3.6-1.6 5.4 0M2.6 14c1.8-1.6 3.6-1.6 5.4 0s3.6 1.6 5.4 0 3.6-1.6 5.4 0M2.6 19.4c1.8-1.6 3.6-1.6 5.4 0s3.6 1.6 5.4 0 3.6-1.6 5.4 0"/>`,

  rain: `<path d="M7.4 14.6a4.4 4.4 0 0 1 .4-8.8 5.6 5.6 0 0 1 10.6 1.8 3.6 3.6 0 0 1-.8 7z"/>
         <path d="m8.4 17.4-1 3M12 17.4l-1 3M15.6 17.4l-1 3"/>`,

  suncloud: `<circle cx="8.4" cy="8" r="3.2"/>
             <path d="M8.4 2.4v1.3M3.9 8H2.6M5.2 4.8l-.9-.9M12.5 4.8l.9-.9"/>
             <path d="M10.4 19.6a3.8 3.8 0 0 1 .4-7.6 4.8 4.8 0 0 1 9.1 1.6 3.1 3.1 0 0 1-.7 6z"/>`,

  sun: `<circle cx="12" cy="12" r="4.3"/>
        <path d="M12 2.6V5M12 19v2.4M2.6 12H5M19 12h2.4M5.4 5.4l1.7 1.7M16.9 16.9l1.7 1.7M18.6 5.4l-1.7 1.7M7.1 16.9l-1.7 1.7"/>`,

  globe: `<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><ellipse cx="12" cy="12" rx="4" ry="9"/>`,

  volcano: `<path d="M2.8 20.6 9 11h6l6.2 9.6z"/>
            <path d="M9 11V7.4h6V11"/>
            <path d="M12 7.4V3.2M8.4 5.8 7 3.4M15.6 5.8 17 3.4"/>`,

  mountain: `<path d="M2.6 20.4 9.4 7l4 6.6L16 9.4l5.4 11z"/>
             <path d="M7.2 11.2 9.4 7l2.2 4.2M14.6 11.6 16 9.4l1.4 2.2"/>`,

  rock: `<path d="M3.4 14.4 8 5.4l7.6-1.4 5 7.4-3 8.2H6z"/>
         <path d="m8 5.4 3.4 6.4 8.2-.4M11.4 11.8 6 19.6"/>`,

  sand: `<path d="M2.6 18.4c3-4.6 5.4-6.8 7.4-6.8s3 1.4 4.4 3.2 2.6 2.6 4.2 2.6c.8 0 1.6-.2 2.8-.8"/>
         <path d="M2.6 21h18.8"/>
         <circle cx="17.2" cy="6.2" r="2.9"/>`,

  comet: `<circle cx="16" cy="8" r="3.9"/>
          <path d="m11.7 11.5-8.1 8.1M9.7 8.5l-5.4 3M15.5 14.3l-3 5.4"/>`,

  rainbow: `<path d="M3 19a9 9 0 0 1 18 0"/><path d="M6.4 19a5.6 5.6 0 0 1 11.2 0"/><path d="M9.8 19a2.2 2.2 0 0 1 4.4 0"/>`,

  stink: `<path d="M7.6 21c0-2.6 1.6-3 1.6-5.6s-1.6-3-1.6-5.6M12 21c0-2.6 1.6-3 1.6-5.6S12 12.4 12 9.8M16.4 21c0-2.6 1.6-3 1.6-5.6s-1.6-3-1.6-5.6"/>`,

  firework: `<circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/>
             <path d="M12 3.6v3.8M12 16.6v3.8M3.6 12h3.8M16.6 12h3.8M6 6l2.7 2.7M15.3 15.3 18 18M18 6l-2.7 2.7M8.7 15.3 6 18"/>
             <circle cx="12" cy="2.6" r=".9" fill="currentColor" stroke="none"/>
             <circle cx="21.4" cy="12" r=".9" fill="currentColor" stroke="none"/>
             <circle cx="2.6" cy="12" r=".9" fill="currentColor" stroke="none"/>`,

  // ── Objects & industry ──
  gear: `<circle cx="12" cy="12" r="3.2"/>
         <path d="M12 2.6V5M12 19v2.4M2.6 12H5M19 12h2.4M5.4 5.4l1.7 1.7M16.9 16.9l1.7 1.7M18.6 5.4l-1.7 1.7M7.1 16.9l-1.7 1.7"/>`,

  screw: `<path d="M9 2.8h6l3 5.2-3 5.2H9L6 8z"/><path d="M12 13.2v8M9.7 21.2h4.6"/>`,

  wrench: `<path d="M15.1 3.4a6 6 0 0 0-6.5 8.4l-5.2 5.2a2 2 0 0 0 0 2.8l.8.8a2 2 0 0 0 2.8 0l5.2-5.2a6 6 0 0 0 8.4-6.5l-3.3 3.3-3.4-.6-.6-3.4z"/>`,

  magnet: `<path d="M5 19v-8a7 7 0 0 1 14 0v8h-4.6v-8a2.4 2.4 0 0 0-4.8 0v8z"/>
           <path d="M5 15.2h4.6M14.4 15.2H19"/>`,

  plug: `<path d="M9 3.4v5M15 3.4v5"/>
         <path d="M6 8.4h12v3.2a6 6 0 0 1-12 0z"/>
         <path d="M12 17.6v3.2"/>`,

  laptop: `<rect x="4.4" y="4.6" width="15.2" height="10.4" rx="1.6"/>
           <path d="M2.4 18.4h19.2L20.2 15H3.8z"/>`,

  tv: `<rect x="2.8" y="5.8" width="18.4" height="12.2" rx="2"/>
       <path d="m8.6 2.6 3.4 3.2 3.4-3.2M9 21.4h6"/>`,

  disc: `<circle cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="2.6"/>
         <path d="M12 3.2a8.8 8.8 0 0 1 7.6 4.4"/>`,

  camera: `<rect x="2.8" y="6.6" width="18.4" height="12.8" rx="2.4"/>
           <circle cx="12" cy="13" r="3.9"/>
           <path d="m8.6 6.6 1.2-2.4h4.4l1.2 2.4"/>`,

  satellite: `<path d="M4.4 19.6a8.6 8.6 0 0 1 12.2-12.2z"/>
              <circle cx="10.8" cy="13.2" r="1.5"/>
              <path d="m13.9 10.1 5.7-5.7"/>
              <path d="M15.4 3.4a5.2 5.2 0 0 1 5.2 5.2"/>`,

  pen: `<path d="m4 20 1-4.2L16.2 4.6a2.2 2.2 0 0 1 3.1 0l1.1 1.1a2.2 2.2 0 0 1 0 3.1L9.2 19z"/>
        <path d="m15.2 5.6 3.2 3.2"/>`,

  ruler: `<path d="M3.4 20.6h17.2L3.4 3.4z"/>
          <path d="M7.4 16.6h2M11 16.6h2M7.4 12.6h2"/>`,

  clipboard: `<rect x="4.6" y="4.6" width="14.8" height="16.8" rx="2"/>
              <path d="M9 4.6V3.4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1.2z"/>
              <path d="M8.6 10.4h6.8M8.6 14h6.8M8.6 17.6h4"/>`,

  scales: `<path d="M12 3.4v17.2M8 20.6h8M12 6.6l-7 2M12 6.6l7 2"/>
           <path d="M2 15.4 5 8.6l3 6.8a3 3 0 0 1-6 0zM16 15.4l3-6.8 3 6.8a3 3 0 0 1-6 0z"/>`,

  clock: `<circle cx="12" cy="12" r="9"/><path d="M12 6.6V12l3.6 2.4"/>`,

  stopwatch: `<circle cx="12" cy="13.8" r="7.4"/>
              <path d="M12 9.8v4l2.6 1.8"/>
              <path d="M9.6 2.6h4.8M12 2.6v3.8M18.8 6.4l1.6-1.6"/>`,

  thermometer: `<path d="M14.4 13.6V5a2.4 2.4 0 0 0-4.8 0v8.6a4.4 4.4 0 1 0 4.8 0z"/>
                <circle cx="12" cy="17.6" r="1.7" fill="currentColor" stroke="none"/>`,

  mirror: `<ellipse cx="12" cy="10.4" rx="6" ry="7.6"/>
           <path d="M12 18v3.2M9 21.2h6"/>
           <path d="M9.6 7.2a4 4 0 0 0-1.4 3.6"/>`,

  window: `<rect x="3.6" y="3.6" width="16.8" height="16.8" rx="1.8"/>
           <path d="M12 3.6v16.8M3.6 12h16.8"/>`,

  house: `<path d="M3.4 10.4 12 3.4l8.6 7v9.2a1.4 1.4 0 0 1-1.4 1.4H4.8a1.4 1.4 0 0 1-1.4-1.4z"/>
          <path d="M9.4 21v-6.2h5.2V21"/>`,

  factory: `<path d="M3.4 21V11l5 3.4V11l5 3.4V11l5 3.4V21z"/>
            <path d="M18.4 11V4.4h-3V11"/>`,

  crane: `<path d="M3.4 21h17.2"/>
          <path d="M7 21V5.4h12M7 9h12M19 5.4V9M13 9v4.4"/>
          <path d="M11 13.4h4"/>`,

  tower: `<path d="M4.4 21 12 3l7.6 18"/>
          <path d="M7.4 13.4h9.2M6 17.4h12"/>
          <path d="M12 3V1.4"/>`,

  statue: `<path d="M12 3.4 10.4 8h3.2z"/>
           <path d="M12 8v13M9 21h6"/>
           <path d="M12 10.4 8 6.6M12 10.4l4-6"/>
           <path d="m16 4.4 1.6-2"/>`,

  car: `<path d="M4 16.6v-3.1l1.8-4.6a2 2 0 0 1 1.9-1.3h8.6a2 2 0 0 1 1.9 1.3L20 13.5v3.1"/>
        <path d="M3.4 13.5h17.2"/>
        <circle cx="7.4" cy="17.1" r="1.9"/><circle cx="16.6" cy="17.1" r="1.9"/>`,

  vase: `<path d="M9 3h6l-1.2 2.4c2.6 1.4 4.2 4 4.2 7.2 0 4.4-2.7 7.8-6 7.8s-6-3.4-6-7.8c0-3.2 1.6-5.8 4.2-7.2z"/>
         <path d="M7.6 6.6 5 9M16.4 6.6 19 9"/>`,

  crown: `<path d="M3.4 7.4 7 12l5-7.6L17 12l3.6-4.6-1.6 12H5z"/><path d="M5 19.4h14"/>`,

  ring: `<circle cx="12" cy="14.6" r="5.6"/>
         <path d="m9 7.4 3-4 3 4"/><path d="M9 7.4h6l-3 3.4z"/>`,

  coin: `<circle cx="12" cy="12" r="8.6"/><circle cx="12" cy="12" r="4.8"/>`,

  medal: `<circle cx="12" cy="15" r="5.4"/>
          <path d="M8.7 10 6 2.8h5l2 4.5M15.3 10 18 2.8h-5"/>`,

  bandage: `<rect x="2.6" y="8.6" width="18.8" height="6.8" rx="3.4" transform="rotate(-40 12 12)"/>
            <rect x="8.8" y="8.8" width="6.4" height="6.4" rx="1.4" transform="rotate(-40 12 12)"/>`,

  pill: `<rect x="2.6" y="8.6" width="18.8" height="6.8" rx="3.4" transform="rotate(-45 12 12)"/>
         <path d="m8.4 8.4 7.2 7.2"/>`,

  bomb: `<circle cx="10.6" cy="14.6" r="6.6"/>
         <path d="m15.4 10 2.4-2.4M17.8 7.6l1.6 1.6 1.4-1.4"/>
         <path d="M19.4 9.2c1.6-1.6 1.6-4-.4-5"/>`,

  knife: `<path d="M4 15 16.6 3.4c1.6 2 1.6 6-.6 8.2L11 17z"/>
          <path d="m10 16-5.4 5.4"/>`,

  trumpet: `<path d="M20.6 7.4v9.2L13 13.8v-3.6z"/>
            <path d="M13 10.2H4.4a1.6 1.6 0 0 0 0 3.6H13"/>
            <path d="M7 10.2v3.6M10 10.2v3.6"/>`,

  broom: `<path d="M15.8 3.6 9.6 13.2"/>
          <path d="m6.2 11.6 6.2 4"/>
          <path d="m6.2 11.6-2.6 8.8 10.6-1.8-1.8-3z"/>`,

  bucket: `<path d="M4.4 7.4h15.2l-1.6 12.2a1.6 1.6 0 0 1-1.6 1.4H7.6a1.6 1.6 0 0 1-1.6-1.4z"/>
           <path d="M7.4 7.4a4.6 4.6 0 0 1 9.2 0"/>`,

  soap: `<rect x="3.4" y="11.4" width="17.2" height="8.6" rx="2.4"/>
         <path d="M8 11.4c0-3 1.8-4.6 4-4.6s4 1.6 4 4.6"/>
         <path d="M12 3.4v1.6"/>`,

  bottle: `<path d="M10 2.8h4v3l2.2 2.6a3 3 0 0 1 .7 1.9v9.3a1.6 1.6 0 0 1-1.6 1.6H8.7a1.6 1.6 0 0 1-1.6-1.6V10.3a3 3 0 0 1 .7-1.9L10 5.8z"/>
           <path d="M7.1 13.6h9.8"/>`,

  shower: `<path d="M12 3.4v3.4"/>
           <path d="M5.4 11.4a6.6 6.6 0 0 1 13.2 0z"/>
           <path d="M8.6 15v1.8M12 15.6v1.8M15.4 15v1.8M10.4 19v1.6M13.6 19v1.6"/>`,

  saltshaker: `<path d="M7.6 9.4h8.8l1 11.2H6.6z"/>
               <path d="M8.6 9.4a3.4 3.4 0 0 1 6.8 0"/>
               <path d="M10.6 5.6v.9M12 4.6v.9M13.4 5.6v.9"/>`,

  can: `<rect x="6" y="4.6" width="12" height="15" rx="1.6"/>
        <ellipse cx="12" cy="4.6" rx="6" ry="1.8"/>
        <path d="M6 9.6h12M6 14.6h12"/>`,

  jar: `<rect x="5.4" y="6.6" width="13.2" height="14.4" rx="2.4"/>
        <path d="M7.4 6.6V4.4a1 1 0 0 1 1-1h7.2a1 1 0 0 1 1 1v2.2"/>
        <path d="M5.4 11h13.2"/>`,

  cup: `<path d="M6 7.4h12l-1.3 12.2a1.6 1.6 0 0 1-1.6 1.4H8.9a1.6 1.6 0 0 1-1.6-1.4z"/>
        <path d="M5 7.4h14"/><path d="M13.6 7.4V3.6l3-1"/>`,

  milk: `<path d="M7.4 8.6h9.2l-1 11.2a1.4 1.4 0 0 1-1.4 1.2H9.8a1.4 1.4 0 0 1-1.4-1.2z"/>
         <path d="M8.6 3.4h6.8v2.4l1.2 2.8H7.4l1.2-2.8z"/>
         <path d="M7.9 14h8.2"/>`,

  wine: `<path d="M7 3.4h10l-.8 5.4a4.4 4.4 0 0 1-8.4 0z"/>
         <path d="M12 13.6v6.4M8.6 20h6.8"/>`,

  cupcake: `<path d="M6 12.6h12l-1.2 7.6a1.4 1.4 0 0 1-1.4 1.2H8.6a1.4 1.4 0 0 1-1.4-1.2z"/>
            <path d="M6.6 12.6a3.4 3.4 0 0 1 1.2-5.4 4 4 0 0 1 8.4 0 3.4 3.4 0 0 1 1.2 5.4z"/>`,

  candy: `<circle cx="12" cy="12" r="3.4"/>
          <path d="M8.6 12 4.4 8.6v6.8zM15.4 12l4.2-3.4v6.8z"/>`,

  apple: `<path d="M12 7.4c-1-1-2.2-1.6-3.6-1.6C6 5.8 4 8.2 4 12s2.6 8.6 4.8 8.6c1.2 0 2-.6 3.2-.6s2 .6 3.2.6c2.2 0 4.8-4.8 4.8-8.6s-2-6.2-4.4-6.2c-1.4 0-2.6.6-3.6 1.6z"/>
          <path d="M12 7.4V4.4c2-1 3.4-.6 3.4-.6s0 2-3.4 1z"/>`,

  banana: `<path d="M4.4 8.4c0 6.6 4.6 11 11.2 11 2.4 0 4-1.4 4-3 0-1-.7-1.6-1.6-1.6-.6 0-1 .2-1.6.2-4.6 0-8.2-3.6-8.2-8.2 0-1-.6-1.8-1.8-1.8s-2 .8-2 3.4z"/>`,

  butter: `<path d="M3.4 9.4 8 5h12.6L16 9.4z"/>
           <path d="M3.4 9.4H16v9.2H3.4z"/>
           <path d="M16 9.4 20.6 5v9.2L16 18.6z"/>`,

  balloon: `<path d="M12 2.8a6 6 0 0 1 6 6c0 3.7-3.4 7.4-6 7.4s-6-3.7-6-7.4a6 6 0 0 1 6-6z"/>
            <path d="m12 16.2-1.2 1.6h2.4z"/>
            <path d="M12 17.8c0 1.6 1.6 1.6 1.6 3.4"/>`,

  bubbles: `<circle cx="9" cy="14.2" r="4.4"/><circle cx="16.4" cy="8.6" r="3"/><circle cx="17.6" cy="16" r="2"/>`,

  melt: `<path d="M4.6 10.6a7.4 7.4 0 1 1 14.8 0c0 3.4-1.6 4.4-1.6 7.4 0 1.6-1 2.6-2.2 2.6s-2-1-2-2.4-.8-2.2-1.6-2.2-1.6.8-1.6 2.2-1 2.4-2.2 2.4-2.2-1-2.2-2.6c0-3-1.4-4-1.4-7.4z"/>`,

  pour: `<g transform="rotate(-38 11 9)"><path d="M7.6 3.4h7.2v7.4a3.6 3.6 0 0 1-7.2 0z"/></g>
         <path d="M15.6 12.6c.9 2.4.9 5.4.9 8"/>`,

  palette: `<path d="M12 3a9 9 0 0 0 0 18c1.4 0 2-1 1.6-2s.2-2 1.4-2h2A4 4 0 0 0 21 13c0-5.5-4-10-9-10z"/>
            <circle cx="8" cy="9.4" r="1.2" fill="currentColor" stroke="none"/>
            <circle cx="12.6" cy="7.4" r="1.2" fill="currentColor" stroke="none"/>
            <circle cx="7.2" cy="14.4" r="1.2" fill="currentColor" stroke="none"/>`,

  diamond: `<path d="M12 3.4 20.6 12 12 20.6 3.4 12z"/>`,

  shield: `<path d="M12 2.8 20 5.6v6.1c0 4.6-3.2 8-8 9.5-4.8-1.5-8-4.9-8-9.5V5.6z"/>`,

  warning: `<path d="M12 3.4 21.6 20.2H2.4z"/>
            <path d="M12 9.8v4.4"/>
            <circle cx="12" cy="17" r="1" fill="currentColor" stroke="none"/>`,

  // ── UI chrome ──
  microscope: `<path d="M8.4 17.4h8.2M4.6 21h14.8"/>
               <path d="M11 17.4a6.4 6.4 0 0 0 5.6-6.4"/>
               <path d="m9.4 5.4 4.4 6.6-3 2-4.4-6.6z"/>
               <path d="m11.6 2.4 2.2 3.4-2.2 1.4-2.2-3.4z"/>
               <path d="m6.4 7.4-1.6 1"/>`,

  cloud: `<path d="M7.2 18.4a4.6 4.6 0 0 1 .4-9.2 5.8 5.8 0 0 1 11 1.8 3.8 3.8 0 0 1-.8 7.4z"/>`,

  soundon: `<path d="M4 9.4h3.4L12 5.2v13.6L7.4 14.6H4z"/>
            <path d="M15.6 9.2a4 4 0 0 1 0 5.6M18.2 6.6a7.6 7.6 0 0 1 0 10.8"/>`,

  soundoff: `<path d="M4 9.4h3.4L12 5.2v13.6L7.4 14.6H4z"/>
             <path d="m16 9.6 5 4.8M21 9.6l-5 4.8"/>`,

  trash: `<path d="M3.8 6.4h16.4"/>
          <path d="M8.6 6.4V4.2a1.4 1.4 0 0 1 1.4-1.4h4a1.4 1.4 0 0 1 1.4 1.4v2.2"/>
          <path d="M6 6.4 7.1 20a1.4 1.4 0 0 0 1.4 1.3h7a1.4 1.4 0 0 0 1.4-1.3L18 6.4"/>
          <path d="M10.4 10.6v6M13.6 10.6v6"/>`,

  bug: `<rect x="7.4" y="7.6" width="9.2" height="12.4" rx="4.6"/>
        <path d="M9.4 7.6a2.6 2.6 0 0 1 5.2 0"/>
        <path d="M7.4 11.4H3.6M20.4 11.4h-3.8M7.4 15.8H4M20 15.8h-3.4M8.6 19.4l-2.4 2.2M15.4 19.4l2.4 2.2M9 4.8 7.4 3M15 4.8 16.6 3"/>`,

  book: `<path d="M4 4.4a2 2 0 0 1 2-2h13.4v16.4H6a2 2 0 0 0-2 2z"/>
         <path d="M4 4.4v16.4"/>
         <path d="M8 6.8h7.4M8 10.4h7.4"/>`,

  target: `<circle cx="12" cy="12" r="8.8"/><circle cx="12" cy="12" r="5"/>
           <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>`,

  search: `<circle cx="10.8" cy="10.8" r="7"/><path d="m15.9 15.9 4.7 4.7"/>`,

  lock: `<rect x="4.6" y="10.2" width="14.8" height="10.8" rx="2.2"/>
         <path d="M8 10.2V7.6a4 4 0 0 1 8 0v2.6"/>
         <circle cx="12" cy="15.6" r="1.3" fill="currentColor" stroke="none"/>`,

  brain: `<path d="M12 4.2v15.6"/>
          <path d="M12 5.6A3 3 0 0 0 6.6 4a2.8 2.8 0 0 0-2.4 4.2A3 3 0 0 0 4 13.4a3 3 0 0 0 2.6 4.4A2.8 2.8 0 0 0 12 17.4"/>
          <path d="M12 5.6A3 3 0 0 1 17.4 4a2.8 2.8 0 0 1 2.4 4.2A3 3 0 0 1 20 13.4a3 3 0 0 1-2.6 4.4A2.8 2.8 0 0 1 12 17.4"/>`,

  mic: `<rect x="9" y="2.6" width="6" height="11.4" rx="3"/>
        <path d="M5.6 11.4a6.4 6.4 0 0 0 12.8 0"/>
        <path d="M12 17.8v3.6M9 21.4h6"/>`,

  hourglass: `<path d="M6 2.8h12M6 21.2h12"/>
              <path d="M7.4 2.8v3.4L12 12l-4.6 5.8v3.4M16.6 2.8v3.4L12 12l4.6 5.8v3.4"/>`,

  check: `<path d="m4.6 12.6 4.8 4.8L19.4 7.4"/>`,

  refresh: `<path d="M20.4 12a8.4 8.4 0 1 1-2.6-6.1"/><path d="M20.6 3.6v5h-5"/>`,

  close: `<path d="M5.6 5.6l12.8 12.8M18.4 5.6 5.6 18.4"/>`,

  neon: `<rect x="6.4" y="7.4" width="11.2" height="9.2" rx="4.6"/>
         <path d="M12 3.2V1.6M12 22.4v-1.6M3.4 12H1.8M22.2 12h-1.6M5.6 5.6 4.4 4.4M19.6 19.6l-1.2-1.2M18.4 5.6l1.2-1.2M4.4 19.6l1.2-1.2"/>`,

  chart: `<path d="M3.4 3.4v17.2h17.2"/>
          <path d="M7.4 16.6v-4M11.4 16.6V8.6M15.4 16.6v-6M19.4 16.6V6.4"/>`,
};

const ICON_SPRITE =
  '<svg id="eureka-icon-sprite" xmlns="http://www.w3.org/2000/svg" style="display:none" aria-hidden="true">' +
  Object.keys(ICON_PATHS).map(k =>
    `<symbol id="i-${k}" viewBox="0 0 24 24">${ICON_PATHS[k]}</symbol>`
  ).join('') +
  '</svg>';


// Elements name their glyph directly via data.js `icon:`.
function iconNameFor(el) {
  if (!el) return 'flask';
  if (el.icon && ICON_PATHS[el.icon]) return el.icon;
  return el.tier === 'atom' ? 'atom' : 'flask';
}

function icon(name, cls) {
  const id = ICON_PATHS[name] ? name : 'atom';
  return `<svg class="ico${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="#i-${id}"/></svg>`;
}

function iconEl(el, cls) { return icon(iconNameFor(el), cls); }

// Static markup writes <i data-ico="book"></i>; this swaps those for real SVG
// once the DOM is up. Anything generated at runtime calls icon() directly.
function hydrateIcons(root) {
  (root || document).querySelectorAll('i[data-ico]').forEach(n => {
    n.outerHTML = icon(n.dataset.ico, n.getAttribute('class') || '');
  });
}

(function injectSprite() {
  if (typeof document === 'undefined') return;
  const go = () => {
    if (document.getElementById('eureka-icon-sprite')) return;
    document.body.insertAdjacentHTML('afterbegin', ICON_SPRITE);
  };
  if (document.body) go();
  else document.addEventListener('DOMContentLoaded', go);
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ICON_PATHS, iconNameFor, icon };
}
