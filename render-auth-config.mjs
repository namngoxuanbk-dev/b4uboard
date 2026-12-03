const url = process.env.B4U_SUPABASE_URL?.trim();
const key = process.env.B4U_SUPABASE_PUBLISHABLE_KEY?.trim();

if (!url && !key) {
  process.stdout.write('window.B4U_AUTH_CONFIG = null;\n');
} else {
  const endpoint = new URL(url);
  if (endpoint.protocol !== 'https:' || !endpoint.hostname.endsWith('.supabase.co')
    || endpoint.username || endpoint.password || endpoint.pathname !== '/' || endpoint.search || endpoint.hash
    || !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key ?? '')) {
    throw new Error('Use a Supabase project URL and its public sb_publishable_ key.');
  }
  process.stdout.write('window.B4U_AUTH_CONFIG = ' + JSON.stringify({url: endpoint.origin, key}) + ';\n');
}
