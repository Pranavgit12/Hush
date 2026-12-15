import { createHash, randomUUID } from 'crypto';
import { readFile, writeFile, mkdir } from 'fs/promises';
import { join } from 'path';

const DATA_DIR = join(process.cwd(), 'server', 'data');
const DB_PATH = join(DATA_DIR, 'db.json');

async function ensureDataDir() {
  try { await readFile(DATA_DIR); } catch { await mkdir(DATA_DIR, { recursive: true }); }
}

let db = {};
async function loadDb() {
  await ensureDataDir();
  try { db = JSON.parse(await readFile(DB_PATH, 'utf-8')); } catch { db = { users: [], posts: [], reports: [], blocks: [], otp: {} }; }
}
async function saveDb() {
  await writeFile(DB_PATH, JSON.stringify(db, null, 2));
}

// Helper: hash password with scrypt
async function hashPassword(password) {
  const salt = randomUUID(); // 16-byte salt
  const derived = await createHash('scrypt').update(Buffer(password + salt, 'utf8')).digest('hex');
  // Combine salt + hash for storage; login will split
  return `${salt}:${derived}`;
}

// Helper: verify password
async function verifyPassword(stored, candidate) {
  const [salt, hash] = stored.split(':');
  const derived = await createHash('scrypt').update(Buffer(candidate + salt, 'utf8')).digest('hex');
  return hash === derived;
}

// Rate limit simple per IP (in-memory for this session)
const rateLimit = new Map();
function checkRateLimit(ip, key, max = 5, windowMs = 60000) {
  const now = Date.now();
  const entries = rateLimit.get(key) || [];
  const recent = entries.filter(e => now - e < windowMs);
  if (recent.length >= max) return false;
  recent.push(now);
  rateLimit.set(key, recent);
  return true;
}

// ---- Endpoints ----

