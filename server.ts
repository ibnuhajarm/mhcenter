import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const JWT_SECRET = process.env.JWT_SECRET || 'sales-monitor-secret-key-v1';
const DEFAULT_ADMIN_PASSWORD = 'admin123';

// In-Memory Data Store
interface MasterSales {
  kode_sales: string;
  nama_sales: string;
  area_sales: string;
  password: string;
}

interface MasterProduk {
  kode_produk: string;
  nama_produk: string;
  harga_jual: number;
}

interface ProgramBerjalan {
  kode_produk: string;
  beli: number;
  gratis: number;
  potongan_harga: number;
}

interface StokSales {
  kode_sales: string;
  kode_produk: string;
  qty: number;
}

interface StokGudang {
  kode_gudang: string;
  kode_produk: string;
  qty: number;
}

interface TransactionItem {
  kode_produk: string;
  nama_produk: string;
  qty: number;
  harga_jual: number;
  bonus_qty?: number;
  diskon?: number;
  subtotal: number;
}

interface Transaction {
  id: string;
  type: 'sales' | 'loading';
  kode_sales: string;
  items: TransactionItem[];
  total: number;
  note?: string;
  created_at: string;
}

const db = {
  adminPassword: DEFAULT_ADMIN_PASSWORD,
  sheetConfig: {
    master_sales: '',
    master_produk: '',
    program_berjalan: '',
    stok_sales: '',
    stok_gudang: '',
  },
  lastSync: new Date().toISOString(),
  master_sales: [
    { kode_sales: '277', nama_sales: 'DIDIK YULIANTO', area_sales: 'MUH KEDIRI1', password: '12345' },
    { kode_sales: '340', nama_sales: 'AHMAD FAUZI', area_sales: 'MUH KEDIRI1', password: '12345' },
    { kode_sales: '79', nama_sales: 'BAMBANG S.', area_sales: 'MUH KEDIRI2', password: '12345' },
    { kode_sales: '101', nama_sales: 'BUDI SANTOSO', area_sales: 'MUH SURABAYA1', password: '12345' },
  ] as MasterSales[],
  master_produk: [
    { kode_produk: '315200', nama_produk: 'TORABIKA DUO 25G', harga_jual: 12000 },
    { kode_produk: '315486', nama_produk: 'KOPICUP 240ML', harga_jual: 6000 },
    { kode_produk: '370197', nama_produk: 'ROMA KELAPA 300G', harga_jual: 14000 },
    { kode_produk: '410696', nama_produk: 'BENG-BENG SHARE IT', harga_jual: 25000 },
    { kode_produk: '410721', nama_produk: 'MALKIST ABON 135G', harga_jual: 9000 },
    { kode_produk: '410764', nama_produk: 'ENERGEN VANILA 10X30G', harga_jual: 22000 },
    { kode_produk: '370068', nama_produk: 'DANCARE 800G', harga_jual: 92500 },
    { kode_produk: '316857', nama_produk: 'BURYAM NEW 120G', harga_jual: 8500 },
    { kode_produk: '370072', nama_produk: 'TORABIKA CREAMY LATTE', harga_jual: 10000 },
    { kode_produk: '370152', nama_produk: 'ASTOR DOUBLE COK LAT', harga_jual: 11000 },
  ] as MasterProduk[],
  program_berjalan: [
    { kode_produk: '370072', beli: 1, gratis: 1, potongan_harga: 0 },
    { kode_produk: '370152', beli: 1, gratis: 0, potongan_harga: 500 },
  ] as ProgramBerjalan[],
  stok_sales: [
    // Sales 277
    { kode_sales: '277', kode_produk: '315200', qty: 3 },
    { kode_sales: '277', kode_produk: '315486', qty: 12 },
    { kode_sales: '277', kode_produk: '370197', qty: 5 },
    { kode_sales: '277', kode_produk: '410696', qty: 1 },
    { kode_sales: '277', kode_produk: '410721', qty: 2 },
    { kode_sales: '277', kode_produk: '410764', qty: 2 },
    { kode_sales: '277', kode_produk: '370068', qty: 10 },
    // Sales 340
    { kode_sales: '340', kode_produk: '370152', qty: 10 },
    { kode_sales: '340', kode_produk: '370072', qty: 2 },
    { kode_sales: '340', kode_produk: '315200', qty: 5 },
    { kode_sales: '340', kode_produk: '315486', qty: 8 },
    { kode_sales: '340', kode_produk: '370068', qty: 4 },
    // Sales 79
    { kode_sales: '79', kode_produk: '370072', qty: 10 },
    { kode_sales: '79', kode_produk: '370152', qty: 15 },
    { kode_sales: '79', kode_produk: '315200', qty: 20 },
  ] as StokSales[],
  stok_gudang: [
    { kode_gudang: 'GUDANG-UTAMA', kode_produk: '315200', qty: 150 },
    { kode_gudang: 'GUDANG-UTAMA', kode_produk: '315486', qty: 300 },
    { kode_gudang: 'GUDANG-UTAMA', kode_produk: '370197', qty: 120 },
    { kode_gudang: 'GUDANG-UTAMA', kode_produk: '410696', qty: 80 },
    { kode_gudang: 'GUDANG-UTAMA', kode_produk: '410721', qty: 95 },
    { kode_gudang: 'GUDANG-UTAMA', kode_produk: '410764', qty: 110 },
    { kode_gudang: 'GUDANG-UTAMA', kode_produk: '370068', qty: 50 },
    { kode_gudang: 'GUDANG-UTAMA', kode_produk: '316857', qty: 231 },
    { kode_gudang: 'GUDANG-UTAMA', kode_produk: '370072', qty: 100 },
    { kode_gudang: 'GUDANG-UTAMA', kode_produk: '370152', qty: 100 },
  ] as StokGudang[],
  transactions: [] as Transaction[],
};

