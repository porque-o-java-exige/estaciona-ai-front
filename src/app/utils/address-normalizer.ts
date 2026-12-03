const LOGRADOURO_EXPANSIONS: Array<[RegExp, string]> = [
  [/\bav\.?\b/g, 'avenida'],
  [/\br\.?\b/g, 'rua'],
  [/\bal\.?\b/g, 'alameda'],
  [/\bpc\.?\b/g, 'praca'],
  [/\bpca\.?\b/g, 'praca'],
  [/\bpraca\b/g, 'praca'],
  [/\best\.?\b/g, 'estrada'],
  [/\btrav\.?\b/g, 'travessa'],
  [/\btv\.?\b/g, 'travessa'],
  [/\brod\.?\b/g, 'rodovia'],
  [/\blg\.?\b/g, 'largo'],
  [/\bjd\.?\b/g, 'jardim'],
  [/\bvl\.?\b/g, 'vila'],
  [/\bpq\.?\b/g, 'parque'],
  [/\bsta\.?\b/g, 'santa'],
  [/\bsto\.?\b/g, 'santo'],
  [/\bs\.?\b/g, 'sao'],
  [/\bdr\.?\b/g, 'doutor'],
  [/\bdra\.?\b/g, 'doutora'],
  [/\bprof\.?\b/g, 'professor'],
  [/\bprofa\.?\b/g, 'professora'],
];

/**
 * Formats an address for display/storage with expanded street prefixes.
 */
export function formatCanonicalAddress(rawAddress: string): string {
  const cleaned = rawAddress
    .replace(/,\s*Brasil$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return '';
  }

  return cleaned
    .replace(/(^|,\s*)av\.?\s+/gi, '$1Avenida ')
    .replace(/(^|,\s*)r\.?\s+/gi, '$1Rua ')
    .replace(/(^|,\s*)al\.?\s+/gi, '$1Alameda ')
    .replace(/(^|,\s*)p[cç]a?\.?\s+/gi, '$1Praça ')
    .replace(/(^|,\s*)est\.?\s+/gi, '$1Estrada ')
    .replace(/(^|,\s*)trav\.?\s+/gi, '$1Travessa ')
    .replace(/(^|,\s*)tv\.?\s+/gi, '$1Travessa ')
    .replace(/(^|,\s*)rod\.?\s+/gi, '$1Rodovia ')
    .replace(/(^|,\s*)lg\.?\s+/gi, '$1Largo ');
}

/**
 * Normalizes an address or query string by stripping accents, punctuation,
 * and expanding common Portuguese street abbreviations.
 */
export function normalizeAddressForSearch(text: string): string {
  let normalized = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[.,\-/()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  for (const [pattern, replacement] of LOGRADOURO_EXPANSIONS) {
    normalized = normalized.replace(pattern, replacement);
  }

  return normalized.replace(/\s+/g, ' ').trim();
}
