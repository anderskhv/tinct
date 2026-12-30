/**
 * How long before free Premium ends a reader is told (Anders, 30 Dec 2026: the
 * first warnings fall on 2 January for Premium ending on 5 January; earlier
 * 4 days, 24 Dec 2026). One number for the trial-ending email
 * (worker/lifecycle/rules.ts) and the in-app "Free Premium ends on …" note
 * (lab/planNotes.ts), so the two always start together.
 *
 * Shared by the Worker and the reader bundle: keep this file free of imports.
 */
export const FREE_PREMIUM_ENDING_DAYS = 3