// Helper: parse CSV
function parseCsv(csvText: string): string[][] {
  const lines = csvText.split(/\r?\n/).filter(line => line.trim().length > 0);
  return lines.map(line => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  });
}

function normKey(h: string): string {
  let s = h.trim().toLowerCase();
  s = s.replace(/\([^)]*\)/g, '');
  return s.trim().replace(/\s+/g, '_');
}

function rowsToDicts(rows: string[][]): Record<string, string>[] {
  if (!rows || rows.length < 2) return [];
  const headers = rows[0].map(normKey);
  const data: Record<string, string>[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row.some(cell => cell.length > 0)) continue;
    const item: Record<string, string> = {};
    headers.forEach((h, idx) => {
      item[h] = row[idx] !== undefined ? row[idx].trim() : '';
    });
    data.push(item);
  }
  return data;
}

function toCsvUrl(url: string): string {
  if (!url) return url;
  const u = url.trim();
  if (u.includes('output=csv')) return u;
  if (u.includes('/pubhtml')) return u.split('/pubhtml')[0] + '/pub?output=csv';
  const match = u.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match) {
    return `https://docs.google.com/spreadsheets/d/${match[1]}/export?format=csv`;
  }
  return u;
}

async function fetchSheetRows(url: string): Promise<string[][]> {
  if (!url) return [];
  const csvUrl = toCsvUrl(url);
  const res = await fetch(csvUrl, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SalesMonitor/1.0)' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from Google Sheets: ${csvUrl}`);
  const text = await res.text();
  return parseCsv(text);
}

const app = express();
app.use(cors());
app.use(express.json());

// Auth helper
interface AuthUser {
  role: 'sales' | 'admin';
  kode_sales?: string;
}

function createToken(payload: Record<string, any>, hours = 24): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: `${hours}h` });
}

function verifyToken(authHeader?: string): AuthUser {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Otentikasi diperlukan');
  }
  const token = authHeader.split(' ')[1];
  try {
    return jwt.verify(token, JWT_SECRET) as AuthUser;
  } catch {
    throw new Error('Token tidak valid atau sudah expired');
  }
}

function requireSales(req: Request, res: Response, next: NextFunction) {
  try {
    const user = verifyToken(req.headers.authorization);
    if (user.role !== 'sales') {
      return res.status(403).json({ detail: 'Akses ditolak' });
    }
    (req as any).user = user;
    next();
  } catch (err: any) {
    return res.status(401).json({ detail: err.message });
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const user = verifyToken(req.headers.authorization);
    if (user.role !== 'admin') {
      return res.status(403).json({ detail: 'Akses admin ditolak' });
    }
    (req as any).admin = user;
    next();
  } catch (err: any) {
    return res.status(401).json({ detail: err.message });
  }
}

// ----------------- API Routes -----------------
const apiRouter = express.Router();

apiRouter.get('/', (req, res) => {
  res.json({ message: 'Sales Monitor API', status: 'ok' });
});

