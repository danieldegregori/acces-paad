// Configuración de Supabase
const SUPABASE_URL = "https://tgczrfjiwdgnwcwyaxzy.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRnY3pyZmppd2Rnbndjd3lheHp5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5MDQwMzIsImV4cCI6MjA5NTQ4MDAzMn0.MrCpfbXuHVwTvbxidUe8Szqs9zeoCcHc5qciz5CU1RI"; // Reemplaza esto con tu anon public key de Supabase

// Inicialización del cliente de Supabase
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
