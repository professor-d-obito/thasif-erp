/**
 * SDM Software Solutions ERP // Backend REST API & Relational SQL Storage Server
 * Built with Express, SQLite/PostgreSQL relational database, and Object Storage.
 */

import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import db, { initDatabase } from './database.js';
import { upload, processAndSaveMedia } from './storage.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS for local and public edge tunnel origins
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static uploaded media files
const uploadsPath = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadsPath)) {
  fs.mkdirSync(uploadsPath, { recursive: true });
}
app.use('/uploads', express.static(uploadsPath));

// Initialize Relational SQL Database
initDatabase();

// ==============================================================================
// 1. SYSTEM HEALTH & METRICS
// ==============================================================================
app.get('/api/health', (req, res) => {
  try {
    const invCount = db.prepare('SELECT COUNT(*) as count FROM inventory').get().count;
    const trxCount = db.prepare('SELECT COUNT(*) as count FROM transactions').get().count;
    const mediaCount = db.prepare('SELECT COUNT(*) as count FROM media_files').get().count;
    const staffCount = db.prepare('SELECT COUNT(*) as count FROM staff_accounts').get().count;

    res.json({
      status: 'ONLINE',
      system: 'SDM Software Solutions ERP // SQL Storage Engine',
      engine: 'SQLite 3 (ACID Relational) with PostgreSQL Adapter Support',
      storage: {
        type: process.env.CLOUDINARY_URL ? 'Cloudinary' : (process.env.AWS_S3_BUCKET ? 'AWS S3' : 'Local Disk Storage'),
        mediaCount,
        uploadsDirectory: uploadsPath
      },
      stats: {
        inventoryRecords: invCount,
        transactionRecords: trxCount,
        mediaFiles: mediaCount,
        staffAccounts: staffCount
      },
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    res.status(500).json({ status: 'ERROR', message: err.message });
  }
});

// Safe JSON parse helper
function safeJsonParse(value, fallback) {
  if (!value) return fallback;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

// Reusable transactional full ERP sync (Express 5 compatible)
function runSyncTransaction(body = {}) {
  const {
    config,
    inventory,
    invoices,
    transactions,
    operatives,
    tasks,
    projects,
    notes,
    reminders,
    staffAccounts,
    customModules,
    auditLogs
  } = body;

  const syncTransaction = db.transaction(() => {
    // 1. Company config (never overwrite existing password hash with empty string)
    if (config) {
      const existingConfig = db.prepare('SELECT admin_password_hash FROM company_config WHERE id = ?').get('default');
      const passwordHash = config.adminPasswordHash || config.admin_password_hash || existingConfig?.admin_password_hash || '';

      db.prepare(`
        INSERT OR REPLACE INTO company_config (
          id, name, subtitle, leader, leader_title, admin_username, admin_password_hash,
          currency, tax_rate, logo_url, banner_url, login_bg_url, login_avatar_url,
          theme, sound_enabled, current_role, splash_mode, splash_video_url, google_account_email,
          module_themes, menu_configuration, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `).run(
        'default',
        config.name || 'Software Developer Machine',
        config.subtitle || '',
        config.leader || 'SDM Admin',
        config.leaderTitle || config.leader_title || 'Managing Director & CTO',
        config.adminUsername || config.admin_username || 'admin',
        passwordHash,
        config.currency || '$',
        Number(config.taxRate ?? config.tax_rate) || 8.5,
        config.logoUrl || config.logo_url || '/sdm_logo.svg',
        config.bannerUrl || config.banner_url || '',
        config.loginBgUrl || config.login_bg_url || '',
        config.loginAvatarUrl || config.login_avatar_url || '/sdm_logo.svg',
        config.theme || 'macos-light',
        (config.soundEnabled ?? config.sound_enabled) ? 1 : 0,
        config.currentRole || config.current_role || 'SDM Admin (Managing Director & CTO)',
        config.splashMode || config.splash_mode || 'cyber',
        config.splashVideoUrl || config.splash_video_url || '',
        config.googleAccountEmail || config.google_account_email || 'ops@sdmsoftware.com',
        JSON.stringify(config.moduleThemes || safeJsonParse(config.module_themes, {})),
        JSON.stringify(config.menuConfiguration || safeJsonParse(config.menu_configuration, []))
      );
    }

    // 2. Inventory (supports both camelCase & snake_case)
    if (Array.isArray(inventory)) {
      const invStmt = db.prepare(`
        INSERT OR REPLACE INTO inventory (
          id, name, sku, category, stock, min_stock, unit_price, sale_price, supplier, location, status, last_restocked, image_url, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const item of inventory) {
        invStmt.run(
          item.id,
          item.name,
          item.sku || '',
          item.category || 'General',
          Number(item.stock) || 0,
          Number(item.reorderLevel ?? item.minStock ?? item.min_stock) || 5,
          Number(item.costPrice ?? item.unitPrice ?? item.unit_price) || 0,
          Number(item.sellingPrice ?? item.salePrice ?? item.sale_price) || 0,
          item.supplier || '',
          item.location || item.unit || 'Units',
          item.status || 'In Stock',
          item.lastRestocked || item.last_restocked || '',
          item.imageUrl || item.image_url || '',
          item.description || item.notes || ''
        );
      }
    }

    // 3. Invoices
    if (Array.isArray(invoices)) {
      const invStmt = db.prepare(`
        INSERT OR REPLACE INTO invoices (
          id, client_name, client_email, date, due_date, status, items, subtotal, tax, total, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const inv of invoices) {
        invStmt.run(
          inv.id,
          inv.client || inv.clientName || inv.client_name || 'Client',
          inv.clientEmail || inv.client_email || '',
          inv.issueDate || inv.date || '',
          inv.dueDate || inv.due_date || '',
          inv.status || 'Pending',
          JSON.stringify(Array.isArray(inv.items) ? inv.items : safeJsonParse(inv.items, [])),
          Number(inv.subtotal) || 0,
          Number(inv.taxAmount ?? inv.tax) || 0,
          Number(inv.total) || 0,
          inv.notes || ''
        );
      }
    }

    // 4. Transactions
    if (Array.isArray(transactions)) {
      const trxStmt = db.prepare(`
        INSERT OR REPLACE INTO transactions (id, date, type, category, amount, reference, account, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const t of transactions) {
        trxStmt.run(t.id, t.date || '', t.type, t.category, Number(t.amount) || 0, t.reference || '', t.account || '', t.description || '');
      }
    }

    // 5. Operatives
    if (Array.isArray(operatives)) {
      const opStmt = db.prepare(`
        INSERT OR REPLACE INTO operatives (id, name, rank, role, department, email, phone, salary, status, avatar_url, hire_date)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const op of operatives) {
        opStmt.run(
          op.id,
          op.name,
          op.rank || '',
          op.role || '',
          op.department || '',
          op.email || '',
          op.phone || '',
          Number(op.salary) || 0,
          op.status || 'Active',
          op.avatar || op.avatarUrl || op.avatar_url || '/sdm_logo.svg',
          op.hireDate || op.hire_date || ''
        );
      }
    }

    // 6. Tasks
    if (Array.isArray(tasks)) {
      const taskStmt = db.prepare(`
        INSERT OR REPLACE INTO tasks (id, title, description, module, priority, stage, blocked_reason, assignee, assignee_avatar, due_date, progress)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const t of tasks) {
        taskStmt.run(
          t.id,
          t.title,
          t.description || '',
          t.module || 'General',
          t.priority || 'High',
          t.stage || 'todo',
          t.blockedReason ?? t.blocked_reason ?? null,
          t.assignee || '',
          t.assigneeAvatar || t.assignee_avatar || '',
          t.dueDate || t.due_date || '',
          Number(t.progress) || 0
        );
      }
    }

    // 7. Projects
    if (Array.isArray(projects)) {
      const projStmt = db.prepare(`
        INSERT OR REPLACE INTO projects (id, name, client, budget, spent, start_date, deadline, status, progress, lead, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const p of projects) {
        projStmt.run(
          p.id,
          p.name,
          p.category || p.client || '',
          Number(p.budget) || 0,
          Number(p.spent) || 0,
          p.startDate || p.start_date || '',
          p.dueDate || p.deadline || '',
          p.status || 'On Track',
          Number(p.progress) || 0,
          p.lead || '',
          p.description || ''
        );
      }
    }

    // 8. Notes
    if (Array.isArray(notes)) {
      const noteStmt = db.prepare(`
        INSERT OR REPLACE INTO notes (id, title, content_html, is_team, author_id, author_name, category, tags, is_pinned, color_tag)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const n of notes) {
        noteStmt.run(
          n.id,
          n.title,
          n.content ?? n.contentHtml ?? n.content_html ?? '',
          (n.isTeam ?? n.is_team) ? 1 : 0,
          n.authorId || n.author_id || 'system',
          n.author || n.authorName || n.author_name || 'SDM Admin',
          n.category || 'General',
          JSON.stringify(Array.isArray(n.tags) ? n.tags : safeJsonParse(n.tags, [])),
          (n.isPinned ?? n.is_pinned) ? 1 : 0,
          n.colorTag || n.color_tag || '#2563eb'
        );
      }
    }

    // 9. Reminders
    if (Array.isArray(reminders)) {
      const remStmt = db.prepare(`
        INSERT OR REPLACE INTO reminders (id, note_id, title, timestamp, recurring_interval, priority, status, assigned_user_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const r of reminders) {
        remStmt.run(
          r.id,
          r.noteId ?? r.note_id ?? null,
          r.title,
          r.timestamp,
          r.recurringInterval || r.recurring_interval || 'none',
          r.priority || 'High',
          r.status || 'pending',
          r.assignedUserId ?? r.assigned_user_id ?? null
        );
      }
    }

    // 10. Staff Accounts
    if (Array.isArray(staffAccounts)) {
      const staffStmt = db.prepare(`
        INSERT OR REPLACE INTO staff_accounts (id, name, username, email, password_hash, role, department, status, allowed_modules, assigned_tasks)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const s of staffAccounts) {
        const existingStaff = db.prepare('SELECT password_hash FROM staff_accounts WHERE id = ?').get(s.id);
        staffStmt.run(
          s.id,
          s.name,
          s.username,
          s.email,
          s.passwordHash || s.password_hash || existingStaff?.password_hash || '',
          s.role,
          s.department || '',
          s.status || 'Active',
          JSON.stringify(Array.isArray(s.allowedModules) ? s.allowedModules : safeJsonParse(s.allowed_modules, [])),
          s.assignedTasks || s.assigned_tasks || ''
        );
      }
    }

    // 11. Custom Modules
    if (Array.isArray(customModules)) {
      const modStmt = db.prepare(`
        INSERT OR REPLACE INTO custom_modules (id, name, slug, icon, category, description, fields, records)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const m of customModules) {
        modStmt.run(
          m.id,
          m.name,
          m.slug || m.name.toLowerCase().replace(/\s+/g, '-'),
          m.icon || 'Layers',
          m.category || 'Custom',
          m.description || '',
          JSON.stringify(Array.isArray(m.fields) ? m.fields : safeJsonParse(m.fields, [])),
          JSON.stringify(Array.isArray(m.records) ? m.records : safeJsonParse(m.records, []))
        );
      }
    }

    // 12. Audit Logs
    if (Array.isArray(auditLogs)) {
      const logStmt = db.prepare(`
        INSERT OR REPLACE INTO audit_logs (id, timestamp, user, role, action, details)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      for (const l of auditLogs.slice(0, 100)) {
        logStmt.run(l.id, l.timestamp, l.user, l.role || '', l.action, l.details || '');
      }
    }
  });

  syncTransaction();
}

// ==============================================================================
// 2. BOOTSTRAP ENDPOINT (Sync Full State to Frontend in camelCase)
// ==============================================================================
app.get('/api/bootstrap', (req, res) => {
  try {
    const configRow = db.prepare('SELECT * FROM company_config LIMIT 1').get();
    let config = null;
    if (configRow) {
      config = {
        id: configRow.id,
        name: configRow.name,
        subtitle: configRow.subtitle,
        leader: configRow.leader,
        leaderTitle: configRow.leader_title,
        adminUsername: configRow.admin_username,
        adminPasswordHash: configRow.admin_password_hash || undefined,
        currency: configRow.currency,
        taxRate: configRow.tax_rate,
        logoUrl: configRow.logo_url || '/sdm_logo.svg',
        bannerUrl: configRow.banner_url || '',
        loginBgUrl: configRow.login_bg_url || '',
        loginAvatarUrl: configRow.login_avatar_url || '/sdm_logo.svg',
        theme: configRow.theme || 'macos-light',
        soundEnabled: Boolean(configRow.sound_enabled),
        currentRole: configRow.current_role,
        splashMode: configRow.splash_mode || 'cyber',
        splashVideoUrl: configRow.splash_video_url || '',
        googleAccountEmail: configRow.google_account_email || 'ops@sdmsoftware.com',
        moduleThemes: safeJsonParse(configRow.module_themes, {}),
        menuConfiguration: safeJsonParse(configRow.menu_configuration, [])
      };
    }

    const inventoryRaw = db.prepare('SELECT * FROM inventory ORDER BY created_at DESC').all();
    const inventory = inventoryRaw.map(item => ({
      id: item.id,
      name: item.name,
      sku: item.sku || '',
      category: item.category || 'General',
      stock: Number(item.stock) || 0,
      reorderLevel: Number(item.min_stock) || 5,
      minStock: Number(item.min_stock) || 5,
      costPrice: Number(item.unit_price) || 0,
      unitPrice: Number(item.unit_price) || 0,
      sellingPrice: Number(item.sale_price) || 0,
      salePrice: Number(item.sale_price) || 0,
      unit: item.location || 'Units',
      supplier: item.supplier || '',
      status: item.status || 'In Stock',
      lastRestocked: item.last_restocked || '',
      description: item.notes || ''
    }));

    const invoicesRaw = db.prepare('SELECT * FROM invoices ORDER BY created_at DESC').all();
    const invoices = invoicesRaw.map(inv => ({
      id: inv.id,
      client: inv.client_name,
      clientName: inv.client_name,
      clientEmail: inv.client_email || '',
      issueDate: inv.date || '',
      date: inv.date || '',
      dueDate: inv.due_date || '',
      status: inv.status || 'Pending',
      items: safeJsonParse(inv.items, []),
      subtotal: Number(inv.subtotal) || 0,
      taxAmount: Number(inv.tax) || 0,
      tax: Number(inv.tax) || 0,
      total: Number(inv.total) || 0,
      notes: inv.notes || ''
    }));

    const transactions = db.prepare('SELECT * FROM transactions ORDER BY created_at DESC').all();

    const operativesRaw = db.prepare('SELECT * FROM operatives ORDER BY created_at DESC').all();
    const operatives = operativesRaw.map(op => ({
      id: op.id,
      name: op.name,
      rank: op.rank || '',
      role: op.role || '',
      department: op.department || '',
      email: op.email || '',
      phone: op.phone || '',
      salary: Number(op.salary) || 0,
      status: op.status || 'Active',
      avatar: op.avatar_url || '/sdm_logo.svg',
      hireDate: op.hire_date || ''
    }));

    const tasksRaw = db.prepare('SELECT * FROM tasks ORDER BY created_at DESC').all();
    const tasks = tasksRaw.map(t => ({
      id: t.id,
      title: t.title,
      description: t.description || '',
      module: t.module || 'General',
      priority: t.priority || 'High',
      stage: t.stage || 'todo',
      blockedReason: t.blocked_reason || null,
      assignee: t.assignee || '',
      assigneeAvatar: t.assignee_avatar || '',
      dueDate: t.due_date || '',
      progress: Number(t.progress) || 0
    }));

    const projectsRaw = db.prepare('SELECT * FROM projects ORDER BY created_at DESC').all();
    const projects = projectsRaw.map(p => ({
      id: p.id,
      name: p.name,
      category: p.client || 'Software Delivery',
      client: p.client || '',
      budget: Number(p.budget) || 0,
      spent: Number(p.spent) || 0,
      startDate: p.start_date || '',
      dueDate: p.deadline || '',
      status: p.status || 'On Track',
      progress: Number(p.progress) || 0,
      lead: p.lead || '',
      description: p.description || ''
    }));

    const notesRaw = db.prepare('SELECT * FROM notes ORDER BY is_pinned DESC, updated_at DESC').all();
    const notes = notesRaw.map(n => ({
      id: n.id,
      title: n.title,
      content: n.content_html || '',
      contentHtml: n.content_html || '',
      isTeam: Boolean(n.is_team),
      authorId: n.author_id || 'system',
      author: n.author_name || 'SDM Admin',
      authorName: n.author_name || 'SDM Admin',
      category: n.category || 'General',
      tags: safeJsonParse(n.tags, []),
      isPinned: Boolean(n.is_pinned),
      colorTag: n.color_tag || '#2563eb'
    }));

    const remindersRaw = db.prepare('SELECT * FROM reminders ORDER BY timestamp ASC').all();
    const reminders = remindersRaw.map(r => ({
      id: r.id,
      noteId: r.note_id || null,
      title: r.title,
      timestamp: r.timestamp,
      recurringInterval: r.recurring_interval || 'none',
      priority: r.priority || 'High',
      status: r.status || 'pending',
      assignedUserId: r.assigned_user_id || null
    }));

    const staffRaw = db.prepare('SELECT * FROM staff_accounts ORDER BY created_at ASC').all();
    const staffAccounts = staffRaw.map(s => ({
      id: s.id,
      name: s.name,
      username: s.username,
      email: s.email,
      passwordHash: s.password_hash || '',
      role: s.role,
      department: s.department || '',
      status: s.status || 'Active',
      allowedModules: safeJsonParse(s.allowed_modules, []),
      assignedTasks: s.assigned_tasks || ''
    }));

    const customModsRaw = db.prepare('SELECT * FROM custom_modules ORDER BY created_at ASC').all();
    const customModules = customModsRaw.map(m => ({
      id: m.id,
      name: m.name,
      slug: m.slug,
      icon: m.icon || 'Layers',
      category: m.category || 'Custom',
      description: m.description || '',
      fields: safeJsonParse(m.fields, []),
      records: safeJsonParse(m.records, [])
    }));

    const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100').all();

    res.json({
      ok: true,
      data: {
        config,
        inventory,
        invoices,
        transactions,
        operatives,
        tasks,
        projects,
        notes,
        reminders,
        staffAccounts,
        customModules,
        auditLogs
      }
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ==============================================================================
// 3. TRANSACTIONAL FULL ERP SYNC & SEED
// ==============================================================================
app.post('/api/sync', (req, res) => {
  try {
    runSyncTransaction(req.body);
    res.json({ ok: true, message: 'All ERP state synchronized to relational SQLite database.', timestamp: new Date().toISOString() });
  } catch (err) {
    console.error('[Sync Error]', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Seed data from client state if database is unpopulated (Express 5 compatible)
app.post('/api/seed', (req, res) => {
  try {
    const count = db.prepare('SELECT COUNT(*) as count FROM inventory').get().count;
    if (count > 0) {
      return res.json({ ok: true, message: 'Database already seeded.' });
    }

    console.log('[SQL Database] Seeding initial SDM data from payload...');
    runSyncTransaction(req.body);
    res.json({ ok: true, message: 'Database seeded successfully.' });
  } catch (err) {
    console.error('[Seed Error]', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ==============================================================================
// 4. OBJECT STORAGE & IMAGE UPLOAD (Cloudinary / S3 / Local Disk)
// ==============================================================================
app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ ok: false, error: 'No file uploaded.' });
    }

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const result = await processAndSaveMedia(req.file, {
      entityType: req.body.entityType || 'general',
      entityId: req.body.entityId || null,
      uploadedBy: req.body.uploadedBy || 'SDM Admin',
      baseUrl
    });

    res.json({
      ok: true,
      message: 'File successfully stored and indexed in SQL database.',
      file: result
    });
  } catch (err) {
    console.error('[Upload Error]', err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

// List stored media files from SQL database
app.get('/api/media', (req, res) => {
  try {
    const { entityType } = req.query;
    let query = 'SELECT * FROM media_files';
    const params = [];
    if (entityType) {
      query += ' WHERE entity_type = ?';
      params.push(entityType);
    }
    query += ' ORDER BY created_at DESC';
    const files = db.prepare(query).all(...params);
    res.json({ ok: true, files });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ==============================================================================
// 5. INVENTORY RELATIONAL CRUD
// ==============================================================================
app.get('/api/inventory', (req, res) => {
  try {
    const items = db.prepare('SELECT * FROM inventory ORDER BY created_at DESC').all();
    res.json({ ok: true, data: items });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/inventory', (req, res) => {
  try {
    const item = req.body;
    const id = item.id || `INV-${Date.now().toString().slice(-4)}`;
    const stmt = db.prepare(`
      INSERT INTO inventory (id, name, sku, category, stock, min_stock, unit_price, sale_price, supplier, location, status, last_restocked, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      id, item.name, item.sku || '', item.category || 'General', Number(item.stock) || 0,
      Number(item.minStock) || 5, Number(item.unitPrice) || 0, Number(item.salePrice) || 0,
      item.supplier || '', item.location || '', item.status || 'In Stock',
      new Date().toISOString().slice(0, 10), item.notes || ''
    );
    res.json({ ok: true, data: { ...item, id } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.put('/api/inventory/:id', (req, res) => {
  try {
    const { id } = req.params;
    const item = req.body;
    const stmt = db.prepare(`
      UPDATE inventory SET
        name = coalesce(?, name),
        stock = coalesce(?, stock),
        unit_price = coalesce(?, unit_price),
        sale_price = coalesce(?, sale_price),
        status = coalesce(?, status),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    stmt.run(item.name, item.stock, item.unitPrice, item.salePrice, item.status, id);
    res.json({ ok: true, message: 'Item updated successfully.' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete('/api/inventory/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM inventory WHERE id = ?').run(req.params.id);
    res.json({ ok: true, message: 'Item deleted.' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ==============================================================================
// 6. TRANSACTIONS & TREASURY CRUD
// ==============================================================================
app.get('/api/transactions', (req, res) => {
  try {
    const transactions = db.prepare('SELECT * FROM transactions ORDER BY date DESC, created_at DESC').all();
    res.json({ ok: true, data: transactions });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/transactions', (req, res) => {
  try {
    const t = req.body;
    const id = t.id || `TRX-${Date.now().toString().slice(-4)}`;
    const stmt = db.prepare(`
      INSERT INTO transactions (id, date, type, category, amount, reference, account, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, t.date || new Date().toISOString().slice(0, 10), t.type, t.category, Number(t.amount) || 0, t.reference || '', t.account || '', t.description || '');
    res.json({ ok: true, data: { ...t, id } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ==============================================================================
// 7. INVOICES CRUD
// ==============================================================================
app.get('/api/invoices', (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM invoices ORDER BY created_at DESC').all();
    const invoices = rows.map(r => ({ ...r, items: r.items ? JSON.parse(r.items) : [] }));
    res.json({ ok: true, data: invoices });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/invoices', (req, res) => {
  try {
    const inv = req.body;
    const id = inv.id || `INV-${Date.now().toString().slice(-4)}`;
    const stmt = db.prepare(`
      INSERT INTO invoices (id, client_name, client_email, date, due_date, status, items, subtotal, tax, total, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      id, inv.clientName || 'Client', inv.clientEmail || '', inv.date || '', inv.dueDate || '',
      inv.status || 'Pending', JSON.stringify(inv.items || []), Number(inv.subtotal) || 0,
      Number(inv.tax) || 0, Number(inv.total) || 0, inv.notes || ''
    );
    res.json({ ok: true, data: { ...inv, id } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ==============================================================================
// 8. TASKS & PROJECTS CRUD
// ==============================================================================
app.get('/api/tasks', (req, res) => {
  try {
    const tasks = db.prepare('SELECT * FROM tasks ORDER BY created_at DESC').all();
    res.json({ ok: true, data: tasks });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post('/api/tasks', (req, res) => {
  try {
    const t = req.body;
    const id = t.id || `TSK-${Date.now().toString().slice(-4)}`;
    const stmt = db.prepare(`
      INSERT INTO tasks (id, title, description, module, priority, stage, blocked_reason, assignee, assignee_avatar, due_date, progress)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, t.title, t.description || '', t.module || 'General', t.priority || 'High', t.stage || 'todo', t.blockedReason || null, t.assignee || '', t.assigneeAvatar || '', t.dueDate || '', Number(t.progress) || 0);
    res.json({ ok: true, data: { ...t, id } });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`=================================================================`);
  console.log(`  SDM SOFTWARE SOLUTIONS ERP // SQL BACKEND ENGINE ACTIVE`);
  console.log(`  Port: http://localhost:${PORT}`);
  console.log(`  Health API: http://localhost:${PORT}/api/health`);
  console.log(`  Object Storage: ${uploadsPath}`);
  console.log(`=================================================================`);
});

export default app;
