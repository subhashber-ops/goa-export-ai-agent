(() => {
 const cfg = window.GOA_SITE_CONFIG || {};
 const statusLogin = document.getElementById('login-status');
 const statusDash = document.getElementById('dashboard-status');
 const loginPanel = document.getElementById('login-panel');
 const dashboard = document.getElementById('dashboard');
 if (!window.supabase || !cfg.supabaseUrl || !cfg.supabaseAnonKey) {
   statusLogin.textContent = 'Setup pending: add your Supabase Project URL and anon/public key in site-config.js. No password or secret key belongs in this file.';
   document.getElementById('login-form').addEventListener('submit', e => e.preventDefault());
   return;
 }
 const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
 const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 async function loadDashboard() {
   const {data:{user}} = await db.auth.getUser();
   if (!user) { loginPanel.classList.remove('hidden'); dashboard.classList.add('hidden'); return; }
   loginPanel.classList.add('hidden'); dashboard.classList.remove('hidden');
   document.getElementById('signed-in-as').textContent = 'Signed in: ' + user.email;
   statusDash.textContent = 'Loading records…';
   const [enq,buy] = await Promise.all([
     db.from('enquiries').select('*').order('created_at',{ascending:false}).limit(200),
     db.from('buyers').select('id',{count:'exact',head:true})
   ]);
   if (enq.error) { statusDash.textContent = 'Could not load enquiries: ' + enq.error.message; return; }
   const rows = enq.data || [];
   document.getElementById('total-enquiries').textContent = rows.length;
   document.getElementById('new-enquiries').textContent = rows.filter(x => (x.status || 'New') === 'New').length;
   document.getElementById('total-buyers').textContent = buy.error ? '—' : (buy.count ?? 0);
   const body = document.getElementById('enquiries-body');
   body.innerHTML = rows.length ? rows.map(x => '<tr><td>'+esc(new Date(x.created_at).toLocaleDateString())+'</td><td><b>'+esc(x.name)+'</b><br>'+esc(x.email)+'</td><td>'+esc(x.phone || 'Not provided')+'</td><td>'+esc(x.product)+'<br>'+esc(x.quantity)+'</td><td>'+esc(x.destination)+'</td><td>'+esc(x.status || 'New')+'</td><td><select aria-label="Update enquiry status" data-id="'+esc(x.id)+'"><option '+((x.status||'New')==='New'?'selected':'')+'>New</option><option '+(x.status==='Contacted'?'selected':'')+'>Contacted</option><option '+(x.status==='Qualified'?'selected':'')+'>Qualified</option><option '+(x.status==='Closed'?'selected':'')+'>Closed</option></select></td></tr>').join('') : '<tr><td colspan="6">No enquiries saved yet.</td></tr>';
   body.querySelectorAll('select[data-id]').forEach(sel => sel.addEventListener('change', async () => {
     const {error} = await db.from('enquiries').update({status:sel.value}).eq('id',sel.dataset.id);
     statusDash.textContent = error ? 'Update failed: '+error.message : 'Enquiry status updated.';
     if (!error) loadDashboard();
   }));
   statusDash.textContent = 'Data loaded. Showing latest ' + rows.length + ' enquiries.';
 }
 document.getElementById('login-form').addEventListener('submit', async e => {
   e.preventDefault(); statusLogin.textContent = 'Signing in…';
   const {error} = await db.auth.signInWithPassword({email:document.getElementById('login-email').value.trim(),password:document.getElementById('login-password').value});
   statusLogin.textContent = error ? error.message : 'Login successful.';
   if (!error) loadDashboard();
 });
 document.getElementById('logout-btn').addEventListener('click', async () => { await db.auth.signOut(); loadDashboard(); });
 document.getElementById('refresh-btn').addEventListener('click', loadDashboard);
 db.auth.onAuthStateChange((_event) => loadDashboard());
 loadDashboard();
})();