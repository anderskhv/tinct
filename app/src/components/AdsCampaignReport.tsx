import { useEffect, useState, type CSSProperties } from 'react'
import { supabase } from '../services/supabase'
import { ADS_NOFEAR_CAMPAIGN, ADS_TARGETS, adsReport, type AdsReport, type AdsReportLine, type AdsRow } from '../utils/adsReport'

/**
 * ads_nofear: the Google Ads campaign's landings and what came of them, by keyword (utm_term) and by ad
 * (utm_content), over the dashboard's window (utils/adsReport.ts). Read with the admin's own session, as the
 * rest of /admin/metrics is; only rows whose stored touch names the campaign are fetched.
 */
export function AdsCampaignReport({ days, userId, styles }: { days: number; userId: string | undefined; styles: Record<string, CSSProperties> }) {
  const [report, setReport] = useState<AdsReport | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!userId || !supabase) return
    let cancelled = false
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
    supabase
      .from('analytics_events')
      .select('event_type,session_id,payload,created_at')
      .gte('created_at', since)
      .eq('payload->attribution->last_touch->>utm_campaign', ADS_NOFEAR_CAMPAIGN)
      .order('created_at', { ascending: true })
      .limit(10000)
      .then(({ data, error: failed }) => {
        if (cancelled) return
        if (failed) { setError(failed.message); setReport(null); return }
        setError(null)
        setReport(adsReport((data || []) as AdsRow[]))
      })
    return () => { cancelled = true }
  }, [days, userId])

  const table = (title: string, lines: AdsReportLine[]) => (
    <table style={styles.table}>
      <thead><tr><th>{title}</th><th>Landings</th><th>Second scene</th><th>AI actions per landing</th><th>Guest limit</th><th>Signups</th><th>Per 100</th></tr></thead>
      <tbody>
        {lines.map(line => (
          <tr key={line.key}>
            <td>{line.key}</td>
            <td>{line.landings}</td>
            <td>{line.secondScenePct}%</td>
            <td>{line.aiActionsPerLanding}</td>
            <td>{line.guestLimitPct}%</td>
            <td>{line.signups}</td>
            <td>{line.signupsPer100}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )

  return (
    <div style={styles.panel}>
      <h2 style={styles.heading}>Ads: {ADS_NOFEAR_CAMPAIGN}</h2>
      <p style={styles.muted}>Targets: {ADS_TARGETS.secondScenePct}% open a second scene; {ADS_TARGETS.signupsPer100} signups per 100 landings. A signup starts the 30-day Premium trial.</p>
      {error && <p style={styles.muted}>{error}</p>}
      {report && <>
        {table('Campaign', [report.total])}
        {table('Keyword', report.byTerm)}
        {table('Ad', report.byContent)}
      </>}
    </div>
  )
}
