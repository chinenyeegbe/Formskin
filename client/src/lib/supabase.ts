import { createClient } from '@supabase/supabase-js'

const isDev = import.meta.env.MODE !== 'production'
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || (isDev ? 'http://localhost:3000' : '')
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || (isDev ? 'dev-key' : '')

if (!supabaseUrl || !supabaseKey) {
  // In production, enforce required envs; in dev, just warn
  const message = 'Missing Supabase environment variables'
  if (isDev) {
    console.warn(message + ' - using development fallbacks')
  } else {
    throw new Error(message)
  }
}

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
  },
})