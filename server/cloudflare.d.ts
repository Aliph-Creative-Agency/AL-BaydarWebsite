// The small part of the Workers runtime this project uses. The full type
// package replaces browser and Node globals that the rest of the code needs.
declare module 'cloudflare:node' {
  export function handleAsNodeRequest(port: number, request: Request): Promise<Response>
}
declare module 'cloudflare:workers' {
  export class DurableObject<Env = unknown> {
    constructor(ctx: { storage: { sql: import('./state').Sql } }, env: Env)
    protected env: Env
  }
}