apiRouter.post('/auth/login', (req, res) => {
  const { kode_sales, password } = req.body || {};
  if (!kode_sales || !password) {
    return res.status(400).json({ detail: 'Kode sales dan password diperlukan' });
  }
  const sales = db.master_sales.find(s => s.kode_sales === String(kode_sales).trim());
  if (!sales) {
    return res.status(401).json({ detail: 'Kode sales tidak ditemukan. Pastikan admin sudah sinkronisasi data.' });
  }
  if (sales.password.trim() !== String(password).trim()) {
    return res.status(401).json({ detail: 'Password salah' });
  }
  const token = createToken({ role: 'sales', kode_sales: sales.kode_sales });
  res.json({
    token,
    sales: {
      kode_sales: sales.kode_sales,
      nama_sales: sales.nama_sales,
      area_sales: sales.area_sales,
    },
  });
});

apiRouter.post('/auth/admin-login', (req, res) => {
  const { password } = req.body || {};
  if (String(password) !== db.adminPassword) {
    return res.status(401).json({ detail: 'Password admin salah' });
  }
  const token = createToken({ role: 'admin' }, 12);
  res.json({ token });
});

apiRouter.get('/me', requireSales, (req, res) => {
  const user = (req as any).user as AuthUser;
  const sales = db.master_sales.find(s => s.kode_sales === user.kode_sales);
  if (!sales) {
    return res.status(404).json({ detail: 'Sales tidak ditemukan' });
  }
  res.json({
    kode_sales: sales.kode_sales,
    nama_sales: sales.nama_sales,
    area_sales: sales.area_sales,
  });
});

apiRouter.get('/stock/sales', requireSales, (req, res) => {
  const user = (req as any).user as AuthUser;
  const kode_sales = user.kode_sales;
  const stocks = db.stok_sales.filter(s => s.kode_sales === kode_sales);

  const productMap = new Map(db.master_produk.map(p => [p.kode_produk, p]));
  const programMap = new Map(db.program_berjalan.map(pg => [pg.kode_produk, pg]));

  const result = stocks
    .map(s => {
      const prod = productMap.get(s.kode_produk);
      if (!prod) return null;
      const prog = programMap.get(s.kode_produk);
      return {
        kode_produk: s.kode_produk,
        nama_produk: prod.nama_produk,
        harga_jual: prod.harga_jual,
        qty: s.qty,
        program: prog
          ? {
              beli: prog.beli || 0,
              gratis: prog.gratis || 0,
              potongan_harga: prog.potongan_harga || 0,
            }
          : null,
      };
    })
    .filter(Boolean) as any[];

  result.sort((a, b) => a.nama_produk.localeCompare(b.nama_produk));
  res.json(result);
});

apiRouter.get('/stock/gudang', requireSales, (req, res) => {
  const productMap = new Map(db.master_produk.map(p => [p.kode_produk, p]));

  const result = db.stok_gudang
    .map(s => {
      const prod = productMap.get(s.kode_produk);
      if (!prod) return null;
      return {
        kode_gudang: s.kode_gudang,
        kode_produk: s.kode_produk,
        nama_produk: prod.nama_produk,
        harga_jual: prod.harga_jual,
        qty: s.qty,
      };
    })
    .filter(Boolean) as any[];

  result.sort((a, b) => a.nama_produk.localeCompare(b.nama_produk));
  res.json(result);
});

apiRouter.post('/transaction/sales', requireSales, (req, res) => {
  const user = (req as any).user as AuthUser;
  const kode_sales = user.kode_sales!;
  const { items, total, note } = req.body || {};

  if (!items || !Array.isArray(items)) {
    return res.status(400).json({ detail: 'Item transaksi diperlukan' });
  }

  // Stock check
  for (const item of items) {
    const totalDeduct = Number(item.qty || 0) + Number(item.bonus_qty || 0);
    const stock = db.stok_sales.find(
      s => s.kode_sales === kode_sales && s.kode_produk === item.kode_produk
    );
    if (!stock || stock.qty < totalDeduct) {
      return res.status(400).json({ detail: `Stok tidak cukup untuk ${item.nama_produk}` });
    }
  }

  const txn: Transaction = {
    id: uuidv4(),
    type: 'sales',
    kode_sales,
    items,
    total: Number(total || 0),
    note: note || '',
    created_at: new Date().toISOString(),
  };

  db.transactions.unshift(txn);
  res.json(txn);
});

