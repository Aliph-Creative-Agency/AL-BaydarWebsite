import { config } from 'dotenv'
import { website } from './site'
import { supabaseStore } from './store'
config({ path: '.env', quiet: true })
const app = await website(supabaseStore(), process.argv.includes('--production'))
const port = Number(process.env.PORT || 4180)
app.listen(port, process.env.HOST || '127.0.0.1', () =>
  console.log('Al Baydar http://localhost:' + port),
)
