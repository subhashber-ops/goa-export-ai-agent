(() => {
  const cfg = window.GOA_SITE_CONFIG || {};
  const statusLogin = document.getElementById('login-status');
  const statusDash = document.getElementById('dashboard-status');
  const loginPanel = document.getElementById('login-panel');
  const dashboard = document.getElementById('dashboard');

  if (!window.supabase || !cfg.supabaseUrl || !cfg.supabaseAnonKey) {
    if (statusLogin) statusLogin.textContent = 'Setup pending: add your Supabase Project URL and anon/public key in site-config.js. No password or secret key belongs in this file.';
    return;
  }

  const db = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  async function loadDashboard() {
    const { data: { user } } = await db.auth.getUser();
    if (!user) {
      loginPanel.classList.remove('hidden');
      dashboard.classList.add('hidden');
      return;
    }
    loginPanel.classList.add('hidden');
    dashboard.classList.remove('hidden');
    document.getElementById('signed-in-as').textContent = 'Signed in: ' + user.email;
    statusDash.textContent = 'Loading records…';

    const [enq, buy] = await Promise.all([
      db.from('enquiries').select('*').order('created_at', { ascending: false }).limit(200),
      db.from('buyers').select('id', { count: 'exact', head: true })
    ]);
    if (enq.error) {
      statusDash.textContent = 'Could not load enquiries: ' + enq.error.message;
      return;
    }
    const rows = enq.data || [];
    document.getElementById('total-enquiries').textContent = rows.length;
    document.getElementById('new-enquiries').textContent = rows.filter(x => (x.status || 'New') === 'New').length;
    document.getElementById('total-buyers').textContent = buy.error ? '—' : (buy.count ?? 0);
    const body = document.getElementById('enquiries-body');
    body.innerHTML = rows.length ? rows.map(x =>
      '<tr><td>' + esc(new Date(x.created_at).toLocaleDateString()) + '</td><td><b>' + esc(x.name) + '</b><br>' + esc(x.email) +
      '</td><td>' + esc(x.phone || 'Not provided') + '</td><td>' + esc(x.product) + '<br>' + esc(x.quantity) +
      '</td><td>' + esc(x.destination) + '</td><td>' + esc(x.status || 'New') +
      '</td><td><select aria-label="Update enquiry status" data-id="' + esc(x.id) + '">' +
      '<option ' + ((x.status || 'New') === 'New' ? 'selected' : '') + '>New</option>' +
      '<option ' + (x.status === 'Contacted' ? 'selected' : '') + '>Contacted</option>' +
      '<option ' + (x.status === 'Qualified' ? 'selected' : '') + '>Qualified</option>' +
      '<option ' + (x.status === 'Closed' ? 'selected' : '') + '>Closed</option></select></td></tr>'
    ).join('') : '<tr><td colspan="7">No enquiries saved yet.</td></tr>';

    body.querySelectorAll('select[data-id]').forEach(sel => sel.addEventListener('change', async () => {
      const { error } = await db.from('enquiries').update({ status: sel.value }).eq('id', sel.dataset.id);
      statusDash.textContent = error ? 'Update failed: ' + error.message : 'Enquiry status updated.';
      if (!error) loadDashboard();
    }));
    statusDash.textContent = 'Data loaded. Showing latest ' + rows.length + ' enquiries.';
  }

  const agentForm = document.getElementById('agent-form');
  if (agentForm) agentForm.addEventListener('submit', async e => {
    e.preventDefault();
    const status = document.getElementById('agent-status');
    const resultBox = document.getElementById('agent-result');
    const button = document.getElementById('agent-run');
    const type = document.getElementById('agent-type').value;
    const product = document.getElementById('agent-product').value.trim();
    let input_data = {};

    if (type === 'buyer_research') {
      input_data = { product, target_market: document.getElementById('agent-market').value.trim() };
      const url = document.getElementById('agent-url').value.trim();
      if (url) input_data.company_url = url;
      if (!product || !input_data.target_market) {
        status.textContent = 'Product and target market are required.';
        return;
      }
    } else if (type === 'offer_draft') {
      input_data = {
        buyer_name: document.getElementById('agent-buyer').value.trim(),
        product,
        quantity: document.getElementById('agent-quantity').value.trim(),
        currency: document.getElementById('agent-currency').value.trim(),
        unit_price: Number(document.getElementById('agent-price').value)
      };
      if (!input_data.buyer_name || !product || !input_data.quantity || !input_data.currency ||
          !Number.isFinite(input_data.unit_price) || input_data.unit_price <= 0) {
        status.textContent = 'Offer draft ke liye buyer, product, quantity, currency aur positive unit price bharna zaroori hai.';
        return;
      }
    } else {
      input_data = { product: product || 'Not specified', purpose: 'Admin review only' };
    }

    button.disabled = true;
    resultBox.textContent = '';
    status.textContent = 'Running agent securely with your current admin login…';
    try {
      const { data, error } = await db.functions.invoke('AI-agent-', { body: { agent_type: type, input_data } });
      if (error) {
        let detail = error.message || 'Function request failed.';
        if (error.context && typeof error.context.json === 'function') {
          try {
            const payload = await error.context.json();
            detail = payload.error || JSON.stringify(payload);
          } catch (_) {}
        }
        throw new Error(detail);
      }
      status.textContent = 'Agent request completed. Review the result before using it.';
      resultBox.textContent = JSON.stringify(data, null, 2);
    } catch (error) {
      status.textContent = 'Agent error: ' + (error.message || 'Please check Edge Function deployment and admin permissions.');
    } finally {
      button.disabled = false;
    }
  });

  document.getElementById('login-form').addEventListener('submit', async e => {
    e.preventDefault();
    statusLogin.textContent = 'Signing in…';
    const { error } = await db.auth.signInWithPassword({
      email: document.getElementById('login-email').value.trim(),
      password: document.getElementById('login-password').value
    });
    statusLogin.textContent = error ? error.message : 'Login successful.';
    if (!error) loadDashboard();
  });

  document.getElementById('logout-btn').addEventListener('click', async () => {
    await db.auth.signOut();
    loadDashboard();
  });
  document.getElementById('refresh-btn').addEventListener('click', loadDashboard);
  db.auth.onAuthStateChange(() => loadDashboard());
  loadDashboard();
})();