// Support / Offering configuration (see docs/kami-shrine-support-spec-v0.1.md).
// Buy Me a Coffee page is ready, but keep `enabled: false` until payout settings
// and final publication checks are confirmed by the operator.
// Never store payment API keys or secrets here.
window.SUPPORT_CONFIG = Object.freeze({
  enabled: false,
  provider: 'buymeacoffee', // Allowed values: 'buymeacoffee' | 'kofi' | 'stripe'
  url: 'https://buymeacoffee.com/kami_x_nihongo',
  allowedHosts: Object.freeze({
    buymeacoffee: Object.freeze(['buymeacoffee.com', 'www.buymeacoffee.com']),
    kofi: Object.freeze(['ko-fi.com', 'www.ko-fi.com']),
    stripe: Object.freeze(['buy.stripe.com'])
  })
});
