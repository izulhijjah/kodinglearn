const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ONLINE_WINDOW_SECONDS = 75;

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers }
  });
}

function encodeBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function decodeBase64Url(value) {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new ApiError(401, "Sesi pengunjung tidak valid.");
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  try {
    const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
    return Uint8Array.from(binary, character => character.charCodeAt(0));
  } catch {
    throw new ApiError(401, "Sesi pengunjung tidak valid.");
  }
}

async function signVisitorId(visitorId, secret) {
  if (!secret) throw new ApiError(503, "SESSION_SECRET belum dikonfigurasi di Worker.");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(visitorId));
  return `${visitorId}.${encodeBase64Url(new Uint8Array(signature))}`;
}

async function visitorIdFromRequest(request, env) {
  const token = request.headers.get("Authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new ApiError(401, "Sesi pengunjung tidak tersedia.");

  const separator = token.lastIndexOf(".");
  if (separator < 1) throw new ApiError(401, "Sesi pengunjung tidak valid.");
  const visitorId = token.slice(0, separator);
  const suppliedSignature = decodeBase64Url(token.slice(separator + 1));
  const expectedToken = await signVisitorId(visitorId, env.SESSION_SECRET);
  const expectedSignature = decodeBase64Url(expectedToken.slice(expectedToken.lastIndexOf(".") + 1));
  if (suppliedSignature.length !== expectedSignature.length) {
    throw new ApiError(401, "Sesi pengunjung tidak valid.");
  }
  let difference = 0;
  for (let index = 0; index < suppliedSignature.length; index += 1) {
    difference |= suppliedSignature[index] ^ expectedSignature[index];
  }
  if (difference !== 0) throw new ApiError(401, "Sesi pengunjung tidak valid.");
  return visitorId;
}

function publicProfile(row, apiOrigin) {
  return {
    user_id: row.id,
    display_name: row.display_name,
    class_name: row.class_name,
    description: row.description,
    avatar_url: row.avatar_key ? `${apiOrigin}/api/avatar/${encodeURIComponent(row.id)}?v=${row.updated_at}` : null
  };
}

async function getVisitor(env, visitorId) {
  const result = await env.DB.prepare(
    "SELECT id, display_name, class_name, description, avatar_key, total_correct, exams_completed, activities_completed, updated_at FROM visitors WHERE id = ?"
  ).bind(visitorId).first();
  if (!result) throw new ApiError(404, "Sesi pengunjung tidak ditemukan.");
  return result;
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "Isi permintaan JSON tidak valid.");
  }
}

function requiredText(value, label, maxLength) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new ApiError(400, `${label} wajib diisi dan maksimal ${maxLength} karakter.`);
  }
  return value.trim();
}

function boundedInteger(value, label) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 1_000_000) {
    throw new ApiError(400, `${label} tidak valid.`);
  }
  return value;
}

