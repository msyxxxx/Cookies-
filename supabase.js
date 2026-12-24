/* ============================================================
   🍪 RAWAN FAIRY COOKIES — Data Layer v3 (Non-Blocking)
   لا يُعلّق الواجهة أبداً + يعمل مع Publishable Key
   ============================================================ */

const SUPABASE_CONFIG = {
  url: 'https://wsubghcigqajbrarhgdb.supabase.co',
  anonKey: 'sb_publishable_bsi4RP6fwHDYQSTcumBX3A_T8MaU6ou'
};

let _sb = null;
let _sdkLoaded = false;
let _sdkLoading = null;

// تحميل SDK مرة واحدة فقط
function loadSDK() {
  if (_sdkLoaded && window.supabase) return Promise.resolve(true);
  if (_sdkLoading) return _sdkLoading;
  _sdkLoading = new Promise(resolve => {
    if (window.supabase) { _sdkLoaded = true; return resolve(true); }
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    s.onload = () => { _sdkLoaded = true; resolve(true); };
    s.onerror = () => resolve(false);
    document.head.appendChild(s);
    // timeout 8 ثوانٍ
    setTimeout(() => resolve(!!window.supabase), 8000);
  });
  return _sdkLoading;
}

async function getSB() {
  if (_sb) return _sb;
  const ok = await loadSDK();
  if (!ok || !window.supabase) return null;
  try {
    _sb = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
    return _sb;
  } catch (e) {
    console.error('[Supabase] init failed:', e);
    return null;
  }
}

// طلب مع timeout
async function withTimeout(promise, ms = 6000) {
  return Promise.race([
    promise,
    new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))
  ]);
}

