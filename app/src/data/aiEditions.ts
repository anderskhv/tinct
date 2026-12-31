/**
 * Whether an edition is one of Tinct's own AI-written modernisations: Modern English, Moderne dansk and any later
 * modern edition in another language (registry `style: 'modern'`; a record without a style is known by its
 * `modern-<language>` key). Originals and human translations, the 1843 Danish of Fear and Trembling included, are not.
 * Anders, 30 Dec 2026: Moderne dansk is marked AI and rated as Modern English, as Modern English is.
 */
export function isAiEdition(edition: { key: string; style?: string } | null | undefined): boolean {
  if (!edition) return false
  return edition.style ? edition.style === 'modern' : /^modern-[a-z]{2,3}$/.test(edition.key)
}