async function handleRequest(req, res) {
  await loadDb();
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = url.pathname;
  const method = method;
  const ip = req.socket.remoteAddress || '127.0.0.1';
  const origin = url.searchParams.get('origin') || '';

  // CORS headers
  const corsHeaders = {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Credentials': 'true',
  };

  if (method === 'OPTIONS') {
    res.writeHead(200, { ...corsHeaders, 'Content-Length': 0 });
    res.end();
    return;
  }

  // Set CORS for all responses
  res.setHeader('Access-Control-Allow-Origin', origin || '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  // Parse body
  let body = {};
  if (method !== 'GET' && method !== 'DELETE') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    body = JSON.parse(Buffer.concat(chunks).toString());
  }

  // ---- Auth session cookie handling ----
  let sessionCookie = req.headers['set-cookie'] ? req.headers['set-cookie'] : null;
  // We'll rely on Set-Cookie from response; for request we check cookie via url.searchParams maybe
  // For simplicity, use query param 'session' token for this demo; real use would use cookie

  // ---- Routes ----

  // GET /session - check if user has valid session
  if (path === '/session' && method === 'GET') {
    const sessionToken = url.searchParams.get('session');
    if (sessionToken && db.users.some(u => u.sessionToken === sessionToken)) {
      const user = db.users.find(u => u.sessionToken === sessionToken);
      // Return user info without password
      return res.json({ authenticated: true, user: { id: user.id, fullName: user.fullName, collegeEmail: user.collegeEmail, role: user.role || 'student' } });
    }
    return res.json({ authenticated: false });
  }

  // POST /signup
  if (path === '/signup' && method === 'POST') {
    const { fullName, collegeEmail, phone, college, password } = body;
    // Validate
    if (!fullName || fullName.trim().length < 2) return res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    if (!collegeEmail || !collegeEmail.includes('@')) return res.status(400).json({ error: 'Valid college email required.' });
    if (!phone || phone.replace(/\D/g, '').length < 7) return res.status(400).json({ error: 'Valid phone number required.' });
    if (!college) return res.status(400).json({ error: 'College/University required.' });
    if (!password || password.length < 10) return res.status(400).json({ error: 'Password must be at least 10 characters.' });

    // Check uniqueness
    await loadDb();
    if (db.users.some(u => u.collegeEmail === collegeEmail)) return res.status(409).json({ error: 'Account already exists with this email.' });
    if (db.users.some(u => u.phone === phone)) return res.status(409).json({ error: 'Account already exists with this phone.' });

    const passwordHash = await hashPassword(password);
    const id = randomUUID();
    const sessionToken = randomUUID();
    db.users.push({ id, fullName: fullName.trim(), collegeEmail: collegeEmail.trim(), phone: phone.trim(), college: college.trim(), passwordHash, sessionToken, role: 'student' });
    await saveDb();
    return res.json({ requiresOtp: false, authenticated: true, user: { id, fullName: fullName.trim(), collegeEmail: collegeEmail.trim(), role: 'student' }, sessionToken });
  }

  // POST /login
  if (path === '/login' && method === 'POST') {
    const { identifier, password } = body;
    if (!identifier || !password) return res.status(400).json({ error: 'Phone/email and password required.' });

    await loadDb();
    const user = db.users.find(u => u.collegeEmail === identifier || u.phone === identifier);
    if (!user) return res.status(401).json({ error: 'Invalid credentials.' });

    const valid = await verifyPassword(user.passwordHash, password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials.' });

    const sessionToken = randomUUID();
    user.sessionToken = sessionToken;
    await saveDb();
    return res.json({ authenticated: true, user: { id: user.id, fullName: user.fullName, collegeEmail: user.collegeEmail, role: user.role || 'student' }, sessionToken });
  }

  // POST /otp/send
  if (path === '/otp/send' && method === 'POST') {
    const { phoneNumber } = body;
    if (!phoneNumber) return res.status(400).json({ error: 'Phone number required.' });

    await loadDb();
    // Simple dev OTP: store a 6-digit code; in production would integrate with Twilio etc.
    const code = String(Math.floor(100000 + Math.random() * 900000)).padStart(6, '0');
    const phoneKey = phoneNumber.replace(/\D/g, '');
    db.otp[phoneKey] = { code, createdAt: Date.now(), attempts: 0 };
    await saveDb();
    // In real implementation, would send via SMS provider; here we just accept that code can be verified via /otp/verify
    return res.json({ success: true, message: 'OTP sent (dev mode).' });
  }

  // POST /otp/verify
  if (path === '/otp/verify' && method === 'POST') {
    const { phoneNumber, code } = body;
    if (!phoneNumber || !code) return res.status(400).json({ error: 'Phone and code required.' });

    await loadDb();
    const phoneKey = phoneNumber.replace(/\D/g, '');
    const entry = db.otp[phoneKey];
    if (!entry) return res.status(400).json({ error: 'No OTP request found for this phone.' });

    entry.attempts += 1;
    if (entry.attempts > 3) { delete db.otp[phoneKey]; await saveDb(); return res.status(400).json({ error: 'Too many attempts. Request a new code.' }); }

    if (entry.code !== code) return res.status(400).json({ error: 'Invalid code.' });

    // OTP verified - could also log in user; for demo just delete and success
    delete db.otp[phoneKey];
    await saveDb();
    return res.json({ verified: true });
  }

  // GET /feed - fetch posts for campus feed (protected by session)
  if (path === '/feed' && method === 'GET') {
    const sessionToken = url.searchParams.get('session');
    if (!sessionToken) return res.status(401).json({ error: 'Unauthenticated.' });

    await loadDb();
    const user = db.users.find(u => u.sessionToken === sessionToken);
    if (!user) return res.status(401).json({ error: 'Unauthenticated.' });

    // Filter out posts by blocked users and reported posts pending moderation
    let posts = db.posts.filter(p => p.status !== 'removed');
    // Remove posts by blocked users
    const blockedIds = new Set(db.blocks.map(b => b.blockedId));
    posts = posts.filter(p => !blockedIds.has(p.authorId));
    // Remove posts with pending report that resulted in removal
    posts = posts.filter(p => {
      const pendingReports = db.reports.filter(r => r.postId === p.id && r.status === 'pending');
      return pendingReports.length === 0 || pendingReports.every(r => r.resolved !== 'remove');
    });

    // Return pseudonymized posts
    const result = posts.map(p => ({
      id: p.id,
      category: p.category,
      title: p.title,
      username: p.pseudonym,
      department: p.department,
      time: p.time,
      likes: p.likes,
      comments: p.comments,
      hot: p.hot,
    }));
    return res.json({ posts: result });
  }

  // POST /posts - create new anonymous post
  if (path === '/posts' && method === 'POST') {
    const sessionToken = url.searchParams.get('session');
    if (!sessionToken) return res.status(401).json({ error: 'Unauthenticated.' });

    await loadDb();
    const user = db.users.find(u => u.sessionToken === sessionToken);
    if (!user) return res.status(401).json({ error: 'Unauthenticated.' });

    const { title, category } = body;
    if (!title || title.trim().length < 5 || title.trim().length > 300) return res.status(400).json({ error: 'Post title must be 5-300 characters.' });
    if (!category || !['CRUSHES', 'CONFESSIONS', 'RANTS', 'CAMPUS TEA', 'ROOMMATES & HOUSING', 'TRENDING'].includes(category)) return res.status(400).json({ error: 'Invalid category.' });

    // Validate content does not contain personal info patterns (email, phone, URLs beyond hush domains)
    const disallowedPatterns = [/[\w\.-]+@[\w\.-]+\.\w{2,}/, /\+\d{1,3}\s?\d{3,}/, /(https?|ftp):\/\/[^\s]+/gi];
    for (const pattern of disallowedPatterns) {
      if (pattern.test(title)) return res.status(400).json({ error: 'Post content contains disallowed personal information or links.' });
    }

    const pseudonym = `Hidden Voice #${String(db.posts.length + 1).padStart(3, '0')}`;
    const post = {
      id: randomUUID(),
      authorId: user.id,
      pseudonym,
      category,
      title: title.trim(),
      department: user.department, // optional, could be empty
      time: new Date().toISOString(),
      likes: 0,
      comments: 0,
      hot: false,
      status: 'pending', // default status; can be 'published' immediately
    };
    db.posts.push(post);
    await saveDb();
    return res.json({ id: post.id, pseudonym, success: true });
  }

  // POST /posts/:id/like
  if (path.startsWith('/posts/') && method === 'POST' && path.endsWith('/like')) {
    const postId = path.split('/')[2];
    const sessionToken = url.searchParams.get('session');
    if (!sessionToken) return res.status(401).json({ error: 'Unauthenticated.' });

    await loadDb();
    const post = db.posts.find(p => p.id === postId);
    if (!post) return res.status(404).json({ error: 'Post not found.' });
    post.likes += 1;
    await saveDb();
    return res.json({ likes: post.likes, success: true });
  }

  // POST /reports
  if (path === '/reports' && method === 'POST') {
    const sessionToken = url.searchParams.get('session');
    if (!sessionToken) return res.status(401).json({ error: 'Unauthenticated.' });

    await loadDb();
    const user = db.users.find(u => u.sessionToken === sessionToken);
    if (!user) return res.status(401).json({ error: 'Unauthenticated.' });

    const { postId, reason } = body;
    if (!postId || !reason) return res.status(400).json({ error: 'postId and reason required.' });

    // Check user not already reported this post
    const alreadyReported = db.reports.some(r => r.postId === postId && r.reporterId === user.id && r.status !== 'resolved');
    if (alreadyReported) return res.status(409).json({ error: 'You have already reported this post.' });

    db.reports.push({ id: randomUUID(), postId, reporterId: user.id, reason, status: 'pending', createdAt: new Date().toISOString() });
    await saveDb();
    return res.json({ success: true, reportId: db.reports[db.reports.length - 1].id });
  }

  // GET /moderation/reports - for moderators (role check)
  if (path === '/moderation/reports' && method === 'GET') {
    const sessionToken = url.searchParams.get('session');
    if (!sessionToken) return res.status(401).json({ error: 'Unauthenticated.' });

    await loadDb();
    const user = db.users.find(u => u.sessionToken === sessionToken);
    if (!user || user.role !== 'moderator') return res.status(403).json({ error: 'Moderator access required.' });

    const pending = db.reports.filter(r => r.status === 'pending');
    return res.json({ reports: pending });
  }

  // POST /moderation/reports/:id/resolve
  if (path.startsWith('/moderation/reports/') && method === 'POST' && path.endsWith('/resolve')) {
    const reportId = path.split('/')[3];
    const { action } = body; // 'dismiss' or 'remove'
    if (!action || !['dismiss', 'remove'].includes(action)) return res.status(400).json({ error: 'Invalid action.' });

    await loadDb();
    const report = db.reports.find(r => r.id === reportId);
    if (!report) return res.status(404).json({ error: 'Report not found.' });

    report.status = 'resolved';
    report.resolved = action === 'remove' ? 'remove' : 'dismiss';
    // If remove, mark associated post as removed
    if (action === 'remove') {
      const post = db.posts.find(p => p.id === report.postId);
      if (post) post.status = 'removed';
    }
    await saveDb();
    return res.json({ success: true, report });
  }

  // POST /blocks - block a user pseudonym
  if (path === '/blocks' && method === 'POST') {
    const sessionToken = url.searchParams.get('session');
    if (!sessionToken) return res.status(401).json({ error: 'Unauthenticated.' });

    await loadDb();
    const user = db.users.find(u => u.sessionToken === sessionToken);
    if (!user) return res.status(401).json({ error: 'Unauthenticated.' });

    const { blockedPseudonym } = body;
    if (!blockedPseudonym) return res.status(400).json({ error: 'blockedPseudonym required.' });

    // Store block: blockerId vs blockedPseudonym (we don't have blocked user id easily; store pseudonym for reference)
    db.blocks.push({ id: randomUUID(), blockerId: user.id, blockedPseudonym, createdAt: new Date().toISOString() });
    await saveDb();
    return res.json({ success: true });
  }

  // ---- 404 ----
  res.writeHead(404);
  res.end('Not found');
}

// ---- Server init ----

let server;
async function start() {
  await ensureDataDir();
  await loadDb();
  server = Bun.listen({ port: parseInt(process.env.PORT || '5000'), fetch: handleRequest, transport: 'http' }, async (req) => {
    // handleRequest will send response
  });
  console.log('HUSH backend running on port', server.port);
}

start().catch(err => console.error('Backend start error:', err));

// Graceful shutdown
// (Bun handles signals)

export { handleRequest, start };