// ==================== طبقة البيانات ====================
const DataService = {
  ready: false,
  error: null,

  async init() {
    try {
      const sb = await withTimeout(getSB(), 8000);
      if (!sb) { this.error = 'SDK تعذر تحميله'; return false; }
      const { error } = await withTimeout(
        sb.from('site_settings').select('id').eq('id', 1).limit(1),
        6000
      );
      if (error) { this.error = error.message; return false; }
      this.ready = true;
      return true;
    } catch (e) {
      this.error = e.message || 'unknown';
      return false;
    }
  },

  async getSettings() {
    try {
      const sb = await getSB(); if (!sb) return null;
      const { data } = await withTimeout(
        sb.from('site_settings').select('*').eq('id', 1).single()
      );
      return data || null;
    } catch { return null; }
  },

  async updateSettings(patch) {
    try {
      const sb = await getSB(); if (!sb) return { ok: false };
      const { error } = await withTimeout(sb.from('site_settings').update(patch).eq('id', 1));
      return { ok: !error, error: error?.message };
    } catch (e) { return { ok: false, error: e.message }; }
  },

  async getProducts({ activeOnly = true } = {}) {
    try {
      const sb = await getSB(); if (!sb) return [];
      let q = sb.from('products').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: false });
      if (activeOnly) q = q.eq('is_active', true);
      const { data } = await withTimeout(q);
      return data || [];
    } catch { return []; }
  },

  async saveProduct(p) {
    try {
      const sb = await getSB(); if (!sb) return { ok: false };
      const row = {
        name: p.name, description: p.description || '',
        price: Number(p.price) || 0, old_price: Number(p.old_price) || 0,
        category: p.category || 'cookies', emoji: p.emoji || '🍪',
        rating: Number(p.rating) || 4.5, reviews_count: Number(p.reviews_count) || 0,
        tag: p.tag || '', stock: Number(p.stock) || 0,
        images: p.images || [], is_active: p.is_active !== false,
        sort_order: Number(p.sort_order) || 0
      };
      const res = p.id
        ? await withTimeout(sb.from('products').update(row).eq('id', p.id).select().single())
        : await withTimeout(sb.from('products').insert(row).select().single());
      return { ok: !res.error, data: res.data, error: res.error?.message };
    } catch (e) { return { ok: false, error: e.message }; }
  },

  async deleteProduct(id) {
    try {
      const sb = await getSB(); if (!sb) return false;
      const { error } = await withTimeout(sb.from('products').delete().eq('id', id));
      return !error;
    } catch { return false; }
  },

  async uploadImage(file) {
    try {
      const sb = await getSB(); if (!sb) return { ok: false, error: 'no client' };
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
      const path = `products/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await withTimeout(
        sb.storage.from('product-images').upload(path, file, { cacheControl: '3600', upsert: false }),
        30000
      );
      if (error) return { ok: false, error: error.message };
      const { data } = sb.storage.from('product-images').getPublicUrl(path);
      return { ok: true, url: data.publicUrl, path };
    } catch (e) { return { ok: false, error: e.message }; }
  },

  async getCategories() {
    try {
      const sb = await getSB(); if (!sb) return [];
      const { data } = await withTimeout(
        sb.from('categories').select('*').eq('is_active', true).order('sort_order')
      );
      return data || [];
    } catch { return []; }
  },

  async getTestimonials() {
    try {
      const sb = await getSB(); if (!sb) return [];
      const { data } = await withTimeout(
        sb.from('testimonials').select('*').eq('is_active', true).order('sort_order')
      );
      return data || [];
    } catch { return []; }
  },

  async saveTestimonial(t) {
    try {
      const sb = await getSB(); if (!sb) return { ok: false };
      const row = { name: t.name, role: t.role, rating: t.rating, text: t.text, is_active: true };
      const res = t.id
        ? await withTimeout(sb.from('testimonials').update(row).eq('id', t.id).select().single())
        : await withTimeout(sb.from('testimonials').insert(row).select().single());
      return { ok: !res.error, data: res.data, error: res.error?.message };
    } catch (e) { return { ok: false, error: e.message }; }
  },

  async deleteTestimonial(id) {
    try {
      const sb = await getSB(); if (!sb) return false;
      const { error } = await withTimeout(sb.from('testimonials').delete().eq('id', id));
      return !error;
    } catch { return false; }
  },

  async getOrders() {
    try {
      const sb = await getSB(); if (!sb) return [];
      const { data } = await withTimeout(
        sb.from('orders').select('*').order('created_at', { ascending: false })
      );
      return data || [];
    } catch { return []; }
  },

  async createOrder(order) {
    try {
      const sb = await getSB(); if (!sb) return { ok: false };
      const { data, error } = await withTimeout(
        sb.from('orders').insert(order).select().single()
      );
      return { ok: !error, data, error: error?.message };
    } catch (e) { return { ok: false, error: e.message }; }
  },

  async updateOrderStatus(id, status) {
    try {
      const sb = await getSB(); if (!sb) return false;
      const { error } = await withTimeout(sb.from('orders').update({ status }).eq('id', id));
      return !error;
    } catch { return false; }
  }
};

// ==================== المصادقة ====================
const AuthService = {
  async login(email, password) {
    const sb = await getSB();
    if (!sb) return { ok: false, error: 'تعذّر الاتصال بالخدمة' };
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, error: error.message };
    return { ok: true, user: data.user };
  },

  async logout() {
    const sb = await getSB();
    if (sb) await sb.auth.signOut();
  },

  async getCurrentUser() {
    const sb = await getSB();
    if (!sb) return null;
    const { data } = await sb.auth.getUser();
    return data?.user || null;
  },

  async isAuthenticated() {
    const user = await this.getCurrentUser();
    return !!user;
  },

  async requireAuth() {
    const user = await this.getCurrentUser();
    if (!user) {
      location.replace('login.html');
      return null;
    }
    return user;
  }
};

// ==================== السلة ====================
const CartService = {
  get() { try { return JSON.parse(localStorage.getItem('rf_cart') || '[]'); } catch { return []; } },
  save(c) { localStorage.setItem('rf_cart', JSON.stringify(c)); },
  add(product) {
    const c = this.get();
    const e = c.find(i => i.id === product.id);
    if (e) e.qty++;
    else c.push({
      id: product.id, name: product.name,
      price: Number(product.price) || 0,
      emoji: product.emoji || '🍪',
      image: (product.images && product.images[0]) || '',
      qty: 1
    });
    this.save(c);
    return c;
  },
  updateQty(id, qty) {
    const c = this.get();
    const e = c.find(i => i.id === id);
    if (e) { if (qty <= 0) return this.remove(id); e.qty = qty; }
    this.save(c);
    return c;
  },
  remove(id) { const c = this.get().filter(i => i.id !== id); this.save(c); return c; },
  clear() { this.save([]); },
  total() { return this.get().reduce((s, i) => s + i.price * i.qty, 0); },
  count() { return this.get().reduce((s, i) => s + i.qty, 0); }
};

// ==================== أدوات ====================
const Utils = {
  formatPrice(n, currency = 'ر.س') { return `${Number(n || 0).toFixed(0)} ${currency}`; },
  esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); },
  toast(msg, type = 'success') {
    let t = document.getElementById('rfToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'rfToast';
      t.style.cssText = `position:fixed;bottom:24px;left:50%;transform:translateX(-50%) translateY(120px);
        background:#16a34a;color:#fff;padding:14px 26px;border-radius:16px;font-weight:700;
        z-index:99999;box-shadow:0 15px 50px rgba(0,0,0,.25);transition:transform .4s cubic-bezier(.4,0,.2,1);
        font-family:'Tajawal',sans-serif;direction:rtl;max-width:90vw;text-align:center;font-size:15px;`;
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.background = type === 'success' ? '#16a34a' : type === 'error' ? '#dc2626' : '#0ea5e9';
    requestAnimationFrame(() => t.style.transform = 'translateX(-50%) translateY(0)');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.style.transform = 'translateX(-50%) translateY(120px)', 2800);
  },
  async compressImage(file, maxWidth = 1200, quality = 0.85) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let { width, height } = img;
          if (width > maxWidth) { height = (height * maxWidth) / width; width = maxWidth; }
          canvas.width = width; canvas.height = height;
          canvas.getContext('2d').drawImage(img, 0, 0, width, height);
          canvas.toBlob(blob => {
            if (!blob) return reject(new Error('compress failed'));
            resolve(new File([blob], file.name, { type: 'image/jpeg' }));
          }, 'image/jpeg', quality);
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
};

window.RF = { DataService, AuthService, CartService, Utils };
