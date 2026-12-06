/* ============================================================
   Seller details shown on the legal pages, the pricing page and the footer.
   One place to edit.
   Values in [brackets] are placeholders and are highlighted on the pages.
   ============================================================ */
export const LEGAL = {
  product: 'EngLean',
  seller: 'Valeriia Balakirieva',
  country: 'Ukraine',
  address: 'Kharkiv, Ukraine',
  email: 'hello@englean.app',
  updated: '7 December 2026',
  /** Age from which a person may use the Service without a parent's consent. */
  consentAge: 16,
  /** Payments: Telegram Stars through the EngLean bot. */
  processor: 'Telegram Stars',
  processorUrl: 'https://telegram.org/tos/stars',
}

export const isPlaceholder = (v: string) => v.startsWith('[')