async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const apiOrigin = url.origin;

  if (path === "/api/session" && request.method === "POST") {
    let visitorId;
    try {
      visitorId = await visitorIdFromRequest(request, env);
      await getVisitor(env, visitorId);
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401 && error.status !== 404) throw error;
      if (request.headers.has("Authorization")) throw error;
      visitorId = null;
    }

    if (!visitorId) {
      visitorId = crypto.randomUUID();
      const now = Math.floor(Date.now() / 1000);
      const displayName = `Guest-${visitorId.replaceAll("-", "").slice(0, 6)}`;
      await env.DB.batch([
        env.DB.prepare(
          "INSERT INTO visitors (id, display_name, created_at, updated_at) VALUES (?, ?, ?, ?)"
        ).bind(visitorId, displayName, now, now),
        env.DB.prepare(
          "INSERT INTO visitor_presence (visitor_id, last_seen) VALUES (?, ?)"
        ).bind(visitorId, now)
      ]);
    } else {
      await env.DB.prepare(
        "INSERT INTO visitor_presence (visitor_id, last_seen) VALUES (?, ?) ON CONFLICT(visitor_id) DO UPDATE SET last_seen = excluded.last_seen"
      ).bind(visitorId, Math.floor(Date.now() / 1000)).run();
    }

    const visitor = await getVisitor(env, visitorId);
    return jsonResponse({
      access_token: await signVisitorId(visitorId, env.SESSION_SECRET),
      user: { id: visitorId, profile: publicProfile(visitor, apiOrigin) }
    });
  }

  if (path === "/api/avatar" && request.method === "GET") {
    const visitorId = url.searchParams.get("visitor");
    if (!visitorId) throw new ApiError(400, "ID foto wajib diisi.");
    return serveAvatar(env, visitorId);
  }

  if (path.startsWith("/api/avatar/") && request.method === "GET") {
    return serveAvatar(env, decodeURIComponent(path.slice("/api/avatar/".length)));
  }

  const visitorId = await visitorIdFromRequest(request, env);
  const now = Math.floor(Date.now() / 1000);

  if (path === "/api/heartbeat" && request.method === "POST") {
    const body = await readJson(request);
    const totalCorrect = boundedInteger(body.total_correct, "Jumlah poin");
    const examsCompleted = boundedInteger(body.exams_completed, "Jumlah exam");
    const activitiesCompleted = boundedInteger(body.activities_completed, "Jumlah unit");
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE visitors SET total_correct = ?, exams_completed = ?, activities_completed = ?, updated_at = ? WHERE id = ?"
      ).bind(totalCorrect, examsCompleted, activitiesCompleted, now, visitorId),
      env.DB.prepare(
        "INSERT INTO visitor_presence (visitor_id, last_seen) VALUES (?, ?) ON CONFLICT(visitor_id) DO UPDATE SET last_seen = excluded.last_seen"
      ).bind(visitorId, now)
    ]);
    return jsonResponse({ ok: true, last_seen: now });
  }

  if (path === "/api/leaderboard" && request.method === "GET") {
    const result = await env.DB.prepare(
      `SELECT
        ROW_NUMBER() OVER (ORDER BY v.total_correct DESC, v.exams_completed DESC, v.display_name COLLATE NOCASE, v.id) AS rank_position,
        v.display_name, v.class_name, v.description, v.total_correct,
        v.exams_completed, v.activities_completed, v.id = ? AS is_current_user,
        v.id AS visitor_id, v.avatar_key, v.updated_at
      FROM visitors v
      JOIN visitor_presence p ON p.visitor_id = v.id
      WHERE p.last_seen >= ?
      ORDER BY v.total_correct DESC, v.exams_completed DESC, v.display_name COLLATE NOCASE, v.id
      LIMIT 100`
    ).bind(visitorId, now - ONLINE_WINDOW_SECONDS).all();
    return jsonResponse({
      data: (result.results || []).map(row => ({
        rank_position: row.rank_position,
        display_name: row.display_name,
        provider: "guest",
        avatar_url: row.avatar_key ? `${apiOrigin}/api/avatar/${encodeURIComponent(row.visitor_id)}?v=${row.updated_at}` : null,
        class_name: row.class_name,
        level: `Level ${row.class_name.slice(0, 1)}`,
        description: row.description,
        total_correct: row.total_correct,
        exams_completed: row.exams_completed,
        activities_completed: row.activities_completed,
        is_current_user: Boolean(row.is_current_user),
        online: true
      }))
    });
  }

  if (path === "/api/profile" && request.method === "GET") {
    return jsonResponse({ profile: publicProfile(await getVisitor(env, visitorId), apiOrigin) });
  }

  if (path === "/api/profile" && request.method === "PATCH") {
    const body = await readJson(request);
    const displayName = requiredText(body.display_name, "Nama tampilan", 40);
    const className = requiredText(body.class_name, "Kelas", 2);
    if (!/^[789][A-K]$/.test(className)) throw new ApiError(400, "Pilih kelas 7A–9K yang valid.");
    if (typeof body.description !== "string" || body.description.length > 5000) {
      throw new ApiError(400, "Deskripsi maksimal 5000 karakter.");
    }
    await env.DB.prepare(
      "UPDATE visitors SET display_name = ?, class_name = ?, description = ?, updated_at = ? WHERE id = ?"
    ).bind(displayName, className, body.description, now, visitorId).run();
    return jsonResponse({ profile: publicProfile(await getVisitor(env, visitorId), apiOrigin) });
  }

  if (path === "/api/avatar" && request.method === "PUT") {
    const contentType = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
    if (!ALLOWED_AVATAR_TYPES.has(contentType)) {
      throw new ApiError(400, "Gunakan gambar PNG, JPG, atau WebP.");
    }
    const declaredLength = Number(request.headers.get("Content-Length") || 0);
    if (declaredLength > MAX_AVATAR_BYTES) throw new ApiError(413, "Ukuran foto maksimal 2 MB.");
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_AVATAR_BYTES) {
      throw new ApiError(413, "Ukuran foto harus lebih dari 0 dan maksimal 2 MB.");
    }
    if (!env.AVATARS) throw new ApiError(503, "Bucket R2 AVATARS belum dikonfigurasi.");
    await env.AVATARS.put(visitorId, bytes, { httpMetadata: { contentType } });
    await env.DB.prepare(
      "UPDATE visitors SET avatar_key = ?, updated_at = ? WHERE id = ?"
    ).bind(visitorId, now, visitorId).run();
    return jsonResponse({ avatar_url: `${apiOrigin}/api/avatar/${encodeURIComponent(visitorId)}?v=${now}` });
  }

  if (path === "/api/avatar" && request.method === "DELETE") {
    if (!env.AVATARS) throw new ApiError(503, "Bucket R2 AVATARS belum dikonfigurasi.");
    await env.AVATARS.delete(visitorId);
    await env.DB.prepare(
      "UPDATE visitors SET avatar_key = NULL, updated_at = ? WHERE id = ?"
    ).bind(now, visitorId).run();
    return jsonResponse({ ok: true });
  }

  if (path === "/api/account" && request.method === "DELETE") {
    if (env.AVATARS) await env.AVATARS.delete(visitorId);
    await env.DB.batch([
      env.DB.prepare("DELETE FROM visitor_presence WHERE visitor_id = ?").bind(visitorId),
      env.DB.prepare("DELETE FROM visitors WHERE id = ?").bind(visitorId)
    ]);
    return jsonResponse({ ok: true });
  }

  throw new ApiError(404, "Endpoint tidak ditemukan.");
}

