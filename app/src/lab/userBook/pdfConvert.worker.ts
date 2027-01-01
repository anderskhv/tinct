/**
 * A reader's own PDF converted to its Tinct text off the main thread (1 Jan 2027: adding a book froze the page while
 * it converted). The protocol and the work are pdfConvertProtocol.ts; pdfConvertClient.ts starts this worker and falls
 * back to the main thread when it cannot run.
 */
import { serveConversions, type Port } from './pdfConvertProtocol'

serveConversions(self as unknown as Port)