apiRouter.post('/transaction/loading', requireSales, (req, res) => {
  const user = (req as any).user as AuthUser;
  const kode_sales = user.kode_sales!;
  const { items, total, note } = req.body || {};

  if (!items || !Array.isArray(items)) {
    return res.status(400).json({ detail: 'Item transaksi diperlukan' });
  }

  // Validate the combined quantity per warehouse/product pair before saving.
  const requestedStock = new Map<string, number>();
  for (const item of items) {
    if (!item || typeof item !== 'object') {
      return res.status(400).json({ detail: 'Format item loading tidak valid' });
    }
    const qty = Number(item.qty);
    const kode_gudang = String(item.kode_gudang || '').trim();
    const kode_produk = String(item.kode_produk || '').trim();
    if (!kode_gudang || !kode_produk || !Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ detail: 'Gudang, produk, dan qty loading wajib valid' });
    }
    const key = `${kode_gudang}\u0000${kode_produk}`;
    requestedStock.set(key, (requestedStock.get(key) || 0) + qty);
  }
  for (const [key, qty] of requestedStock) {
    const [kode_gudang, kode_produk] = key.split('\u0000');
    const gudang = db.stok_gudang.find(
      g => g.kode_gudang === kode_gudang && g.kode_produk === kode_produk
    );
    if (!gudang || gudang.qty < qty) {
      return res.status(400).json({ detail: `Stok gudang ${kode_gudang} tidak cukup untuk produk ${kode_produk}` });
    }
  }

  const txn: Transaction = {
    id: uuidv4(),
    type: 'loading',
    kode_sales,
    items,
    total: Number(total || 0),
    note: note || '',
    created_at: new Date().toISOString(),
  };

  db.transactions.unshift(txn);
  res.json(txn);
});

apiRouter.get('/transactions', requireSales, (req, res) => {
  const user = (req as any).user as AuthUser;
  const txns = db.transactions.filter(t => t.kode_sales === user.kode_sales);
  res.json(txns.slice(0, 200));
});

apiRouter.get('/admin/config', requireAdmin, (req, res) => {
  res.json({
    config: db.sheetConfig,
    last_sync: db.lastSync,
    counts: {
      master_sales: db.master_sales.length,
      master_produk: db.master_produk.length,
      program_berjalan: db.program_berjalan.length,
      stok_sales: db.stok_sales.length,
      stok_gudang: db.stok_gudang.length,
    },
  });
});

apiRouter.post('/admin/config', requireAdmin, (req, res) => {
  const cfg = req.body || {};
  db.sheetConfig = {
    master_sales: cfg.master_sales || '',
    master_produk: cfg.master_produk || '',
    program_berjalan: cfg.program_berjalan || '',
    stok_sales: cfg.stok_sales || '',
    stok_gudang: cfg.stok_gudang || '',
  };
  res.json({ ok: true });
});

