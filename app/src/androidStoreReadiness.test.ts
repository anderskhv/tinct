import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

// Google Play hardening for the production package app.tinct.reader (7 Dec 2026).
// The review build (app.tinct.reader.review) keeps DevTools and 127.0.0.1 cleartext for emulator acceptance.
const read = (path: string) => readFileSync(path, 'utf8')
const manifest = read('android/app/src/main/AndroidManifest.xml')

describe('Android production app', () => {
  it('does not allow http subresources in the WebView', () => {
    expect(read('capacitor.config.ts')).not.toMatch(/^\s*allowMixedContent\s*:/m)
    expect(read('capacitor.config.ts')).not.toMatch(/^\s*cleartext\s*:/m)
  })

  it('disallows cleartext traffic everywhere', () => {
    expect(manifest).toContain('android:networkSecurityConfig="@xml/network_security_config"')
    expect(manifest).toContain('android:usesCleartextTraffic="false"')
    const config = read('android/app/src/main/res/xml/network_security_config.xml')
    expect(config).toContain('<base-config cleartextTrafficPermitted="false" />')
    expect(config).not.toContain('cleartextTrafficPermitted="true"')
  })

  it('allows cleartext only to the emulator loopback in the review build', () => {
    const review = read('android/app/src/debug/res/xml/network_security_config.xml')
    expect(review).toContain('<base-config cleartextTrafficPermitted="false" />')
    expect([...review.matchAll(/<domain(?:\s[^>]*)?>([^<]+)<\/domain>/g)].map(match => match[1])).toEqual(['127.0.0.1'])
  })

  it('turns WebView remote debugging on only in the review build', () => {
    expect(read('android/app/src/main/java/app/tinct/reader/MainActivity.java'))
      .toContain('WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);')
  })

  it('keeps sign-in and reader data out of backups', () => {
    expect(manifest).toContain('android:allowBackup="false"')
    expect(manifest).toContain('android:dataExtractionRules="@xml/data_extraction_rules"')
    expect(read('android/app/src/main/java/app/tinct/reader/NativeAuthStoragePlugin.java')).toContain('getNoBackupFilesDir()')
  })
})
