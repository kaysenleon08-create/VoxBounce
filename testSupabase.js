const { createClient } = require('@supabase/supabase-js')

const supabaseUrl = 'https://hifpzpaqtcwrlsgfjnfs.supabase.co' // replace with your Project URL
const supabaseAnonKey = 'sb_publishable_UN7zevaSx_nDbNdbk8uFNQ_A4h1pYiQ' // replace with your anon key

const supabase = createClient(supabaseUrl, supabaseAnonKey)

supabase.from('profiles').select('*').then(console.log)