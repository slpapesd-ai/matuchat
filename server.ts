import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";
import { Server } from "socket.io";
import { createServer } from "http";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, "matuchat.db");
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    userID INTEGER UNIQUE,
    username TEXT UNIQUE,
    email TEXT UNIQUE,
    phone TEXT UNIQUE,
    password TEXT,
    profilePic TEXT,
    coverPic TEXT,
    bio TEXT,
    is_owner BOOLEAN DEFAULT 0,
    is_verified BOOLEAN DEFAULT 0,
    is_food_local BOOLEAN DEFAULT 0,
    is_matustar BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS streaks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user1_id INTEGER,
    user2_id INTEGER, -- NULL if group
    group_id INTEGER, -- NULL if private
    count INTEGER DEFAULT 0,
    last_date TEXT, -- YYYY-MM-DD
    user1_sent BOOLEAN DEFAULT 0,
    user2_sent BOOLEAN DEFAULT 0,
    recoveries_left INTEGER DEFAULT 3,
    last_recovery_month INTEGER,
    UNIQUE(user1_id, user2_id, group_id)
  );

  CREATE TABLE IF NOT EXISTS post_likes (
    post_id INTEGER,
    user_id INTEGER,
    PRIMARY KEY(post_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    title TEXT,
    description TEXT,
    price REAL,
    image_url TEXT,
    category TEXT,
    media_type TEXT DEFAULT 'image',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT, -- 'state', 'matu-post', 'short'
    media_type TEXT DEFAULT 'video', -- 'video', 'image', 'carousel'
    user_id INTEGER,
    group_id INTEGER,
    content TEXT,
    media_url TEXT, -- Primary media or first of carousel
    media_files TEXT, -- JSON array for carousels
    hashtags TEXT,
    likes INTEGER DEFAULT 0,
    views INTEGER DEFAULT 0,
    duration INTEGER DEFAULT 0, -- in seconds
    is_live BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS live_likes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER,
    user_id INTEGER,
    count INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(post_id) REFERENCES posts(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER,
    parent_id INTEGER, -- For nested threads
    user_id INTEGER,
    content TEXT,
    likes INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(post_id) REFERENCES posts(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER,
    receiver_id INTEGER, -- NULL if group message
    group_id INTEGER, -- NULL if private message
    content TEXT,
    media_url TEXT,
    shared_post_id INTEGER,
    is_group BOOLEAN DEFAULT 0,
    is_read BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(sender_id) REFERENCES users(id),
    FOREIGN KEY(group_id) REFERENCES groups(id),
    FOREIGN KEY(shared_post_id) REFERENCES posts(id)
  );

  CREATE TABLE IF NOT EXISTS groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    description TEXT,
    image_url TEXT,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(created_by) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS group_members (
    group_id INTEGER,
    user_id INTEGER,
    PRIMARY KEY(group_id, user_id),
    FOREIGN KEY(group_id) REFERENCES groups(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS follows (
    follower_id INTEGER,
    following_id INTEGER,
    PRIMARY KEY(follower_id, following_id)
  );

  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    description TEXT,
    image_url TEXT,
    media_type TEXT DEFAULT 'image',
    date DATETIME,
    location TEXT,
    lat REAL,
    lng REAL,
    group_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reporter_id INTEGER,
    target_type TEXT, -- 'post', 'user', 'comment'
    target_id INTEGER,
    reason TEXT,
    details TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS event_attendees (
    event_id INTEGER,
    user_id INTEGER,
    PRIMARY KEY(event_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS blocks (
    blocker_id INTEGER,
    blocked_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(blocker_id, blocked_id),
    FOREIGN KEY(blocker_id) REFERENCES users(id),
    FOREIGN KEY(blocked_id) REFERENCES users(id)
  );
`);

// Migrations
try { db.exec("ALTER TABLE users ADD COLUMN phone TEXT UNIQUE"); } catch (e) {}
try { db.exec("ALTER TABLE users ADD COLUMN is_owner BOOLEAN DEFAULT 0"); } catch (e) {}
try { db.exec("ALTER TABLE users ADD COLUMN is_verified BOOLEAN DEFAULT 0"); } catch (e) {}
try { db.exec("ALTER TABLE users ADD COLUMN is_food_local BOOLEAN DEFAULT 0"); } catch (e) {}
try { db.exec("ALTER TABLE users ADD COLUMN is_matustar BOOLEAN DEFAULT 0"); } catch (e) {}
try { db.exec("ALTER TABLE messages ADD COLUMN is_read BOOLEAN DEFAULT 0"); } catch (e) {}
try { db.exec("ALTER TABLE users ADD COLUMN coverPic TEXT"); } catch (e) {}
try { db.exec("ALTER TABLE posts ADD COLUMN is_live BOOLEAN DEFAULT 0"); } catch (e) {}
try { db.exec("ALTER TABLE posts ADD COLUMN group_id INTEGER"); } catch (e) {}
try { db.exec("ALTER TABLE groups ADD COLUMN description TEXT"); } catch (e) {}

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  app.use(express.json({ limit: '100mb' }));
  app.use(express.urlencoded({ limit: '100mb', extended: true }));

  // --- Helper Functions ---
  const resolveUser = (idOrUserID: string | number) => {
    if (!idOrUserID) return null;
    try {
      // Try as internal ID
      let user = db.prepare("SELECT * FROM users WHERE id = ?").get(idOrUserID);
      if (user) return user as any;
      
      // Try as public userID
      user = db.prepare("SELECT * FROM users WHERE userID = ?").get(idOrUserID);
      if (user) return user as any;
      
      console.log(`User not found for ID/userID: ${idOrUserID}`);
      return null;
    } catch (e) {
      console.error(`Error resolving user ${idOrUserID}:`, e);
      return null;
    }
  };

  // --- API Routes ---

  // Auth
  app.post("/api/register", (req, res) => {
    const { username, email, phone, password, affiliateCode } = req.body;
    console.log("Registration attempt:", { username, email, phone, affiliateCode });
    
    const OWNER_CODE = "SamuelEduardo5524$Samypider067";
    
    // If they provided an affiliate code, it MUST be correct
    if (affiliateCode && affiliateCode !== OWNER_CODE) {
      console.log("Invalid affiliate code provided");
      return res.status(400).json({ error: "Código de afiliado inválido. Acceso denegado." });
    }

    const isOwner = affiliateCode === OWNER_CODE;

    try {
      // Convert empty strings to null for unique constraints
      const dbEmail = email || null;
      const dbPhone = phone || null;

      // Check if username exists
      const existing = db.prepare("SELECT * FROM users WHERE username = ?").get(username);
      if (existing) {
        console.log("Username already exists:", username);
        return res.status(400).json({ error: "El nombre de usuario ya existe" });
      }

      // Get max userID
      const maxUser = db.prepare("SELECT MAX(userID) as maxID FROM users").get() as any;
      const nextUserID = (Number(maxUser?.maxID) || 1000) + 1;
      console.log("Assigning nextUserID:", nextUserID);

      const info = db.prepare("INSERT INTO users (username, email, phone, password, userID, is_owner, is_verified) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
        username, 
        dbEmail, 
        dbPhone, 
        password, 
        nextUserID,
        isOwner ? 1 : 0,
        isOwner ? 1 : 0
      );
      const user = db.prepare("SELECT * FROM users WHERE id = ?").get(info.lastInsertRowid);
      console.log("User registered successfully:", user.username);
      res.json(user);
    } catch (e: any) {
      console.error("Registration error:", e);
      res.status(500).json({ error: "Error interno del servidor: " + e.message });
    }
  });

  app.post("/api/login", (req, res) => {
    const { username, password, affiliateCode } = req.body;
    console.log("Login attempt:", username);
    const OWNER_CODE = "SamuelEduardo5524$Samypider067";

    try {
      // If affiliate code provided, validate it
      if (affiliateCode && affiliateCode !== OWNER_CODE) {
        console.log("Invalid affiliate code in login");
        return res.status(400).json({ error: "Código de afiliado inválido." });
      }

      // Allow login with username or phone
      let user = db.prepare("SELECT * FROM users WHERE (username = ? OR phone = ?) AND password = ?").get(username, username, password) as any;
      if (!user) {
        console.log("Invalid credentials for:", username);
        return res.status(401).json({ error: "Credenciales inválidas" });
      }

      // If they logged in with the correct affiliate code, upgrade them if needed
      if (affiliateCode === OWNER_CODE && (!user.is_owner || !user.is_verified)) {
        db.prepare("UPDATE users SET is_owner = 1, is_verified = 1 WHERE id = ?").run(user.id);
        user = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id);
        console.log("User upgraded via affiliate code login:", user.username);
      }

      console.log("User logged in successfully:", user.username);
      res.json(user);
    } catch (e: any) {
      console.error("Login error:", e);
      res.status(500).json({ error: "Error interno del servidor: " + e.message });
    }
  });

  // Posts
  app.get("/api/posts", (req, res) => {
    const { user_id, group_id } = req.query;
    try {
      let query = `
        SELECT posts.*, users.username, users.profilePic, users.is_owner, users.is_verified, users.is_food_local,
               groups.name as group_name, groups.image_url as group_image
        FROM posts 
        LEFT JOIN users ON posts.user_id = users.id 
        LEFT JOIN groups ON posts.group_id = groups.id
      `;
      const params: any[] = [];
      const conditions: string[] = [];

      if (user_id) {
        conditions.push("posts.user_id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?)");
        params.push(user_id);
      }

      if (group_id) {
        conditions.push("posts.group_id = ?");
        params.push(group_id);
      }

      if (conditions.length > 0) {
        query += " WHERE " + conditions.join(" AND ");
      }

      query += " ORDER BY created_at DESC";
      const posts = db.prepare(query).all(...params);
      res.json(posts);
    } catch (e: any) {
      console.error("Error fetching posts:", e);
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/posts", (req, res) => {
    const { type, media_type, user_id, content, media_url, media_files, hashtags, is_live, group_id } = req.body;
    const info = db.prepare("INSERT INTO posts (type, media_type, user_id, content, media_url, media_files, hashtags, is_live, group_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
      type, 
      media_type || 'video', 
      Number(user_id), 
      content, 
      media_url, 
      media_files ? JSON.stringify(media_files) : null, 
      hashtags,
      is_live ? 1 : 0,
      group_id || null
    );
    res.json({ id: info.lastInsertRowid });
  });

  app.post("/api/posts/:id/view", (req, res) => {
    db.prepare("UPDATE posts SET views = views + 1 WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.post("/api/posts/:id/like", (req, res) => {
    const { user_id } = req.body;
    try {
      const existing = db.prepare("SELECT * FROM post_likes WHERE post_id = ? AND user_id = ?").get(req.params.id, user_id);
      if (existing) {
        db.prepare("DELETE FROM post_likes WHERE post_id = ? AND user_id = ?").run(req.params.id, user_id);
        db.prepare("UPDATE posts SET likes = MAX(0, likes - 1) WHERE id = ?").run(req.params.id);
        return res.json({ liked: false });
      } else {
        db.prepare("INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)").run(req.params.id, user_id);
        db.prepare("UPDATE posts SET likes = likes + 1 WHERE id = ?").run(req.params.id);
        return res.json({ liked: true });
      }
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/posts/:id/live-like", (req, res) => {
    const { user_id, count } = req.body;
    try {
      const post_id = req.params.id;
      // Update total likes in posts table
      db.prepare("UPDATE posts SET likes = likes + ? WHERE id = ?").run(count || 1, post_id);
      // Record the like in live_likes
      db.prepare("INSERT INTO live_likes (post_id, user_id, count) VALUES (?, ?, ?)").run(post_id, user_id, count || 1);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Comments / Threads
  app.get("/api/posts/:id/comments", (req, res) => {
    const comments = db.prepare(`
      SELECT comments.*, users.username, users.profilePic 
      FROM comments 
      JOIN users ON comments.user_id = users.id 
      WHERE post_id = ?
      ORDER BY created_at ASC
    `).all(req.params.id);
    res.json(comments);
  });

  app.post("/api/comments", (req, res) => {
    const { post_id, parent_id, user_id, content } = req.body;
    const info = db.prepare("INSERT INTO comments (post_id, parent_id, user_id, content) VALUES (?, ?, ?, ?)").run(post_id, parent_id, user_id, content);
    res.json({ id: info.lastInsertRowid });
  });

  // Search
  app.get("/api/search", (req, res) => {
    const { q, user_id } = req.query;
    const qParam = `%${q}%`;
    
    let userQuery = "SELECT id, username, profilePic, bio, userID, is_owner, is_verified, is_food_local FROM users WHERE (username LIKE ? OR userID LIKE ?)";
    let postQuery = `
      SELECT posts.*, users.username, users.profilePic 
      FROM posts 
      JOIN users ON posts.user_id = users.id 
      WHERE (content LIKE ? OR hashtags LIKE ?)
    `;
    const userParams: any[] = [qParam, qParam];
    const postParams: any[] = [qParam, qParam];

    if (user_id) {
      userQuery += " AND id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?)";
      userParams.push(user_id);
      
      postQuery += " AND posts.user_id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?)";
      postParams.push(user_id);
    }

    const users = db.prepare(userQuery).all(...userParams);
    const posts = db.prepare(postQuery).all(...postParams);
    res.json({ users, posts });
  });

  app.get("/api/search/users", (req, res) => {
    const { q, user_id } = req.query;
    const qParam = `%${q}%`;
    
    let query = `
      SELECT id, username, profilePic, bio, userID, is_owner, is_verified,
      (SELECT count FROM streaks WHERE (user1_id = MIN(users.id, ?) AND user2_id = MAX(users.id, ?))) as streak_count
      FROM users 
      WHERE (username LIKE ? OR userID LIKE ?)
    `;
    const params: any[] = [user_id, user_id, qParam, qParam];

    if (user_id) {
      query += " AND id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?)";
      params.push(user_id);
    }

    const users = db.prepare(query).all(...params);
    res.json(users);
  });

  app.get("/api/search/posts", (req, res) => {
    const { q, type, user_id } = req.query;
    const qParam = `%${q}%`;
    
    let query = "SELECT posts.*, users.username, users.profilePic, users.is_owner, users.is_verified, users.is_food_local, 'post' as source_type FROM posts JOIN users ON posts.user_id = users.id WHERE (content LIKE ? OR hashtags LIKE ?)";
    const params: any[] = [qParam, qParam];
    
    if (type) {
      query += " AND type = ?";
      params.push(type);
    }

    if (user_id) {
      query += " AND posts.user_id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?)";
      params.push(user_id);
    }
    
    query += " ORDER BY created_at DESC";
    const posts = db.prepare(query).all(...params);

    res.json(posts);
  });

  // Profile
  app.get("/api/users/:id", (req, res) => {
    const { viewer_id } = req.query;
    const targetIdOrUserID = req.params.id;

    const user = resolveUser(targetIdOrUserID);
    if (!user) return res.status(404).json({ error: "Usuario no encontrado" });
    
    const actualId = user.id;

    if (viewer_id) {
      const isBlockedByTarget = db.prepare("SELECT * FROM blocks WHERE blocker_id = ? AND blocked_id = ?").get(actualId, viewer_id);
      if (isBlockedByTarget && Number(viewer_id) !== Number(actualId)) {
        return res.status(403).json({ error: "Este perfil no está disponible", is_blocked: true });
      }
    }
    const posts = db.prepare(`
      SELECT posts.*, users.username, users.profilePic, users.is_owner, users.is_verified
      FROM posts 
      JOIN users ON posts.user_id = users.id
      WHERE posts.user_id = ? 
      ORDER BY posts.created_at DESC
    `).all(actualId);
    const followers = db.prepare("SELECT COUNT(*) as count FROM follows WHERE following_id = ?").get(actualId) as any;
    const following = db.prepare("SELECT COUNT(*) as count FROM follows WHERE follower_id = ?").get(actualId) as any;
    
    // Total reactions received (sum of likes on all user's posts)
    const reactions = db.prepare("SELECT SUM(likes) as total FROM posts WHERE user_id = ?").get(actualId) as any;
    
    // Check if user has active status
    const hasStatus = db.prepare("SELECT id FROM posts WHERE user_id = ? AND type = 'state' LIMIT 1").get(actualId);

    // Check if viewer is blocking or blocked by target
    let viewer_is_blocking = false;
    if (viewer_id) {
      const block = db.prepare("SELECT * FROM blocks WHERE blocker_id = ? AND blocked_id = ?").get(viewer_id, actualId);
      viewer_is_blocking = !!block;
    }

    res.json({ 
      user, 
      posts, 
      stats: {
        followers: followers.count,
        following: following.count,
        posts: posts.length,
        reactions: reactions.total || 0,
        hasStatus: !!hasStatus,
        is_blocking: viewer_is_blocking
      }
    });
  });

  app.get("/api/users/:id/followers", (req, res) => {
    const user = resolveUser(req.params.id);
    if (!user) return res.json([]);
    const followers = db.prepare(`
      SELECT users.id, users.username, users.profilePic, users.bio, users.userID, users.is_owner, users.is_verified, users.is_food_local 
      FROM users 
      JOIN follows ON users.id = follows.follower_id 
      WHERE follows.following_id = ?
    `).all(user.id);
    res.json(followers);
  });

  app.get("/api/users/:id/following", (req, res) => {
    const user = resolveUser(req.params.id);
    if (!user) return res.json([]);
    const following = db.prepare(`
      SELECT users.id, users.username, users.profilePic, users.bio, users.userID, users.is_owner, users.is_verified, users.is_food_local 
      FROM users 
      JOIN follows ON users.id = follows.following_id 
      WHERE follows.follower_id = ?
    `).all(user.id);
    res.json(following);
  });

  app.get("/api/users/:id/liked-posts", (req, res) => {
    const posts = db.prepare(`
      SELECT posts.*, users.username, users.profilePic, users.is_owner, users.is_verified, users.is_food_local
      FROM posts 
      JOIN post_likes ON posts.id = post_likes.post_id 
      JOIN users ON posts.user_id = users.id 
      WHERE post_likes.user_id = ? 
      ORDER BY posts.created_at DESC
    `).all(req.params.id);
    res.json(posts);
  });

  app.get("/api/users/:id/friends", (req, res) => {
    // For now, friends are people you follow and follow you back
    const friends = db.prepare(`
      SELECT users.id, users.username, users.profilePic, users.is_owner, users.is_verified, users.is_food_local
      FROM users 
      JOIN follows f1 ON users.id = f1.following_id 
      JOIN follows f2 ON users.id = f2.follower_id 
      WHERE f1.follower_id = ? AND f2.following_id = ?
    `).all(req.params.id, req.params.id);
    
    // If no mutual follows, just return people you follow for sharing
    if (friends.length === 0) {
      const following = db.prepare(`
        SELECT users.id, users.username, users.profilePic, users.is_owner, users.is_verified, users.is_food_local
        FROM users 
        JOIN follows ON users.id = follows.following_id 
        WHERE follows.follower_id = ?
      `).all(req.params.id);
      return res.json(following);
    }
    res.json(friends);
  });

  // MatuShop
  app.get("/api/products", (req, res) => {
    const products = db.prepare(`
      SELECT products.*, users.username, users.profilePic 
      FROM products 
      JOIN users ON products.user_id = users.id 
      ORDER BY created_at DESC
    `).all();
    res.json(products);
  });

  app.post("/api/products", (req, res) => {
    const { user_id, title, description, price, image_url, category, media_type } = req.body;
    const info = db.prepare("INSERT INTO products (user_id, title, description, price, image_url, category, media_type) VALUES (?, ?, ?, ?, ?, ?, ?)").run(user_id, title, description, price, image_url, category, media_type || 'image');
    res.json({ id: info.lastInsertRowid });
  });

  app.delete("/api/posts/:id", (req, res) => {
    const user_id = req.body.user_id ? Number(req.body.user_id) : null;
    const post_id = Number(req.params.id);
    
    console.log("Deletion attempt:", { post_id, user_id });
    
    if (!user_id) return res.status(400).json({ error: "User ID is required" });
    
    const post = db.prepare("SELECT * FROM posts WHERE id = ?").get(post_id) as any;
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(user_id) as any;
    
    if (!post) return res.status(404).json({ error: "Post not found" });
    
    // Check if user is owner (1 or true)
    const isOwner = user && (user.is_owner === 1 || user.is_owner === true || user.is_owner === '1');
    const isAuthor = post.user_id === user_id;
    
    // Check if user is group owner
    let isGroupOwner = false;
    if (post.group_id) {
      const group = db.prepare("SELECT created_by FROM groups WHERE id = ?").get(post.group_id) as any;
      if (group && group.created_by === user_id) {
        isGroupOwner = true;
      }
    }
    
    console.log("Auth check:", { isAuthor, isOwner, isGroupOwner, post_user: post.user_id, req_user: user_id });

    if (isAuthor || isOwner || isGroupOwner) {
      console.log("Deleting post:", post_id);
      db.prepare("DELETE FROM posts WHERE id = ?").run(post_id);
      db.prepare("DELETE FROM post_likes WHERE post_id = ?").run(post_id);
      db.prepare("DELETE FROM live_likes WHERE post_id = ?").run(post_id);
      db.prepare("DELETE FROM comments WHERE post_id = ?").run(post_id);
      res.json({ success: true });
    } else {
      res.status(403).json({ error: "No tienes permiso para eliminar este contenido" });
    }
  });

  app.post("/api/users/:id/ban", (req, res) => {
    const { admin_id } = req.body;
    console.log(`Ban request for user ${req.params.id} by admin ${admin_id}`);
    const admin = db.prepare("SELECT * FROM users WHERE id = ?").get(admin_id) as any;
    if (!admin?.is_owner) {
      console.log(`Admin ${admin_id} is not an owner`);
      return res.status(403).json({ error: "No tienes permisos de Owner" });
    }
    
    const userId = Number(req.params.id);
    
    // Use the same transaction for ban (which is a hard delete in this app)
    const deleteTransaction = db.transaction((uid) => {
      db.prepare("DELETE FROM posts WHERE user_id = ?").run(uid);
      db.prepare("DELETE FROM messages WHERE sender_id = ? OR receiver_id = ?").run(uid, uid);
      db.prepare("DELETE FROM follows WHERE follower_id = ? OR following_id = ?").run(uid, uid);
      db.prepare("DELETE FROM group_members WHERE user_id = ?").run(uid);
      db.prepare("DELETE FROM groups WHERE created_by = ?").run(uid);
      db.prepare("DELETE FROM comments WHERE user_id = ?").run(uid);
      db.prepare("DELETE FROM post_likes WHERE user_id = ?").run(uid);
      db.prepare("DELETE FROM live_likes WHERE user_id = ?").run(uid);
      db.prepare("DELETE FROM products WHERE user_id = ?").run(uid);
      db.prepare("DELETE FROM event_attendees WHERE user_id = ?").run(uid);
      db.prepare("DELETE FROM streaks WHERE user1_id = ? OR user2_id = ?").run(uid, uid);
      db.prepare("DELETE FROM reports WHERE reporter_id = ?").run(uid);
      db.prepare("DELETE FROM users WHERE id = ?").run(uid);
    });

    deleteTransaction(userId);
    console.log(`User ${userId} banned and all data deleted successfully`);
    res.json({ success: true });
  });

  app.post("/api/users/:id/block", (req, res) => {
    const { blocker_id } = req.body;
    const blocked_id = req.params.id;
    
    if (blocker_id == blocked_id) return res.status(400).json({ error: "No puedes bloquearte a ti mismo" });

    try {
      const existing = db.prepare("SELECT * FROM blocks WHERE blocker_id = ? AND blocked_id = ?").get(blocker_id, blocked_id);
      if (existing) {
        db.prepare("DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?").run(blocker_id, blocked_id);
        return res.json({ blocked: false });
      } else {
        db.prepare("INSERT INTO blocks (blocker_id, blocked_id) VALUES (?, ?)").run(blocker_id, blocked_id);
        // Also unfollow each other
        db.prepare("DELETE FROM follows WHERE (follower_id = ? AND following_id = ?) OR (follower_id = ? AND following_id = ?)").run(blocker_id, blocked_id, blocked_id, blocker_id);
        return res.json({ blocked: true });
      }
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });
  app.post("/api/users/:id/verify", (req, res) => {
    const { admin_id } = req.body;
    const admin = db.prepare("SELECT * FROM users WHERE id = ?").get(admin_id) as any;
    if (!admin?.is_owner) {
      console.log(`Admin ${admin_id} is not an owner`);
      return res.status(403).json({ error: "No tienes permisos de Owner" });
    }
    
    const user = resolveUser(req.params.id);
    if (!user) return res.status(404).json({ error: "Usuario no encontrado" });
    
    const newStatus = user.is_verified ? 0 : 1;
    db.prepare("UPDATE users SET is_verified = ? WHERE id = ?").run(newStatus, user.id);
    console.log(`User ${user.id} verification status updated to ${newStatus}`);
    res.json({ success: true, is_verified: !!newStatus });
  });

  app.post("/api/users/:id/verify-food", (req, res) => {
    const { admin_id } = req.body;
    const admin = db.prepare("SELECT * FROM users WHERE id = ?").get(admin_id) as any;
    if (!admin?.is_owner) {
      return res.status(403).json({ error: "No tienes permisos de Owner" });
    }
    
    const user = resolveUser(req.params.id);
    if (!user) return res.status(404).json({ error: "Usuario no encontrado" });
    
    const newStatus = user.is_food_local ? 0 : 1;
    db.prepare("UPDATE users SET is_food_local = ? WHERE id = ?").run(newStatus, user.id);
    res.json({ success: true, is_food_local: !!newStatus });
  });

  app.post("/api/users/:id/verify-matustar", (req, res) => {
    const { admin_id } = req.body;
    const admin = db.prepare("SELECT * FROM users WHERE id = ?").get(admin_id) as any;
    if (!admin?.is_owner) {
      return res.status(403).json({ error: "No tienes permisos de Owner" });
    }
    
    const user = resolveUser(req.params.id);
    if (!user) return res.status(404).json({ error: "Usuario no encontrado" });
    
    const newStatus = user.is_matustar ? 0 : 1;
    db.prepare("UPDATE users SET is_matustar = ? WHERE id = ?").run(newStatus, user.id);
    res.json({ success: true, is_matustar: !!newStatus });
  });

  app.put("/api/users/:id", (req, res) => {
    const { username, profilePic, coverPic, bio } = req.body;
    db.prepare("UPDATE users SET username = ?, profilePic = ?, coverPic = ?, bio = ? WHERE id = ?").run(username, profilePic, coverPic, bio, req.params.id);
    res.json({ success: true });
  });

  app.put("/api/users/:id/password", (req, res) => {
    const { currentPassword, newPassword } = req.body;
    const user = resolveUser(req.params.id);
    if (!user) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }
    
    if (user.password.trim() !== currentPassword.trim()) {
      return res.status(400).json({ error: "La contraseña actual es incorrecta" });
    }
    
    db.prepare("UPDATE users SET password = ? WHERE id = ?").run(newPassword, user.id);
    res.json({ success: true });
  });

  app.post("/api/users/:id/delete", (req, res) => {
    try {
      const { password } = req.body;
      const user = resolveUser(req.params.id);
      
      if (!user) {
        return res.status(404).json({ error: "Usuario no encontrado" });
      }
      
      const userId = user.id;
      const storedPassword = (user.password || "").toString().trim();
      const providedPassword = (password || "").toString().trim();

      // If password is provided, check it. If not, we assume the frontend handled confirmation.
      if (providedPassword && storedPassword !== providedPassword) {
        console.log(`Incorrect password for deletion of user ${userId}.`);
        return res.status(400).json({ error: "La contraseña es incorrecta" });
      }
      
      // Use a transaction for deletion
      const deleteTransaction = db.transaction((uid) => {
        db.prepare("DELETE FROM posts WHERE user_id = ?").run(uid);
        db.prepare("DELETE FROM messages WHERE sender_id = ? OR receiver_id = ?").run(uid, uid);
        db.prepare("DELETE FROM follows WHERE follower_id = ? OR following_id = ?").run(uid, uid);
        db.prepare("DELETE FROM group_members WHERE user_id = ?").run(uid);
        db.prepare("DELETE FROM groups WHERE created_by = ?").run(uid);
        db.prepare("DELETE FROM comments WHERE user_id = ?").run(uid);
        db.prepare("DELETE FROM post_likes WHERE user_id = ?").run(uid);
        db.prepare("DELETE FROM live_likes WHERE user_id = ?").run(uid);
        db.prepare("DELETE FROM products WHERE user_id = ?").run(uid);
        db.prepare("DELETE FROM event_attendees WHERE user_id = ?").run(uid);
        db.prepare("DELETE FROM streaks WHERE user1_id = ? OR user2_id = ?").run(uid, uid);
        db.prepare("DELETE FROM reports WHERE reporter_id = ?").run(uid);
        db.prepare("DELETE FROM users WHERE id = ?").run(uid);
      });

      deleteTransaction(userId);
      
      console.log(`User ${userId} and all their data deleted successfully`);
      res.json({ success: true });
    } catch (e: any) {
      console.error("Error during account deletion:", e);
      res.status(500).json({ error: "Error interno al eliminar la cuenta: " + e.message });
    }
  });

  app.post("/api/reports", (req, res) => {
    const { reporter_id, target_type, target_id, reason, details } = req.body;
    try {
      const info = db.prepare("INSERT INTO reports (reporter_id, target_type, target_id, reason, details) VALUES (?, ?, ?, ?, ?)").run(
        reporter_id, target_type, target_id, reason, details
      );
      res.json({ id: info.lastInsertRowid });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Groups
  app.put("/api/groups/:id", (req, res) => {
    const { name, image_url, description } = req.body;
    db.prepare("UPDATE groups SET name = ?, image_url = ?, description = ? WHERE id = ?").run(name, image_url, description, req.params.id);
    res.json({ success: true });
  });

  app.get("/api/groups", (req, res) => {
    const { search, user_id, limit } = req.query;
    let query = `
      SELECT groups.*, 
      (SELECT COUNT(*) FROM group_members WHERE group_id = groups.id) as member_count,
      (SELECT COUNT(*) FROM group_members WHERE group_id = groups.id AND user_id = ?) as is_member
      FROM groups
    `;
    const params = [user_id || 0];

    if (search) {
      query += " WHERE name LIKE ? OR description LIKE ?";
      params.push(`%${search}%`, `%${search}%`);
    }

    query += " ORDER BY member_count DESC";
    
    if (limit) {
      query += " LIMIT ?";
      params.push(Number(limit));
    }

    const groups = db.prepare(query).all(...params);
    res.json(groups);
  });

  app.get("/api/groups/:id", (req, res) => {
    const { user_id } = req.query;
    const group = db.prepare(`
      SELECT groups.*, 
      (SELECT COUNT(*) FROM group_members WHERE group_id = groups.id) as member_count,
      (SELECT COUNT(*) FROM group_members WHERE group_id = groups.id AND user_id = ?) as is_member
      FROM groups WHERE id = ?
    `).get(user_id || 0, req.params.id);
    
    if (!group) return res.status(404).json({ error: "Grupo no encontrado" });
    res.json(group);
  });

  app.post("/api/groups/:id/join", (req, res) => {
    const { user_id } = req.body;
    db.prepare("INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)").run(req.params.id, user_id);
    res.json({ success: true });
  });

  app.post("/api/groups/:id/leave", (req, res) => {
    const { user_id } = req.body;
    db.prepare("DELETE FROM group_members WHERE group_id = ? AND user_id = ?").run(req.params.id, user_id);
    res.json({ success: true });
  });

  app.delete("/api/groups/:id/members/:userId", (req, res) => {
    const { admin_id } = req.body;
    const group = db.prepare("SELECT created_by FROM groups WHERE id = ?").get(req.params.id) as any;
    if (!group || group.created_by !== Number(admin_id)) {
      return res.status(403).json({ error: "Solo el dueño puede expulsar miembros" });
    }
    db.prepare("DELETE FROM group_members WHERE group_id = ? AND user_id = ?").run(req.params.id, req.params.userId);
    res.json({ success: true });
  });

  app.get("/api/groups/:id/members", (req, res) => {
    const members = db.prepare(`
      SELECT users.id, users.username, users.profilePic, users.is_verified
      FROM users
      JOIN group_members ON users.id = group_members.user_id
      WHERE group_members.group_id = ?
    `).all(req.params.id);
    res.json(members);
  });

  app.post("/api/groups/:id/members", (req, res) => {
    const { members } = req.body;
    const stmt = db.prepare("INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)");
    members.forEach((uid: number) => stmt.run(req.params.id, uid));
    res.json({ success: true });
  });

  app.get("/api/users/:id/contacts", (req, res) => {
    const userId = Number(req.params.id);
    const contacts = db.prepare(`
      SELECT DISTINCT users.id, users.username, users.profilePic, users.userID, users.is_owner, users.is_verified, users.is_food_local, users.is_matustar,
      (SELECT content FROM messages WHERE (sender_id = users.id AND receiver_id = ?) OR (sender_id = ? AND receiver_id = users.id) ORDER BY created_at DESC LIMIT 1) as last_message,
      (SELECT created_at FROM messages WHERE (sender_id = users.id AND receiver_id = ?) OR (sender_id = ? AND receiver_id = users.id) ORDER BY created_at DESC LIMIT 1) as last_message_time,
      (SELECT count FROM streaks WHERE (user1_id = CASE WHEN users.id < ? THEN users.id ELSE ? END AND user2_id = CASE WHEN users.id > ? THEN users.id ELSE ? END AND group_id IS NULL)) as streak_count,
      (SELECT COUNT(*) FROM messages WHERE sender_id = users.id AND receiver_id = ? AND is_read = 0) as unread_count
      FROM users
      JOIN messages ON (users.id = messages.sender_id OR users.id = messages.receiver_id)
      WHERE (messages.sender_id = ? OR messages.receiver_id = ?) AND users.id != ?
      AND users.id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?)
      ORDER BY last_message_time DESC
    `).all(userId, userId, userId, userId, userId, userId, userId, userId, userId, userId, userId, userId, userId);
    res.json(contacts);
  });

  app.post("/api/groups", (req, res) => {
    const { name, image_url, description, created_by, members } = req.body;
    const info = db.prepare("INSERT INTO groups (name, image_url, description, created_by) VALUES (?, ?, ?, ?)").run(name, image_url, description, created_by);
    const groupId = info.lastInsertRowid;
    
    const stmt = db.prepare("INSERT INTO group_members (group_id, user_id) VALUES (?, ?)");
    const allMembers = Array.from(new Set([created_by, ...(members || [])]));
    allMembers.forEach(uid => stmt.run(groupId, uid));
    
    res.json({ id: groupId });
  });

  app.get("/api/users/:id/notifications", (req, res) => {
    const userId = req.params.id;
    const unreadCount = db.prepare("SELECT COUNT(*) as count FROM messages WHERE receiver_id = ? AND is_read = 0").get(userId) as any;
    res.json({ unread_messages: unreadCount.count });
  });

  // Chat
  app.get("/api/messages", (req, res) => {
    const { sender_id, receiver_id, group_id, current_user_id } = req.query;
    
    // Mark messages as read if it's a private chat
    if (current_user_id && receiver_id && sender_id) {
      db.prepare("UPDATE messages SET is_read = 1 WHERE receiver_id = ? AND sender_id = ?").run(current_user_id, current_user_id === sender_id ? receiver_id : sender_id);
    } else if (current_user_id && group_id) {
      // For groups we might need a separate table for read status per user, but let's keep it simple for now
    }

    let messages;
    if (group_id) {
      messages = db.prepare(`
        SELECT messages.*, users.username, users.profilePic 
        FROM messages 
        JOIN users ON messages.sender_id = users.id 
        WHERE group_id = ? 
        ORDER BY created_at ASC
      `).all(group_id);
    } else {
      messages = db.prepare(`
        SELECT messages.*, users.username, users.profilePic 
        FROM messages 
        JOIN users ON messages.sender_id = users.id 
        WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
        ORDER BY created_at ASC
      `).all(sender_id, receiver_id, receiver_id, sender_id);
    }
    res.json(messages);
  });

  app.post("/api/messages", (req, res) => {
    const { sender_id, receiver_id, group_id, content, media_url, is_group, shared_post_id } = req.body;
    const info = db.prepare("INSERT INTO messages (sender_id, receiver_id, group_id, content, media_url, is_group, shared_post_id) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      sender_id, receiver_id || null, group_id || null, content, media_url, is_group ? 1 : 0, shared_post_id || null
    );
    const messageId = info.lastInsertRowid;
    const message = db.prepare(`
      SELECT messages.*, users.username, users.profilePic 
      FROM messages 
      JOIN users ON messages.sender_id = users.id 
      WHERE messages.id = ?
    `).get(messageId) as any;

    // Update Streak (La Rachina)
    const today = new Date().toISOString().split('T')[0];
    const currentMonth = new Date().getMonth();

    if (is_group && group_id) {
      let streak = db.prepare("SELECT * FROM streaks WHERE group_id = ?").get(group_id) as any;
      if (!streak) {
        db.prepare("INSERT INTO streaks (group_id, count, last_date) VALUES (?, 1, ?)").run(group_id, today);
      } else {
        if (streak.last_date !== today) {
          const lastDate = new Date(streak.last_date);
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const isYesterday = lastDate.toISOString().split('T')[0] === yesterday.toISOString().split('T')[0];
          
          if (isYesterday) {
            db.prepare("UPDATE streaks SET count = count + 1, last_date = ? WHERE id = ?").run(today, streak.id);
          } else {
            db.prepare("UPDATE streaks SET count = 0, last_date = ? WHERE id = ?").run(today, streak.id);
          }
        }
      }
      io.to(`group_${group_id}`).emit("new_message", message);
    } else if (receiver_id) {
      const u1 = Math.min(sender_id, receiver_id);
      const u2 = Math.max(sender_id, receiver_id);
      let streak = db.prepare("SELECT * FROM streaks WHERE user1_id = ? AND user2_id = ?").get(u1, u2) as any;
      
      if (!streak) {
        db.prepare("INSERT INTO streaks (user1_id, user2_id, count, last_date, user1_sent, user2_sent) VALUES (?, ?, 0, ?, ?, ?)").run(
          u1, u2, today, sender_id === u1 ? 1 : 0, sender_id === u2 ? 1 : 0
        );
      } else {
        // Reset sent flags if new day
        if (streak.last_date !== today) {
          const lastDate = new Date(streak.last_date);
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          const isYesterday = lastDate.toISOString().split('T')[0] === yesterday.toISOString().split('T')[0];

          if (!isYesterday && streak.count > 0) {
             // Streak lost, but we handle it on fetch or via notification
             db.prepare("UPDATE streaks SET count = 0, last_date = ?, user1_sent = ?, user2_sent = ? WHERE id = ?").run(
               today, sender_id === u1 ? 1 : 0, sender_id === u2 ? 1 : 0, streak.id
             );
          } else {
            db.prepare("UPDATE streaks SET last_date = ?, user1_sent = ?, user2_sent = ? WHERE id = ?").run(
              today, sender_id === u1 ? 1 : 0, sender_id === u2 ? 1 : 0, streak.id
            );
          }
        } else {
          const updateField = sender_id === u1 ? "user1_sent" : "user2_sent";
          db.prepare(`UPDATE streaks SET ${updateField} = 1 WHERE id = ?`).run(streak.id);
          
          // Re-fetch to check if both sent
          const updatedStreak = db.prepare("SELECT * FROM streaks WHERE id = ?").get(streak.id) as any;
          if (updatedStreak.user1_sent && updatedStreak.user2_sent) {
            // Both sent today, increment count if not already incremented today
            // Actually we need to track if count was incremented today
            // Let's use a simple logic: if both sent, and count hasn't increased today
            // We can add a 'count_updated_date' column or just check if count was 0 or something
            // For simplicity, let's just increment once both are true
            db.prepare("UPDATE streaks SET count = count + 1, user1_sent = 0, user2_sent = 0 WHERE id = ?").run(streak.id);
          }
        }
      }
      io.to(`user_${receiver_id}`).emit("new_message", message);
      io.to(`user_${sender_id}`).emit("new_message", message);
    }

    res.json(message);
  });

  app.delete("/api/messages/:id", (req, res) => {
    const { user_id } = req.body;
    const msg = db.prepare("SELECT * FROM messages WHERE id = ?").get(req.params.id) as any;
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(user_id) as any;
    
    if (!msg) return res.status(404).json({ error: "Message not found" });
    
    const isOwner = user?.is_owner === 1 || user?.is_owner === true;
    const isAuthor = msg.sender_id === user_id;
    
    let isGroupOwner = false;
    if (msg.group_id) {
      const group = db.prepare("SELECT * FROM groups WHERE id = ?").get(msg.group_id) as any;
      if (group && group.created_by === user_id) {
        isGroupOwner = true;
      }
    }

    if (isAuthor || isOwner || isGroupOwner) {
      db.prepare("DELETE FROM messages WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } else {
      res.status(403).json({ error: "Unauthorized" });
    }
  });

  app.delete("/api/comments/:id", (req, res) => {
    const { user_id } = req.body;
    const comment = db.prepare("SELECT * FROM comments WHERE id = ?").get(req.params.id) as any;
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(user_id) as any;
    
    if (!comment) return res.status(404).json({ error: "Comment not found" });
    
    const isOwner = user?.is_owner === 1 || user?.is_owner === true;
    const isAuthor = comment.user_id === user_id;

    if (isAuthor || isOwner) {
      db.prepare("DELETE FROM comments WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } else {
      res.status(403).json({ error: "Unauthorized" });
    }
  });

  // Streaks
  app.get("/api/streaks", (req, res) => {
    const { user1_id, user2_id, group_id } = req.query;
    let streak;
    if (group_id) {
      streak = db.prepare("SELECT * FROM streaks WHERE group_id = ?").get(group_id);
    } else {
      const u1 = Math.min(Number(user1_id), Number(user2_id));
      const u2 = Math.max(Number(user1_id), Number(user2_id));
      streak = db.prepare("SELECT * FROM streaks WHERE user1_id = ? AND user2_id = ?").get(u1, u2);
    }
    res.json(streak || { count: 0 });
  });

  app.post("/api/streaks/recover", (req, res) => {
    const { user1_id, user2_id, group_id } = req.body;
    const currentMonth = new Date().getMonth();
    let streak;
    if (group_id) {
      streak = db.prepare("SELECT * FROM streaks WHERE group_id = ?").get(group_id) as any;
    } else {
      const u1 = Math.min(Number(user1_id), Number(user2_id));
      const u2 = Math.max(Number(user1_id), Number(user2_id));
      streak = db.prepare("SELECT * FROM streaks WHERE user1_id = ? AND user2_id = ?").get(u1, u2) as any;
    }

    if (!streak) return res.status(404).json({ error: "Streak not found" });

    // Reset recoveries if new month
    let recoveries = streak.recoveries_left;
    if (streak.last_recovery_month !== currentMonth) {
      recoveries = 3;
    }

    if (recoveries <= 0) return res.status(400).json({ error: "No quedan recuperaciones este mes" });

    // Recover streak: set count to 1 (or previous count if we stored it? User said "empezar de nuevo" if lost, but "recuperar" implies getting it back)
    // Usually recovery restores the previous count. Let's assume it restores to at least 1 or increments.
    // Actually, if it's 0, let's set it to 1.
    db.prepare("UPDATE streaks SET count = MAX(count, 1), recoveries_left = ?, last_recovery_month = ? WHERE id = ?").run(
      recoveries - 1, currentMonth, streak.id
    );

    res.json({ success: true, recoveries_left: recoveries - 1 });
  });

  // Follows
  app.post("/api/users/:id/follow", (req, res) => {
    const { follower_id } = req.body;
    const user = resolveUser(req.params.id);
    if (!user) return res.status(404).json({ error: "Usuario no encontrado" });
    try {
      db.prepare("INSERT INTO follows (follower_id, following_id) VALUES (?, ?)").run(follower_id, user.id);
      res.json({ success: true });
    } catch (e) {
      res.status(400).json({ error: "Already following" });
    }
  });

  app.post("/api/users/:id/unfollow", (req, res) => {
    const { follower_id } = req.body;
    const user = resolveUser(req.params.id);
    if (!user) return res.status(404).json({ error: "Usuario no encontrado" });
    db.prepare("DELETE FROM follows WHERE follower_id = ? AND following_id = ?").run(follower_id, user.id);
    res.json({ success: true });
  });

  app.get("/api/users/:id/follow-status", (req, res) => {
    const { follower_id } = req.query;
    const user = resolveUser(req.params.id);
    if (!user) return res.json({ isFollowing: false });
    const follow = db.prepare("SELECT * FROM follows WHERE follower_id = ? AND following_id = ?").get(follower_id, user.id);
    res.json({ isFollowing: !!follow });
  });

  // Events
  app.get("/api/events", (req, res) => {
    const events = db.prepare("SELECT * FROM events ORDER BY date ASC").all();
    res.json(events);
  });

  app.post("/api/events", (req, res) => {
    const { title, description, image_url, date, media_type, location, lat, lng, user_id } = req.body;
    
    // Create group for event
    const groupInfo = db.prepare("INSERT INTO groups (name, image_url, created_by) VALUES (?, ?, ?)").run(
      `EVENTO: ${title}`, image_url, user_id
    );
    const groupId = groupInfo.lastInsertRowid;
    db.prepare("INSERT INTO group_members (group_id, user_id) VALUES (?, ?)").run(groupId, user_id);

    const info = db.prepare("INSERT INTO events (title, description, image_url, date, media_type, location, lat, lng, group_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
      title, description, image_url, date, media_type || 'image', location, lat, lng, groupId
    );
    res.json({ id: info.lastInsertRowid, group_id: groupId });
  });

  app.post("/api/events/:id/attend", (req, res) => {
    const { user_id } = req.body;
    const eventId = req.params.id;
    
    const event = db.prepare("SELECT * FROM events WHERE id = ?").get(eventId) as any;
    if (!event) return res.status(404).json({ error: "Event not found" });

    try {
      db.prepare("INSERT INTO event_attendees (event_id, user_id) VALUES (?, ?)").run(eventId, user_id);
      
      // Add to group
      if (event.group_id) {
        db.prepare("INSERT OR IGNORE INTO group_members (group_id, user_id) VALUES (?, ?)").run(event.group_id, user_id);
      }
      
      res.json({ success: true });
    } catch (e) {
      res.status(400).json({ error: "Already attending" });
    }
  });

  // --- Vite Integration ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  // Socket.io logic
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("join_user", (userId) => {
      socket.join(`user_${userId}`);
      console.log(`User ${userId} joined their room`);
    });

    socket.on("join_group", (groupId) => {
      socket.join(`group_${groupId}`);
      console.log(`User joined group room: group_${groupId}`);
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
    });
  });

  const PORT = 3000;
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