async function serveAvatar(env, visitorId) {
  if (!env.AVATARS) throw new ApiError(503, "Bucket R2 AVATARS belum dikonfigurasi.");
  const object = await env.AVATARS.get(visitorId);
  if (!object) throw new ApiError(404, "Foto tidak ditemukan.");
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("Cache-Control", "public, max-age=3600");
  headers.set("ETag", object.httpEtag);
  return new Response(object.body, { headers });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const allowedOrigins = (env.ALLOWED_ORIGINS || "")
      .split(",")
      .map(value => value.trim())
      .filter(Boolean);
    if (origin && !allowedOrigins.includes(origin)) {
      return jsonResponse({ error: "Origin tidak diizinkan." }, 403);
    }

    const corsHeaders = new Headers({
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin"
    });
    if (origin) corsHeaders.set("Access-Control-Allow-Origin", origin);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });

    try {
      const response = await handleApi(request, env);
      const headers = new Headers(response.headers);
      corsHeaders.forEach((value, key) => headers.set(key, value));
      return new Response(response.body, { status: response.status, headers });
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 500;
      if (status === 500) console.error("Cloudflare API request failed.", error);
      const message = error instanceof ApiError ? error.message : "Terjadi kesalahan server.";
      return jsonResponse({ error: message }, status, Object.fromEntries(corsHeaders));
    }
  }
};
