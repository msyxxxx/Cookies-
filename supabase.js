/* ============================================================
   🍪 RAWAN FAIRY COOKIES — Data Layer
   تكامل كامل مع Supabase — لا بيانات وهمية
   ============================================================ */

const SUPABASE_CONFIG = {
  url: 'https://wsubghcigqajbrarhgdb.supabase.co',
  anonKey: 'sb_publishable_bsi4RP6fwHDYQSTcumBX3A_T8MaU6ou'
};
// تحميل مكتبة Supabase
if (!window.supabase) {
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
  s.async = false;
  document.head.appendChild(s);
}

let _sb = null;
function getSB() {
  if (!_sb && window.supabase) {
    _sb = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
  }
  return _sb;
}

// تحميل مكتبة Supabase
if (!window.supabase) {
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
  s.async = false;
  document.head.appendChild(s);
}

let _sb = null;
function getSB() {
  if (!_sb && window.supabase) {
    _sb = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
  }
  return _sb;
}

// ==================== طبقة البيانات ====================
const DataService = {
  async init() {
    const sb = getSB();
    if (!sb) return false;
    try {
      const { error } = await sb.from('site_settings').select('id').limit(1);
      return !error;
    } catch { return false; }
  },

  // ---------- الإعدادات ----------
  async getSettings() {
    const sb = getSB();
    if (!sb) return null;
    const { data, error } = await sb.from('site_settings').select('*').eq('id', 1).single();
    if (error || !data) return null;
    return data;
  },

  async updateSettings(patch) {
    const sb = getSB();
    if (!sb) return { ok: false, error: 'no client' };
    const { error } = await sb.from('site_settings').update(patch).eq('id', 1);
    return { ok: !error, error: error?.message };
  },

  // ---------- المنتجات ----------
  async getProducts({ activeOnly = true } = {}) {
    const sb = getSB();
    if (!sb) return [];
    let q = sb.from('products').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: false });
    if (activeOnly) q = q.eq('is_active', true);
    const { data, error } = await q;
    if (error) { console.error(error); return []; }
    return data || [];
  },

  async saveProduct(p) {
    const sb = getSB();
    if (!sb) return { ok: false, error: 'no client' };
    const row = {
      name: p.name,
      description: p.description || '',
      price: Number(p.price) || 0,
      old_price: Number(p.old_price) || 0,
      category: p.category || 'cookies',
      emoji: p.emoji || '🍪',
      rating: Number(p.rating) || 4.5,
      reviews_count: Number(p.reviews_count) || 0,
      tag: p.tag || '',
      stock: Number(p.stock) || 0,
      images: p.images || [],
      is_active: p.is_active !== false,
      sort_order: Number(p.sort_order) || 0
    };
    if (p.id) {
      const { data, error } = await sb.from('products').update(row).eq('id', p.id).select().single();
      return { ok: !error, data, error: error?.message };
    } else {
      const { data, error } = await sb.from('products').insert(row).select().single();
      return { ok: !error, data, error: error?.message };
    }
  },

  async deleteProduct(id) {
    const sb = getSB();
    if (!sb) return false;
    const { error } = await sb.from('products').delete().eq('id', id);
    return !error;
  },

  // ---------- رفع الصور ----------
  async uploadImage(file) {
    const sb = getSB();
    if (!sb) return { ok: false, error: 'no client' };
    const ext = file.name.split('.').pop().toLowerCase();
    const filename = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const path = `products/${filename}`;
    const { error } = await sb.storage.from('product-images').upload(path, file, {
      cacheControl: '3600',
      upsert: false
    });
    if (error) return { ok: false, error: error.message };
    const { data: urlData } = sb.storage.from('product-images').getPublicUrl(path);
    return { ok: true, url: urlData.publicUrl, path };
  },

  async deleteImage(url) {
    const sb = getSB();
    if (!sb) return false;
    try {
      const marker = '/product-images/';
      const i = url.indexOf(marker);
      if (i === -1) return false;
      const path = url.substring(i + marker.length);
      const { error } = await sb.storage.from('product-images').remove([path]);
      return !error;
    } catch { return false; }
  },

  // ---------- التصنيفات ----------
  async getCategories() {
    const sb = getSB();
    if (!sb) return [];
    const { data, error } = await sb.from('categories').select('*').eq('is_active', true).order('sort_order');
    if (error) return [];
    return data || [];
  },

  // ---------- آراء العملاء ----------
  async getTestimonials() {
    const sb = getSB();
    if (!sb) return [];
    const { data, error } = await sb.from('testimonials').select('*').eq('is_active', true).order('sort_order');
    if (error) return [];
    return data || [];
  },

  async saveTestimonial(t) {
    const sb = getSB();
    if (!sb) return { ok: false };
    const row = { name: t.name, role: t.role, rating: t.rating, text: t.text, is_active: t.is_active !== false, sort_order: t.sort_order || 0 };
    const res = t.id
      ? await sb.from('testimonials').update(row).eq('id', t.id).select().single()
      : await sb.from('testimonials').insert(row).select().single();
    return { ok: !res.error, data: res.data, error: res.error?.message };
  },

  async deleteTestimonial(id) {
    const sb = getSB();
    if (!sb) return false;
    const { error } = await sb.from('testimonials').delete().eq('id', id);
    return !error;
  },

  // ---------- الطلبات ----------
  async getOrders() {
    const sb = getSB();
    if (!sb) return [];
    const { data, error } = await sb.from('orders').select('*').order('created_at', { ascending: false });
    if (error) return [];
    return data || [];
  },

  async createOrder(order) {
    const sb = getSB();
    if (!sb) return { ok: false };
    const { data, error } = await sb.from('orders').insert(order).select().single();
    return { ok: !error, data, error: error?.message };
  },

  async updateOrderStatus(id, status) {
    const sb = getSB();
    if (!sb) return false;
    const { error } = await sb.from('orders').update({ status }).eq('id', id);
    return !error;
  }
};

// ==================== المصادقة ====================
const AuthService = {
  async login(email, password) {
    const sb = getSB();
    if (!sb) return { ok: false, error: 'فشل الاتصال بالخدمة' };
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, error: error.message };
    return { ok: true, user: data.user };
  },

  async logout() {
    const sb = getSB();
    if (sb) await sb.auth.signOut();
  },

  async getCurrentUser() {
    const sb = getSB();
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
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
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
