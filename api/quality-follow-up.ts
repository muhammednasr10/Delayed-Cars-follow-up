import { handleQualityFollowUpApi } from '../src/Utils/qualityFollowUpSync'

type ApiRequest = {
  method?: string
  body?: unknown
  on?: (event: string, listener: (chunk: Buffer) => void) => void
}

type ApiResponse = {
  status: (code: number) => { json: (body: unknown) => void }
}

async function rawBody(req: ApiRequest): Promise<string | null> {
  if (req.method === 'GET') return null
  if (typeof req.body === 'string') return req.body
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body)
  if (!req.on) return null
  const chunks: Buffer[] = []
  await new Promise<void>((resolve, reject) => {
    req.on?.('data', (chunk: Buffer) => chunks.push(chunk))
    req.on?.('end', () => resolve())
    req.on?.('error', reject)
  })
  return Buffer.concat(chunks).toString('utf8')
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const result = await handleQualityFollowUpApi(req.method, await rawBody(req), {
    webAppUrl: process.env.QUALITY_SHEET_WEBAPP_URL
  })
  res.status(result.status).json(result.body)
}
