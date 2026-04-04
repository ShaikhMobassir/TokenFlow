const { createClient } = require('@supabase/supabase-js')
const dotenv = require('dotenv')

dotenv.config({ path: 'c:/Users/anam/Downloads/Tokenflow/.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY // Use service_role to bypass RLS for debugging
const supabase = createClient(supabaseUrl, supabaseKey)

async function test() {
  const { data, error } = await supabase.from('feedbacks').select('*')
  console.log('FEEDBACKS:', data)
  if (error) console.error('ERROR:', error)
}
test()