apiRouter.post('/admin/sync', requireAdmin, async (req, res) => {
  try {
    const cfg = db.sheetConfig;
    const result = {
      master_sales: 0,
      master_produk: 0,
      program_berjalan: 0,
      stok_sales: 0,
      stok_gudang: 0,
    };

    if (cfg.master_sales) {
      const rows = await fetchSheetRows(cfg.master_sales);
      const dicts = rowsToDicts(rows);
      if (dicts.length > 0) {
        db.master_sales = dicts
          .filter(d => d.kode_sales)
          .map(d => ({
            kode_sales: String(d.kode_sales).trim(),
            nama_sales: (d.nama_sales || '').trim(),
            area_sales: (d.area_sales || '').trim(),
            password: String(d.password || '').trim(),
          }));
        result.master_sales = db.master_sales.length;
      }
    }

    if (cfg.master_produk) {
      const rows = await fetchSheetRows(cfg.master_produk);
      const dicts = rowsToDicts(rows);
      if (dicts.length > 0) {
        db.master_produk = dicts
          .filter(d => d.kode_produk)
          .map(d => ({
            kode_produk: String(d.kode_produk).trim(),
            nama_produk: (d.nama_produk || '').trim(),
            harga_jual: parseFloat(String(d.harga_jual || '0').replace(/,/g, '')) || 0,
          }));
        result.master_produk = db.master_produk.length;
      }
    }

    if (cfg.program_berjalan) {
      const rows = await fetchSheetRows(cfg.program_berjalan);
      const dicts = rowsToDicts(rows);
      db.program_berjalan = dicts
        .filter(d => d.kode_produk)
        .map(d => ({
          kode_produk: String(d.kode_produk).trim(),
          beli: parseInt(String(d.beli || '0').replace(/[,.]/g, ''), 10) || 0,
          gratis: parseInt(String(d.gratis || '0').replace(/[,.]/g, ''), 10) || 0,
          potongan_harga: parseFloat(String(d.potongan_harga || d.potongan || '0').replace(/,/g, '')) || 0,
        }));
      result.program_berjalan = db.program_berjalan.length;
    }

    if (cfg.stok_sales) {
      const rows = await fetchSheetRows(cfg.stok_sales);
      const dicts = rowsToDicts(rows);
      db.stok_sales = dicts
        .filter(d => d.kode_sales && d.kode_produk)
        .map(d => ({
          kode_sales: String(d.kode_sales).trim(),
          kode_produk: String(d.kode_produk).trim(),
          qty: parseInt(String(d.qty_pembawaan || d.qty || '0').replace(/[,.]/g, ''), 10) || 0,
        }));
      result.stok_sales = db.stok_sales.length;
    }

    if (cfg.stok_gudang) {
      const rows = await fetchSheetRows(cfg.stok_gudang);
      const dicts = rowsToDicts(rows);
      db.stok_gudang = dicts
        .filter(d => d.kode_produk)
        .map(d => ({
          kode_gudang: String(d.kode_gudang || 'GUDANG-UTAMA').trim(),
          kode_produk: String(d.kode_produk).trim(),
          qty: parseInt(String(d.qty_produk || d.qty || '0').replace(/[,.]/g, ''), 10) || 0,
        }));
      result.stok_gudang = db.stok_gudang.length;
    }

    db.lastSync = new Date().toISOString();
    res.json({ ok: true, counts: result });
  } catch (err: any) {
    res.status(500).json({ detail: `Gagal sinkronisasi: ${err.message}` });
  }
});

apiRouter.post('/admin/password', requireAdmin, (req, res) => {
  const { current_password, new_password } = req.body || {};
  if (current_password && String(current_password) !== db.adminPassword) {
    return res.status(401).json({ detail: 'Password saat ini salah' });
  }
  if (!new_password || String(new_password).trim().length < 4) {
    return res.status(400).json({ detail: 'Password baru minimal 4 karakter' });
  }
  db.adminPassword = String(new_password).trim();
  res.json({ ok: true, message: 'Password admin berhasil diubah' });
});

apiRouter.post('/auth/admin-reset-password', (req, res) => {
  db.adminPassword = DEFAULT_ADMIN_PASSWORD;
  res.json({ ok: true, message: 'Password admin otomatis di-reset ke default' });
});

apiRouter.post('/admin/reset-password', requireAdmin, (req, res) => {
  db.adminPassword = DEFAULT_ADMIN_PASSWORD;
  res.json({ ok: true, message: 'Password admin otomatis di-reset ke default' });
});

apiRouter.post('/auth/admin-forgot-password', (req, res) => {
  const { recovery_key, new_password, reset_to_default } = req.body || {};
  const validKeys = ['MH-KEDIRI-2026', 'MH2026', 'MHCENTER', 'ADMIN123', 'IBNU2026'];
  const inputKey = String(recovery_key || '').trim().toUpperCase();

  if (!inputKey || !validKeys.includes(inputKey)) {
    return res.status(401).json({ detail: 'Kode pemulihan sistem tidak valid. Gunakan kode resmi: MH-KEDIRI-2026' });
  }

  if (reset_to_default) {
    db.adminPassword = DEFAULT_ADMIN_PASSWORD;
    return res.json({
      ok: true,
      message: 'Password admin berhasil di-reset ke default',
    });
  }

  if (!new_password || String(new_password).trim().length < 4) {
    return res.status(400).json({ detail: 'Password baru minimal 4 karakter' });
  }

  db.adminPassword = String(new_password).trim();
  res.json({ ok: true, message: 'Password admin berhasil diperbarui' });
});

apiRouter.post('/admin/reset-to-default', requireAdmin, (req, res) => {
  db.adminPassword = DEFAULT_ADMIN_PASSWORD;
  res.json({ ok: true, message: 'Password admin berhasil di-reset ke default' });
});

apiRouter.get('/admin/transactions', requireAdmin, (req, res) => {
  res.json(db.transactions.slice(0, 500));
});

app.use('/api', apiRouter);

// Start Server with Vite or Static
async function startServer() {
  const PORT = 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mayora United Home server is running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
