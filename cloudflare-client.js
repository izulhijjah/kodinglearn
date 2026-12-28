(function () {
  const sessionKey = "kodinglearn.cloudflare.visitor.v1";
  const localVisitorKey = "kodinglearn.local.visitor.v1";
  const localAvatarDatabase = "kodinglearn-local";
  const localAvatarStore = "avatars";
  const apiBaseUrl = String(window.CODINGLEARN_CONFIG?.apiBaseUrl || "").replace(/\/+$/, "");
  let accessToken = localStorage.getItem(sessionKey);
  const localAvatarUrls = new Map();

  function openLocalAvatarDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(localAvatarDatabase, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(localAvatarStore);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Database foto lokal tidak dapat dibuka."));
    });
  }

  async function saveLocalAvatar(visitorId, file) {
    const database = await openLocalAvatarDatabase();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(localAvatarStore, "readwrite");
      transaction.objectStore(localAvatarStore).put(file, visitorId);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error("Foto tidak dapat disimpan di browser."));
      transaction.onabort = () => reject(transaction.error || new Error("Penyimpanan foto dibatalkan."));
    }).finally(() => database.close());
    const previousUrl = localAvatarUrls.get(visitorId);
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    const avatarUrl = URL.createObjectURL(file);
    localAvatarUrls.set(visitorId, avatarUrl);
    const profile = { ...readLocalProfile(visitorId), avatar_url: "local-avatar" };
    localStorage.setItem(localProfileKey(visitorId), JSON.stringify(profile));
    return avatarUrl;
  }

  async function readLocalAvatar(visitorId) {
    const database = await openLocalAvatarDatabase();
    const file = await new Promise((resolve, reject) => {
      const transaction = database.transaction(localAvatarStore, "readonly");
      const request = transaction.objectStore(localAvatarStore).get(visitorId);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error("Foto lokal tidak dapat dibaca."));
    }).finally(() => database.close());
    if (!file) return null;
    const previousUrl = localAvatarUrls.get(visitorId);
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    const avatarUrl = URL.createObjectURL(file);
    localAvatarUrls.set(visitorId, avatarUrl);
    return avatarUrl;
  }

  async function removeLocalAvatar(visitorId) {
    const database = await openLocalAvatarDatabase();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(localAvatarStore, "readwrite");
      transaction.objectStore(localAvatarStore).delete(visitorId);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error("Foto lokal tidak dapat dihapus."));
      transaction.onabort = () => reject(transaction.error || new Error("Penghapusan foto dibatalkan."));
    }).finally(() => database.close());
    const previousUrl = localAvatarUrls.get(visitorId);
    if (previousUrl) URL.revokeObjectURL(previousUrl);
    localAvatarUrls.delete(visitorId);
  }

  function localVisitorId() {
    let visitorId = localStorage.getItem(localVisitorKey);
    if (!visitorId) {
      visitorId = crypto.randomUUID();
      localStorage.setItem(localVisitorKey, visitorId);
    }
    return visitorId;
  }

  function localProfileKey(visitorId) {
    return `kodinglearn.profile.${visitorId}`;
  }

  function readLocalProfile(visitorId) {
    const stored = localStorage.getItem(localProfileKey(visitorId));
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {
        throw new Error("Data profil lokal rusak. Hapus data situs ini atau mulai sesi pengunjung baru.");
      }
    }
    return {
      user_id: visitorId,
      display_name: `Guest-${visitorId.replaceAll("-", "").slice(0, 6)}`,
      class_name: "7A",
      description: "",
      avatar_url: null
    };
  }

  async function request(path, { method = "GET", body, rawBody, contentType, authenticated = true } = {}) {
    if (!apiBaseUrl) throw new Error("URL Cloudflare Worker belum dikonfigurasi.");
    const headers = new Headers();
    if (authenticated && accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
    if (contentType) headers.set("Content-Type", contentType);
    else if (body !== undefined) headers.set("Content-Type", "application/json");

    const response = await fetch(`${apiBaseUrl}${path}`, {
      method,
      headers,
      body: rawBody !== undefined ? rawBody : body === undefined ? undefined : JSON.stringify(body)
    });
    const responseText = await response.text();
    let result = null;
    if (responseText) {
      try {
        result = JSON.parse(responseText);
      } catch {
        throw new Error(`Cloudflare API mengirim respons yang tidak valid (HTTP ${response.status}).`);
      }
    }
    if (!response.ok) {
      const error = new Error(result?.error || `Cloudflare API gagal (HTTP ${response.status}).`);
      error.status = response.status;
      throw error;
    }
    return result;
  }

  async function createSession() {
    if (!apiBaseUrl) {
      const id = localVisitorId();
      return { id, profile: readLocalProfile(id), localOnly: true };
    }
    try {
      const result = await request("/api/session", { method: "POST" });
      if (!result?.access_token || !result.user?.id) {
        throw new Error("Respons sesi pengunjung tidak lengkap.");
      }
      accessToken = result.access_token;
      localStorage.setItem(sessionKey, accessToken);
      return result.user;
    } catch (error) {
      if (![401, 404].includes(error.status) || !accessToken) throw error;
      accessToken = null;
      localStorage.removeItem(sessionKey);
      return createSession();
    }
  }

  function clearSession() {
    accessToken = null;
    localStorage.removeItem(sessionKey);
    if (!apiBaseUrl) localStorage.removeItem(localVisitorKey);
  }

  window.KodinglearnAPI = {
    hasConfig: Boolean(apiBaseUrl),
    createSession,
    clearSession,
    heartbeat: summary => apiBaseUrl
      ? request("/api/heartbeat", { method: "POST", body: summary })
      : Promise.resolve({ ok: true, local: true }),
    getLeaderboard: () => apiBaseUrl ? request("/api/leaderboard") : Promise.resolve({ data: [] }),
    getProfile: async () => {
      if (apiBaseUrl) return request("/api/profile");
      const visitorId = localVisitorId();
      const profile = readLocalProfile(visitorId);
      if (profile.avatar_url === "local-avatar") profile.avatar_url = await readLocalAvatar(visitorId);
      return { profile };
    },
    saveProfile: async profile => {
      if (apiBaseUrl) return request("/api/profile", { method: "PATCH", body: profile });
      const visitorId = localVisitorId();
      const savedProfile = {
        ...readLocalProfile(visitorId),
        display_name: profile.display_name,
        class_name: profile.class_name,
        description: profile.description
      };
      if (!profile.avatar_url) {
        if (savedProfile.avatar_url === "local-avatar" || localAvatarUrls.has(visitorId)) {
          await removeLocalAvatar(visitorId);
        }
        savedProfile.avatar_url = null;
      }
      localStorage.setItem(localProfileKey(visitorId), JSON.stringify(savedProfile));
      if (savedProfile.avatar_url === "local-avatar") savedProfile.avatar_url = await readLocalAvatar(visitorId);
      return { profile: savedProfile };
    },
    uploadAvatar: async file => {
      if (apiBaseUrl) return request("/api/avatar", { method: "PUT", rawBody: file, contentType: file.type });
      return { avatar_url: await saveLocalAvatar(localVisitorId(), file) };
    },
    deleteAvatar: async () => {
      if (apiBaseUrl) return request("/api/avatar", { method: "DELETE" });
      const visitorId = localVisitorId();
      await removeLocalAvatar(visitorId);
      const profile = { ...readLocalProfile(visitorId), avatar_url: null };
      localStorage.setItem(localProfileKey(visitorId), JSON.stringify(profile));
      return { ok: true };
    },
    deleteAccount: async () => {
      if (apiBaseUrl) return request("/api/account", { method: "DELETE" });
      const visitorId = localVisitorId();
      if (readLocalProfile(visitorId).avatar_url === "local-avatar" || localAvatarUrls.has(visitorId)) {
        await removeLocalAvatar(visitorId);
      }
      localStorage.removeItem(localProfileKey(visitorId));
      return { ok: true };
    }
  };
})();
