// Fetches an image while reporting how much of it has arrived, from 0 to 1.
export async function download(path: string, signal: AbortSignal, report: (part: number) => void) {
  const res = await fetch(path, { signal })
  if (!res.ok || !res.body) throw Error('Image unavailable')
  const total = Number(res.headers.get('content-length'))
  const reader = res.body.getReader()
  const chunks: BlobPart[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    size += value.length
    if (total) report(Math.min(1, size / total))
  }
  return new Blob(chunks, { type: res.headers.get('content-type') || 'image/webp' })
}
