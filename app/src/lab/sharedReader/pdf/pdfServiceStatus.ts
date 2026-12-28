/** What a PDF's account services say while they come up (usePdfOriginalServices); any other text says why they did not. */
export const PDF_SERVICES_PREPARING = 'Preparing highlights and AI…'
export const PDF_SERVICES_SAVING = 'Saving this PDF to your account…'
export const pdfServicesFailed = (status: string | undefined): boolean => !!status && status !== PDF_SERVICES_PREPARING && status !== PDF_SERVICES_SAVING
