// ─────────────────────────────────────────────────────────────
//  Calz88 network — central configuration
//  Edit this file to change contact details, URLs and brand facts.
//  Everything here is used by build.mjs; no page needs editing for
//  these values.
// ─────────────────────────────────────────────────────────────

export default {
  owner: {
    // CONFIRM: shown on the About pages and in privacy notices.
    name: 'Rob Callery',
    location: 'Yorkshire, UK',
  },

  hub: {
    name: 'Calz88',
    origin: 'https://calz88.co.uk',
  },

  digital: {
    name: 'Calz88 Digital',
    tagline: 'Websites. Ideas. Real Results.',
    path: '/digital/',
  },

  northframe: {
    name: 'Northframe Aerial',
    tagline: 'A Different Perspective.',
    // Where Northframe lives in the combined build.
    basePath: '/northframe/',
    // Used by `npm run build:northframe` when it moves to its own domain.
    // e.g. 'https://northframeaerial.co.uk'
    standaloneOrigin: 'https://northframeaerial.co.uk',
    // Confirmed facts only. Do NOT add qualifications here unless held.
    credentials: ['CAA Registered', 'Commercially Insured', 'Yorkshire Based'],
    // Your CAA Operator ID, if you want it displayed (legally required on the
    // aircraft anyway). Leave '' to hide.
    operatorId: '',
    aircraft: 'DJI Mini 4K',
  },

  // Every "Email" button opens the visitor's email app addressed here.
  // Each brand pre-fills its own subject line so you can tell enquiries
  // apart (and filter them) in your inbox.
  contactEmail: 'hello@callery.co.uk',
};
