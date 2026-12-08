// Local only (never committed): the dev server without HMR, for the state page (its harness refuses the HMR socket).
import base from './vite.config'
export default async (env: any) => {
  const config: any = await (typeof base === 'function' ? (base as any)(env) : base)
  return { ...config, server: { ...(config.server || {}), hmr: false, ws: false } }
}
