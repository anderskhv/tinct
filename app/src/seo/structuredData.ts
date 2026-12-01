/**
 * Schema.org structured data for Tinct's public pages (SEO audit, 1 Dec 2026), as `<script type="application/ld+json">`
 * bodies. Only facts the pages already state: names, addresses, descriptions. `<` is escaped so a value can never
 * close the script element.
 */

export const SITE_ORIGIN = 'https://tinct.app'

/** A JSON-LD script body: JSON with `<` escaped. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

/** A BreadcrumbList from the home page down: each step's name and absolute URL. */
export function breadcrumbList(steps: ReadonlyArray<{ name: string; url: string }>): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: steps.map((step, index) => ({ '@type': 'ListItem', position: index + 1, name: step.name, item: step.url })),
  }
}

/** A collection page (/modern-english, /nudansk, /shakespeare) and its breadcrumb: Tinct, then the page. */
export function collectionJsonLd(page: { url: string; name: string; description: string; inLanguage: string; breadcrumb: string }): string {
  return jsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage', '@id': `${page.url}#page`, url: page.url, name: page.name, description: page.description,
        inLanguage: page.inLanguage, isPartOf: { '@type': 'WebSite', '@id': `${SITE_ORIGIN}/#website`, name: 'Tinct', url: `${SITE_ORIGIN}/` },
      },
      breadcrumbList([{ name: 'Tinct', url: `${SITE_ORIGIN}/` }, { name: page.breadcrumb, url: page.url }]),
    ],
  })
}
