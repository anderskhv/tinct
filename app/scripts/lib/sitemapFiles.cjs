/**
 * The sitemap is an index (/sitemap.xml) of four child sitemaps since 10 Dec 2026 (generate-sitemap.cjs). Everything
 * that needs "the URLs the sitemap lists" reads them here, so no reader depends on which child a page is in.
 */
const fs = require('fs')
const path = require('path')

/** The child sitemaps, in the order the index names them. */
const SITEMAP_CHILDREN = ['sitemap-core.xml', 'sitemap-priority.xml', 'sitemap-chapters.xml', 'sitemap-nudansk.xml']
const SITEMAP_INDEX = 'sitemap.xml'

const isSitemapIndex = xml => /<sitemapindex[\s>]/.test(xml)
const locsOf = xml => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1])

/** A sitemap's entries, { loc, lastmod } in order. */
function urlEntries(xml) {
  return [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)].map(match => ({ loc: match[1], lastmod: match[2] || '' }))
}

/**
 * The XML of every sitemap that lists pages, joined: a plain sitemap's own text, or an index's children read from the
 * same folder (by file name; the index names them by address). `file` is a sitemap or sitemap index on disk.
 */
function readSitemapXml(file) {
  const xml = fs.readFileSync(file, 'utf8')
  if (!isSitemapIndex(xml)) return xml
  return locsOf(xml).map(loc => fs.readFileSync(path.join(path.dirname(file), path.basename(new URL(loc).pathname)), 'utf8')).join('\n')
}

/** As readSitemapXml, over HTTP: `fetchText(url)` resolves to a sitemap's text. Children are fetched from `origin`. */
async function fetchSitemapXml(origin, fetchText) {
  const xml = await fetchText(`${origin}/${SITEMAP_INDEX}`)
  if (!isSitemapIndex(xml)) return xml
  const children = []
  for (const loc of locsOf(xml)) children.push(await fetchText(`${origin}${new URL(loc).pathname}`))
  return children.join('\n')
}

module.exports = { SITEMAP_CHILDREN, SITEMAP_INDEX, isSitemapIndex, locsOf, urlEntries, readSitemapXml, fetchSitemapXml }
