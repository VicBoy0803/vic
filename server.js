const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const http = require('http');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static files — including /images folder for local media
app.use(express.static('public'));
// Also expose /images route explicitly for clarity
app.use('/images', express.static(path.join(__dirname, 'public', 'images')));

const dataDir = path.join(__dirname, 'data');
const imagesDir = path.join(__dirname, 'public', 'images');

// Make sure images dir exists
if (!fs.existsSync(imagesDir)) fs.mkdirSync(imagesDir, { recursive: true });

function readJSON(file) {
  try {
    const full = path.join(dataDir, file);
    if (!fs.existsSync(full)) return ['settings.json','analytics.json'].includes(file) ? {} : [];
    return JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch (e) { return ['settings.json','analytics.json'].includes(file) ? {} : []; }
}
function writeJSON(file, data) {
  fs.writeFileSync(path.join(dataDir, file), JSON.stringify(data, null, 2), 'utf8');
}

// ── SSE (real-time sync) ─────────────────────────────────────
const sseClients = [];
function broadcast(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (let i = sseClients.length - 1; i >= 0; i--) {
    try { sseClients[i].write(msg); } catch (e) { sseClients.splice(i, 1); }
  }
}
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  sseClients.push(res);
  res.write('event: connected\ndata: {}\n\n');
  req.on('close', () => { const i = sseClients.indexOf(res); if (i !== -1) sseClients.splice(i, 1); });
});

// ── MEDIA — list & upload images/videos ──────────────────────
app.get('/api/media', (req, res) => {
  try {
    const files = fs.readdirSync(imagesDir).filter(f => {
      const ext = path.extname(f).toLowerCase();
      return ['.jpg','.jpeg','.png','.gif','.webp','.mp4','.mov','.webm','.avi'].includes(ext);
    });
    const media = files.map(f => {
      const ext = path.extname(f).toLowerCase();
      const isVideo = ['.mp4','.mov','.webm','.avi'].includes(ext);
      const stat = fs.statSync(path.join(imagesDir, f));
      return { name: f, url: '/images/' + f, type: isVideo ? 'video' : 'image', size: stat.size, mtime: stat.mtime };
    });
    res.json(media);
  } catch(e) { res.json([]); }
});

// Upload base64 file
app.post('/api/media/upload', (req, res) => {
  try {
    const { name, data, mime } = req.body;
    if (!name || !data) return res.status(400).json({ error: 'Nom et données requis' });
    const safeName = name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = path.join(imagesDir, safeName);
    const base64Data = data.replace(/^data:[^;]+;base64,/, '');
    fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
    const isVideo = ['.mp4','.mov','.webm','.avi'].includes(path.extname(safeName).toLowerCase());
    broadcast('media_added', { name: safeName, url: '/images/' + safeName, type: isVideo ? 'video' : 'image' });
    res.json({ success: true, url: '/images/' + safeName, name: safeName });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// Delete media file
app.delete('/api/media/:name', (req, res) => {
  try {
    const safeName = req.params.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = path.join(imagesDir, safeName);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    broadcast('media_deleted', { name: safeName });
    res.json({ success: true });
  } catch(e) { res.status(500).json({ error: e.message }); }
});

// ── PRODUCTS ─────────────────────────────────────────────────
app.get('/api/products', (req, res) => res.json(readJSON('products.json')));
app.get('/api/products/:id', (req, res) => {
  const p = readJSON('products.json').find(p => p.id === req.params.id);
  p ? res.json(p) : res.status(404).json({ error: 'Produit non trouvé' });
});
app.post('/api/products', (req, res) => {
  const products = readJSON('products.json');
  const np = { id: 'p' + Date.now(), rating: 4.5, reviews: 0, currency: 'FCFA', ...req.body };
  products.push(np);
  writeJSON('products.json', products);
  broadcast('products_updated', { action: 'added', product: np });
  res.json({ success: true, product: np });
});
app.put('/api/products/:id', (req, res) => {
  const products = readJSON('products.json');
  const idx = products.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Produit non trouvé' });
  products[idx] = { ...products[idx], ...req.body };
  writeJSON('products.json', products);
  broadcast('products_updated', { action: 'updated', product: products[idx] });
  res.json(products[idx]);
});
app.delete('/api/products/:id', (req, res) => {
  const products = readJSON('products.json').filter(p => p.id !== req.params.id);
  writeJSON('products.json', products);
  broadcast('products_updated', { action: 'deleted', id: req.params.id });
  res.json({ success: true });
});

// ── ORDERS ───────────────────────────────────────────────────
app.get('/api/orders', (req, res) => res.json(readJSON('orders.json')));
app.post('/api/orders', (req, res) => {
  const orders = readJSON('orders.json');
  const no = { id: 'ORD-' + Date.now(), date: new Date().toISOString(), status: 'pending', ...req.body };
  orders.push(no);
  writeJSON('orders.json', orders);
  const a = readJSON('analytics.json');
  a.totalOrders = orders.length;
  a.totalRevenue = orders.reduce((s, o) => s + (o.total || 0), 0);
  writeJSON('analytics.json', a);
  broadcast('new_order', no);
  res.json({ success: true, order: no });
});
app.put('/api/orders/:id', (req, res) => {
  const orders = readJSON('orders.json');
  const idx = orders.findIndex(o => o.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Commande non trouvée' });
  orders[idx] = { ...orders[idx], ...req.body };
  writeJSON('orders.json', orders);
  broadcast('order_updated', orders[idx]);
  res.json(orders[idx]);
});
app.delete('/api/orders/:id', (req, res) => {
  writeJSON('orders.json', readJSON('orders.json').filter(o => o.id !== req.params.id));
  broadcast('order_deleted', { id: req.params.id });
  res.json({ success: true });
});

// ── ANALYTICS ────────────────────────────────────────────────
app.get('/api/analytics', (req, res) => {
  const a = readJSON('analytics.json');
  const orders = readJSON('orders.json');
  a.totalOrders = orders.length;
  a.totalRevenue = orders.reduce((s, o) => s + (o.total || 0), 0);
  a.pendingOrders = orders.filter(o => o.status === 'pending').length;
  res.json(a);
});

// ── SETTINGS ─────────────────────────────────────────────────
app.get('/api/settings', (req, res) => res.json(readJSON('settings.json')));
app.put('/api/settings', (req, res) => {
  const updated = { ...readJSON('settings.json'), ...req.body };
  writeJSON('settings.json', updated);
  broadcast('settings_updated', updated);
  res.json(updated);
});

// ── AUTH ─────────────────────────────────────────────────────
app.post('/api/auth', (req, res) => {
  const s = readJSON('settings.json');
  const validCode = s.adminCode || 'admin1234';
  res.json(req.body.code === validCode ? { success: true } : { success: false });
});

// Change admin code (requires current code)
app.post('/api/auth/change', (req, res) => {
  const { currentCode, newCode } = req.body;
  const s = readJSON('settings.json');
  const validCode = s.adminCode || 'admin1234';
  if (currentCode !== validCode) return res.status(401).json({ error: 'Code actuel incorrect' });
  if (!newCode || newCode.length < 4) return res.status(400).json({ error: 'Nouveau code trop court (min 4 caractères)' });
  s.adminCode = newCode;
  writeJSON('settings.json', s);
  res.json({ success: true });
});

app.listen(PORT, () => {
  const s = readJSON('settings.json');
  console.log(`\n✨ Boutique Gold & Lux → http://localhost:${PORT}`);
  console.log(`📁 Dossier images  → ${imagesDir}`);
  console.log(`🔑 Code admin      → ${s.adminCode || 'admin1234'}\n`);
});
