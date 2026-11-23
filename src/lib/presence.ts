/**
 * OTHERSPACE - In-memory presence + typing tracker
 * In production, replace with Redis pub/sub.
 */
type PresenceState = {
  userId: string
  nickname: string
  status: 'online' | 'away' | 'offline'
  lastSeenAt: number
  rooms: Set<string>
}

class PresenceStore {
  private users = new Map<string, PresenceState>()
  private roomUsers = new Map<string, Set<string>>()

  setOnline(userId: string, nickname: string) {
    const existing = this.users.get(userId)
    if (existing) {
      existing.status = 'online'
      existing.lastSeenAt = Date.now()
      existing.nickname = nickname
    } else {
      this.users.set(userId, {
        userId,
        nickname,
        status: 'online',
        lastSeenAt: Date.now(),
        rooms: new Set(),
      })
    }
  }

  setOffline(userId: string) {
    const u = this.users.get(userId)
    if (u) {
      u.status = 'offline'
      u.lastSeenAt = Date.now()
      // Remove from all rooms
      for (const roomId of u.rooms) {
        this.roomUsers.get(roomId)?.delete(userId)
      }
      u.rooms.clear()
    }
  }

  joinRoom(userId: string, roomId: string) {
    const u = this.users.get(userId)
    if (!u) return
    u.rooms.add(roomId)
    if (!this.roomUsers.has(roomId)) this.roomUsers.set(roomId, new Set())
    this.roomUsers.get(roomId)!.add(userId)
  }

  leaveRoom(userId: string, roomId: string) {
    const u = this.users.get(userId)
    if (!u) return
    u.rooms.delete(roomId)
    this.roomUsers.get(roomId)?.delete(userId)
  }

  getRoomOnlineUserIds(roomId: string): string[] {
    return Array.from(this.roomUsers.get(roomId) ?? [])
  }

  getRoomOnlineCount(roomId: string): number {
    return this.roomUsers.get(roomId)?.size ?? 0
  }

  isUserOnline(userId: string): boolean {
    const u = this.users.get(userId)
    return !!u && u.status === 'online'
  }

  getOnlineCount(): number {
    let n = 0
    for (const u of this.users.values()) if (u.status === 'online') n++
    return n
  }

  /** Periodic cleanup of stale sessions (called externally) */
  cleanupStale(maxAgeMs = 90_000) {
    const now = Date.now()
    for (const u of this.users.values()) {
      if (u.status === 'online' && now - u.lastSeenAt > maxAgeMs) {
        this.setOffline(u.userId)
      }
    }
  }
}

class TypingStore {
  // roomId -> userId -> expiresAt
  private roomTyping = new Map<string, Map<string, number>>()
  // conversationId -> userId -> expiresAt
  private convoTyping = new Map<string, Map<string, number>>()

  setRoom(roomId: string, userId: string, ttlMs = 4000) {
    if (!this.roomTyping.has(roomId)) this.roomTyping.set(roomId, new Map())
    this.roomTyping.get(roomId)!.set(userId, Date.now() + ttlMs)
  }

  clearRoom(roomId: string, userId: string) {
    this.roomTyping.get(roomId)?.delete(userId)
  }

  getRoomTypers(roomId: string): string[] {
    const now = Date.now()
    const map = this.roomTyping.get(roomId)
    if (!map) return []
    const out: string[] = []
    for (const [uid, exp] of map) {
      if (exp > now) out.push(uid)
      else map.delete(uid)
    }
    return out
  }

  setConversation(convoId: string, userId: string, ttlMs = 4000) {
    if (!this.convoTyping.has(convoId)) this.convoTyping.set(convoId, new Map())
    this.convoTyping.get(convoId)!.set(userId, Date.now() + ttlMs)
  }

  clearConversation(convoId: string, userId: string) {
    this.convoTyping.get(convoId)?.delete(userId)
  }

  getConversationTypers(convoId: string): string[] {
    const now = Date.now()
    const map = this.convoTyping.get(convoId)
    if (!map) return []
    const out: string[] = []
    for (const [uid, exp] of map) {
      if (exp > now) out.push(uid)
      else map.delete(uid)
    }
    return out
  }
}

export const presence = new PresenceStore()
export const typing = new TypingStore()
