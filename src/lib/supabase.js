import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://iyczrplccxxajazjrsnq.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml5Y3pycGxjY3h4YWphempyc25xIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ0MDQwODgsImV4cCI6MjA3OTk4MDA4OH0.vu6BNceMgs4w8fpKSB3A1W1yr0Ts4uBqlgJc_N5uWH8';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
