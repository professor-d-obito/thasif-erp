import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://fmpvzmmrbmiumevvcqcr.supabase.co';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_VBLGWw2HjGK7wrgm-BUoyg_9FEEfKrU';

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
  SUPABASE_ANON_KEY &&
  !SUPABASE_URL.includes('your-project')
);

export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      realtime: {
        params: {
          eventsPerSecond: 20,
        },
      },
    })
  : null;

// Unique client id so we can ignore our own broadcast echoes
export const CLIENT_SESSION_ID = `sdm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

function safeJsonParse(val, fallback) {
  if (val === null || val === undefined || val === '') return fallback;
  if (typeof val !== 'string') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

/**
 * Bidirectional camelCase <-> snake_case mappers matching Supabase schema exactly
 */
export const mappers = {
  company_config: {
    fromDb: (row) => {
      if (!row) return null;
      return {
        name: row.name,
        subtitle: row.subtitle || '',
        leader: row.leader,
        leaderTitle: row.leader_title || '',
        adminUsername: row.admin_username || 'admin',
        ...(row.admin_password_hash ? { adminPasswordHash: row.admin_password_hash } : {}),
        currency: row.currency || '$',
        taxRate: Number(row.tax_rate ?? 8.5),
        logoUrl: row.logo_url || '/sdm_logo.svg',
        bannerUrl: row.banner_url || '',
        loginBgUrl: row.login_bg_url || '',
        loginAvatarUrl: row.login_avatar_url || '/sdm_logo.svg',
        loginTitle: row.login_title || '',
        loginSubtitle: row.login_subtitle || '',
        theme: row.theme || 'macos-light',
        soundEnabled: Boolean(row.sound_enabled),
        currentRole: row.current_role || 'Super Admin',
        splashMode: row.splash_mode || 'macos',
        splashVideoUrl: row.splash_video_url || '',
        googleAccountEmail: row.google_account_email || '',
        tileNames: safeJsonParse(row.tile_names, undefined),
        moduleThemes: safeJsonParse(row.module_themes, undefined),
        splashConfig: safeJsonParse(row.splash_config, undefined),
        teamModePermissions: safeJsonParse(row.team_mode_permissions, undefined),
        menuConfiguration: safeJsonParse(row.menu_configuration, undefined),
      };
    },
    toDb: (config) => {
      const row = {
        id: 'default',
        name: config.name || 'Software Developer Machine',
        subtitle: config.subtitle || '',
        leader: config.leader || 'SDM Admin',
        leader_title: config.leaderTitle || '',
        admin_username: config.adminUsername || 'admin',
        currency: config.currency || '$',
        tax_rate: Number(config.taxRate ?? 8.5),
        logo_url: config.logoUrl || '/sdm_logo.svg',
        banner_url: config.bannerUrl || null,
        login_bg_url: config.loginBgUrl || null,
        login_avatar_url: config.loginAvatarUrl || '/sdm_logo.svg',
        login_title: config.loginTitle || null,
        login_subtitle: config.loginSubtitle || null,
        theme: config.theme || 'macos-light',
        sound_enabled: config.soundEnabled ? 1 : 0,
        current_role: config.currentRole || 'Super Admin',
        splash_mode: config.splashMode || 'macos',
        splash_video_url: config.splashVideoUrl || null,
        google_account_email: config.googleAccountEmail || null,
        tile_names: JSON.stringify(config.tileNames || {}),
        module_themes: JSON.stringify(config.moduleThemes || {}),
        splash_config: JSON.stringify(config.splashConfig || {}),
        team_mode_permissions: JSON.stringify(config.teamModePermissions || {}),
        menu_configuration: JSON.stringify(config.menuConfiguration || {}),
        updated_at: new Date().toISOString(),
      };
      // Only overwrite password hash when present
      if (config.adminPasswordHash) {
        row.admin_password_hash = config.adminPasswordHash;
      }
      return row;
    },
  },

  staff_accounts: {
    fromDb: (row) => ({
      id: row.id,
      name: row.name,
      username: row.username,
      email: row.email,
      passwordHash: row.password_hash || '',
      role: row.role,
      department: row.department || '',
      status: row.status || 'Active',
      allowedModules: safeJsonParse(row.allowed_modules, []),
      assignedTasks: safeJsonParse(row.assigned_tasks, []),
    }),
    toDb: (s) => {
      const row = {
        id: s.id,
        name: s.name,
        username: s.username,
        email: s.email,
        role: s.role,
        department: s.department || null,
        status: s.status || 'Active',
        allowed_modules: JSON.stringify(Array.isArray(s.allowedModules) ? s.allowedModules : []),
        assigned_tasks: JSON.stringify(Array.isArray(s.assignedTasks) ? s.assignedTasks : []),
        updated_at: new Date().toISOString(),
      };
      if (s.passwordHash) {
        row.password_hash = s.passwordHash;
      }
      return row;
    },
  },

  inventory: {
    fromDb: (row) => ({
      id: row.id,
      name: row.name,
      sku: row.sku || '',
      category: row.category || 'General',
      stock: Number(row.stock ?? 0),
      reorderLevel: Number(row.min_stock ?? 5),
      costPrice: Number(row.unit_price ?? 0),
      sellingPrice: Number(row.sale_price ?? 0),
      supplier: row.supplier || '',
      unit: row.location || 'Units',
      status: row.status || 'In Stock',
      lastRestocked: row.last_restocked || '',
      imageUrl: row.image_url || '',
      description: row.notes || '',
      tags: [],
    }),
    toDb: (i) => ({
      id: i.id,
      name: i.name,
      sku: i.sku || null,
      category: i.category || 'General',
      stock: Number(i.stock ?? 0),
      min_stock: Number(i.reorderLevel ?? i.minStock ?? 5),
      unit_price: Number(i.costPrice ?? i.unitPrice ?? 0),
      sale_price: Number(i.sellingPrice ?? i.salePrice ?? 0),
      supplier: i.supplier || null,
      location: i.unit || i.location || 'Units',
      status: i.status || 'In Stock',
      last_restocked: i.lastRestocked || null,
      image_url: i.imageUrl || null,
      notes: i.description ?? i.notes ?? null,
      updated_at: new Date().toISOString(),
    }),
  },

  invoices: {
    fromDb: (row) => ({
      id: row.id,
      client: row.client_name,
      clientName: row.client_name,
      clientEmail: row.client_email || '',
      issueDate: row.date || '',
      dueDate: row.due_date || '',
      status: row.status || 'Pending',
      items: safeJsonParse(row.items, []),
      subtotal: Number(row.subtotal ?? 0),
      taxAmount: Number(row.tax ?? 0),
      tax: Number(row.tax ?? 0),
      taxRate: row.subtotal > 0 ? Number(((Number(row.tax ?? 0) / Number(row.subtotal)) * 100).toFixed(2)) : 8.5,
      total: Number(row.total ?? 0),
      notes: row.notes || '',
    }),
    toDb: (v) => ({
      id: v.id,
      client_name: v.client || v.clientName || 'Client',
      client_email: v.clientEmail || null,
      date: v.issueDate || v.date || null,
      due_date: v.dueDate || null,
      status: v.status || 'Pending',
      items: JSON.stringify(Array.isArray(v.items) ? v.items : []),
      subtotal: Number(v.subtotal ?? 0),
      tax: Number(v.taxAmount ?? v.tax ?? 0),
      total: Number(v.total ?? 0),
      notes: v.notes || null,
    }),
  },

  transactions: {
    fromDb: (row) => ({
      id: row.id,
      date: row.date || '',
      type: row.type,
      category: row.category,
      amount: Number(row.amount ?? 0),
      reference: row.reference || '',
      account: row.account || '',
      description: row.description || '',
    }),
    toDb: (t) => ({
      id: t.id,
      date: t.date || null,
      type: t.type,
      category: t.category,
      amount: Number(t.amount ?? 0),
      reference: t.reference || null,
      account: t.account || null,
      description: t.description || null,
    }),
  },

  operatives: {
    fromDb: (row) => ({
      id: row.id,
      name: row.name,
      rank: row.rank || '',
      role: row.role,
      department: row.department || '',
      email: row.email || '',
      phone: row.phone || '',
      salary: Number(row.salary ?? 0),
      status: row.status || 'Active',
      avatar: row.avatar_url || '',
      avatarUrl: row.avatar_url || '',
      hireDate: row.hire_date || '',
    }),
    toDb: (o) => ({
      id: o.id,
      name: o.name,
      rank: o.rank || null,
      role: o.role,
      department: o.department || null,
      email: o.email || null,
      phone: o.phone || null,
      salary: Number(o.salary ?? 0),
      status: o.status || 'Active',
      avatar_url: o.avatar || o.avatarUrl || null,
      hire_date: o.hireDate || null,
    }),
  },

  projects: {
    fromDb: (row) => ({
      id: row.id,
      name: row.name,
      category: row.client || 'Engineering',
      client: row.client || '',
      budget: Number(row.budget ?? 0),
      spent: Number(row.spent ?? 0),
      startDate: row.start_date || '',
      dueDate: row.deadline || '',
      deadline: row.deadline || '',
      status: row.status || 'On Track',
      progress: Number(row.progress ?? 0),
      lead: row.lead || '',
      description: row.description || '',
    }),
    toDb: (p) => ({
      id: p.id,
      name: p.name,
      client: p.client || p.category || null,
      budget: Number(p.budget ?? 0),
      spent: Number(p.spent ?? 0),
      start_date: p.startDate || null,
      deadline: p.dueDate || p.deadline || null,
      status: p.status || 'On Track',
      progress: Number(p.progress ?? 0),
      lead: p.lead || null,
      description: p.description || null,
    }),
  },

  tasks: {
    fromDb: (row) => ({
      id: row.id,
      title: row.title,
      description: row.description || '',
      module: row.module || 'General',
      priority: row.priority || 'High',
      stage: row.stage || 'todo',
      blockedReason: row.blocked_reason || '',
      assignee: row.assignee || '',
      assigneeAvatar: row.assignee_avatar || '',
      dueDate: row.due_date || '',
      progress: Number(row.progress ?? 0),
      completedAt: row.completed_at || '',
    }),
    toDb: (t) => ({
      id: t.id,
      title: t.title,
      description: t.description || null,
      module: t.module || 'General',
      priority: t.priority || 'High',
      stage: t.stage || 'todo',
      blocked_reason: t.blockedReason || null,
      assignee: t.assignee || null,
      assignee_avatar: t.assigneeAvatar || null,
      due_date: t.dueDate || null,
      progress: Number(t.progress ?? 0),
      completed_at: t.completedAt || null,
    }),
  },

  notes: {
    fromDb: (row) => ({
      id: row.id,
      title: row.title,
      content: row.content_html || '',
      contentHtml: row.content_html || '',
      isTeam: Boolean(row.is_team),
      authorId: row.author_id || 'system',
      author: row.author_name || 'SDM Admin',
      authorName: row.author_name || 'SDM Admin',
      category: row.category || 'General',
      tags: safeJsonParse(row.tags, []),
      isPinned: Boolean(row.is_pinned),
      colorTag: row.color_tag || '#0071E3',
      createdAt: row.created_at || '',
    }),
    toDb: (n) => ({
      id: n.id,
      title: n.title,
      content_html: n.content ?? n.contentHtml ?? '',
      is_team: n.isTeam ? 1 : 0,
      author_id: n.authorId || 'system',
      author_name: n.author || n.authorName || 'SDM Admin',
      category: n.category || 'General',
      tags: JSON.stringify(Array.isArray(n.tags) ? n.tags : []),
      is_pinned: n.isPinned ? 1 : 0,
      color_tag: n.colorTag || '#0071E3',
      updated_at: new Date().toISOString(),
    }),
  },

  reminders: {
    fromDb: (row) => ({
      id: row.id,
      noteId: row.note_id || '',
      title: row.title,
      timestamp: row.timestamp,
      recurringInterval: row.recurring_interval || 'none',
      priority: row.priority || 'High',
      status: row.status || 'pending',
      assignedUserId: row.assigned_user_id || '',
      createdAt: row.created_at || '',
    }),
    toDb: (r) => ({
      id: r.id,
      note_id: r.noteId || null,
      title: r.title,
      timestamp: r.timestamp || new Date().toISOString(),
      recurring_interval: r.recurringInterval || 'none',
      priority: r.priority || 'High',
      status: r.status || 'pending',
      assigned_user_id: r.assignedUserId || null,
    }),
  },

  custom_modules: {
    fromDb: (row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      icon: row.icon || 'Layers',
      category: row.category || 'Engineering',
      description: row.description || '',
      fields: safeJsonParse(row.fields, []),
      records: safeJsonParse(row.records, []),
    }),
    toDb: (cm) => ({
      id: cm.id,
      name: cm.name,
      slug: cm.slug,
      icon: cm.icon || 'Layers',
      category: cm.category || 'Engineering',
      description: cm.description || null,
      fields: JSON.stringify(Array.isArray(cm.fields) ? cm.fields : []),
      records: JSON.stringify(Array.isArray(cm.records) ? cm.records : []),
      updated_at: new Date().toISOString(),
    }),
  },

  audit_logs: {
    fromDb: (row) => ({
      id: row.id,
      timestamp: row.timestamp,
      user: row.user,
      role: row.role || '',
      action: row.action,
      details: row.details || '',
    }),
    toDb: (l) => ({
      id: l.id,
      timestamp: l.timestamp || new Date().toISOString(),
      user: l.user || 'SDM Admin',
      role: l.role || null,
      action: l.action,
      details: l.details || null,
    }),
  },

  exercises: {
    fromDb: (row) => {
      const isBw = row.equipment === 'Bodyweight';
      const iconByMuscle = {
        Chest: isBw ? 'pushup' : 'press',
        Back: isBw ? 'pullup' : 'row',
        Shoulders: isBw ? 'dip' : 'shoulder',
        Arms: isBw ? 'dip' : 'curl',
        Legs: isBw ? 'lunge' : 'squat',
        Core: 'plank',
      };
      const colorByMuscle = {
        Chest: isBw ? { bg: 'rgba(27, 94, 32, 0.10)', fg: '#1B5E20' } : { bg: 'rgba(0, 113, 227, 0.10)', fg: '#0071E3' },
        Back: { bg: 'rgba(27, 94, 32, 0.10)', fg: '#1B5E20' },
        Shoulders: { bg: 'rgba(88, 86, 214, 0.10)', fg: '#5856D6' },
        Arms: { bg: 'rgba(0, 113, 227, 0.10)', fg: '#0071E3' },
        Legs: { bg: 'rgba(230, 81, 0, 0.10)', fg: '#E65100' },
        Core: { bg: 'rgba(198, 40, 40, 0.10)', fg: '#C62828' },
      };
      const palette = colorByMuscle[row.muscle] || { bg: 'rgba(0, 113, 227, 0.10)', fg: '#0071E3' };
      return {
        id: row.id,
        name: row.name,
        equipment: row.equipment,
        muscle: row.muscle,
        difficulty: row.difficulty || 'Beginner',
        sets: Number(row.sets ?? 3),
        reps: row.reps || '10–12',
        restSec: Number(row.rest_sec ?? 60),
        iconType: iconByMuscle[row.muscle] || (isBw ? 'pushup' : 'dumbbell'),
        accentBg: palette.bg,
        accentColor: palette.fg,
        cues: row.cues || '',
        isCustom: String(row.id || '').startsWith('EX-CUSTOM-'),
      };
    },
    toDb: (e) => ({
      id: e.id,
      name: e.name,
      equipment: e.equipment,
      muscle: e.muscle,
      difficulty: e.difficulty || 'Beginner',
      sets: Number(e.sets ?? 3),
      reps: e.reps || '10–12',
      rest_sec: Number(e.restSec ?? e.rest_sec ?? 60),
      cues: e.cues || '',
    }),
  },
};

/**
 * Universal broadcast channel for cross-device state synchronization
 */
let broadcastChannel = null;

export function getBroadcastChannel() {
  if (!isSupabaseConfigured || !supabase) return null;
  if (!broadcastChannel) {
    broadcastChannel = supabase.channel('erp-sync-broadcast', {
      config: { broadcast: { self: false } },
    });
    broadcastChannel.subscribe((status) => {
      console.log(`[Supabase Broadcast Channel]: ${status}`);
    });
  }
  return broadcastChannel;
}

export async function broadcastStateUpdate(scope, payload) {
  const channel = getBroadcastChannel();
  if (channel) {
    try {
      await channel.send({
        type: 'broadcast',
        event: 'state_mutation',
        payload: {
          scope,
          data: payload,
          source: CLIENT_SESSION_ID,
          timestamp: Date.now(),
        },
      });
    } catch (err) {
      console.warn('[Broadcast Error]:', err);
    }
  }
}

/**
 * Fetch the entire SDM ERP database directly from Supabase (works natively on Android APK & Web!)
 */
export async function fetchAllFromSupabase() {
  if (!isSupabaseConfigured || !supabase) return { ok: false, error: 'Supabase not configured' };

  try {
    const [
      cfgRes,
      invRes,
      invcRes,
      txRes,
      opsRes,
      projRes,
      taskRes,
      noteRes,
      remRes,
      staffRes,
      modRes,
      logRes,
    ] = await Promise.all([
      supabase.from('company_config').select('*').eq('id', 'default').maybeSingle(),
      supabase.from('inventory').select('*').order('created_at', { ascending: true }),
      supabase.from('invoices').select('*').order('created_at', { ascending: false }),
      supabase.from('transactions').select('*').order('date', { ascending: false }),
      supabase.from('operatives').select('*').order('created_at', { ascending: true }),
      supabase.from('projects').select('*').order('created_at', { ascending: true }),
      supabase.from('tasks').select('*').order('created_at', { ascending: true }),
      supabase.from('notes').select('*').order('created_at', { ascending: false }),
      supabase.from('reminders').select('*').order('timestamp', { ascending: true }),
      supabase.from('staff_accounts').select('*').order('created_at', { ascending: true }),
      supabase.from('custom_modules').select('*').order('created_at', { ascending: true }),
      supabase.from('audit_logs').select('*').order('timestamp', { ascending: false }).limit(200),
    ]);

    const firstError = [
      cfgRes, invRes, invcRes, txRes, opsRes, projRes,
      taskRes, noteRes, remRes, staffRes, modRes, logRes,
    ].find(r => r.error)?.error;

    if (firstError) {
      return { ok: false, error: firstError.message };
    }

    return {
      ok: true,
      data: {
        config: cfgRes.data ? mappers.company_config.fromDb(cfgRes.data) : null,
        inventory: (invRes.data || []).map(mappers.inventory.fromDb),
        invoices: (invcRes.data || []).map(mappers.invoices.fromDb),
        transactions: (txRes.data || []).map(mappers.transactions.fromDb),
        operatives: (opsRes.data || []).map(mappers.operatives.fromDb),
        projects: (projRes.data || []).map(mappers.projects.fromDb),
        tasks: (taskRes.data || []).map(mappers.tasks.fromDb),
        notes: (noteRes.data || []).map(mappers.notes.fromDb),
        reminders: (remRes.data || []).map(mappers.reminders.fromDb),
        staffAccounts: (staffRes.data || []).map(mappers.staff_accounts.fromDb),
        customModules: (modRes.data || []).map(mappers.custom_modules.fromDb),
        auditLogs: (logRes.data || []).map(mappers.audit_logs.fromDb),
      },
    };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/**
 * Fetch exercises directly from Supabase
 */
export async function fetchExercisesFromSupabase() {
  if (!isSupabaseConfigured || !supabase) return { ok: false };
  try {
    const { data, error } = await supabase
      .from('exercises')
      .select('*')
      .order('created_at', { ascending: true });
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: (data || []).map(mappers.exercises.fromDb) };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function upsertExerciseToSupabase(exercise) {
  if (!isSupabaseConfigured || !supabase) return { ok: false };
  try {
    const row = mappers.exercises.toDb(exercise);
    const { error } = await supabase.from('exercises').upsert(row, { onConflict: 'id' });
    if (!error) await broadcastStateUpdate('exercises', row);
    return { ok: !error, error: error?.message };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function deleteExerciseFromSupabase(id) {
  if (!isSupabaseConfigured || !supabase) return { ok: false };
  try {
    const { error } = await supabase.from('exercises').delete().eq('id', id);
    if (!error) await broadcastStateUpdate('exercises_delete', { id });
    return { ok: !error, error: error?.message };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/**
 * Upload branding assets (logos, avatars, wallpapers) to Supabase Storage with cache busting
 */
export async function uploadBrandingAssetToSupabase(file, folder = 'branding') {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured yet');
  }

  const fileExt = file.name ? file.name.split('.').pop() : 'png';
  const cleanFileName = `${folder}/${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${fileExt}`;

  const { error } = await supabase.storage
    .from('erp-assets')
    .upload(cleanFileName, file, {
      cacheControl: '0',
      upsert: true,
      contentType: file.type || 'image/png',
    });

  if (error) {
    console.error('[Supabase Storage Upload Error]:', error);
    throw error;
  }

  const { data: publicUrlData } = supabase.storage
    .from('erp-assets')
    .getPublicUrl(cleanFileName);

  return `${publicUrlData.publicUrl}?t=${Date.now()}`;
}

/**
 * Persist updated company configuration directly into Supabase PostgreSQL
 */
export async function saveCompanyConfigToSupabase(config) {
  if (!isSupabaseConfigured || !supabase) return { ok: false };

  try {
    const payload = mappers.company_config.toDb(config);
    const { data, error } = await supabase
      .from('company_config')
      .upsert(payload, { onConflict: 'id' });

    if (error) {
      console.warn('[Supabase Config Save Error]:', error.message);
      return { ok: false, error: error.message };
    }

    await broadcastStateUpdate('company_config', payload);
    return { ok: true, data };
  } catch (err) {
    console.warn('[Supabase Exception]:', err.message);
    return { ok: false, error: err.message };
  }
}

/**
 * Upsert mapped collection directly into Supabase PostgreSQL and broadcast change
 */
export async function syncCollectionToSupabase(table, items) {
  if (!isSupabaseConfigured || !supabase || !Array.isArray(items)) return { ok: false };
  const mapper = mappers[table];
  if (!mapper) return { ok: false, error: `Unknown table: ${table}` };

  try {
    const rows = items.map(mapper.toDb).filter(r => r && r.id);
    if (rows.length > 0) {
      const { error } = await supabase.from(table).upsert(rows, { onConflict: 'id' });
      if (error) {
        console.warn(`[Supabase Sync Error] ${table}:`, error.message);
        return { ok: false, error: error.message };
      }
    }
    await broadcastStateUpdate(table, { count: rows.length });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/**
 * Sync full ERP collection state cleanly to Supabase (upserts + deletes removed rows safely)
 */
export async function syncTableDiffToSupabase(table, items, { allowDeleteAll = false } = {}) {
  if (!isSupabaseConfigured || !supabase || !Array.isArray(items)) return { ok: false };
  const mapper = mappers[table];
  if (!mapper) return { ok: false, error: `Unknown table: ${table}` };

  try {
    const rows = items.map(mapper.toDb).filter(r => r && r.id);
    const desiredIds = new Set(rows.map(r => r.id));

    if (rows.length > 0) {
      const { error: upsertErr } = await supabase.from(table).upsert(rows, { onConflict: 'id' });
      if (upsertErr) {
        console.warn(`[Supabase Upsert Error] ${table}:`, upsertErr.message);
        return { ok: false, error: upsertErr.message };
      }
    }

    // Reconcile deletions (skip wiping an entire table accidentally if items is empty)
    if (rows.length > 0 || allowDeleteAll) {
      const { data: existing, error: listErr } = await supabase.from(table).select('id');
      if (!listErr && Array.isArray(existing)) {
        const toDelete = existing.map(r => r.id).filter(id => !desiredIds.has(id));
        if (toDelete.length > 0) {
          await supabase.from(table).delete().in('id', toDelete);
        }
      }
    }

    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

/**
 * Push an entire client state snapshot to Supabase in parallel
 */
export async function syncFullStateToSupabase(state) {
  if (!isSupabaseConfigured || !supabase) return { ok: false };

  const tasks = [];
  if (state.config) tasks.push(saveCompanyConfigToSupabase(state.config));
  const tableMap = [
    ['inventory', state.inventory],
    ['invoices', state.invoices],
    ['transactions', state.transactions],
    ['operatives', state.operatives],
    ['projects', state.projects],
    ['tasks', state.tasks],
    ['notes', state.notes],
    ['reminders', state.reminders],
    ['staff_accounts', state.staffAccounts],
    ['custom_modules', state.customModules],
    ['audit_logs', Array.isArray(state.auditLogs) ? state.auditLogs.slice(0, 200) : null],
  ];

  for (const [table, items] of tableMap) {
    if (Array.isArray(items)) {
      tasks.push(syncTableDiffToSupabase(table, items));
    }
  }

  const results = await Promise.all(tasks);
  const failed = results.filter(r => r && r.ok === false);
  if (failed.length === 0) {
    await broadcastStateUpdate('all_tables', { syncedAt: Date.now() });
  }
  return { ok: failed.length === 0, failedCount: failed.length };
}
