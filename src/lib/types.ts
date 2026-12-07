export type PublicStats = {
  total: number
  revealed: number
  remaining: number
  assigned: boolean
}

export type VerifyResult = {
  name: string
  label: string | null
  revealed: boolean
  assigned: boolean
}

export type RevealResult = {
  giverName: string
  receiverName: string
  receiverLabel: string | null
  revealedAt: string
  alreadyRevealed: boolean
}

export type AdminParticipant = {
  id: string
  no: number
  name: string
  label: string | null
  code: string
  revealed: boolean
  revealedAt: string | null
  createdAt: string
}

export type AdminAssignment = {
  giverId: string
  giverName: string
  giverLabel: string | null
  receiverId: string
  receiverName: string
  receiverLabel: string | null
  revealed: boolean
  revealedAt: string | null
}

export type AdminOverview = {
  participants: AdminParticipant[]
  assignments: AdminAssignment[]
  assignmentLocked: boolean
  eventStatus: 'setup' | 'assigned'
  stats: {
    total: number
    assigned: number
    revealed: number
    remaining: number
  }
}

export type NewParticipant = { name: string; label?: string | null }

export type ResetScope = 'assignments' | 'draws' | 'participants'

export type SavedRoster = { id: string; name: string; count: number; preview: string[]; createdAt: string }
export type RosterLoadMode = 'append' | 'replace'

export interface Backend {
  mode: 'live' | 'demo'
  publicStats(): Promise<PublicStats>
  verify(name: string, code: string): Promise<VerifyResult>
  reveal(name: string, code: string): Promise<RevealResult>
  adminLogin(username: string, password: string): Promise<string>
  adminLogout(token: string): Promise<void>
  adminOverview(token: string): Promise<AdminOverview>
  adminAddParticipants(token: string, list: NewParticipant[]): Promise<{ added: number; skipped: string[] }>
  adminUpdateParticipant(token: string, id: string, patch: { name: string; label: string | null }): Promise<void>
  adminDeleteParticipant(token: string, id: string): Promise<void>
  adminRegenerateCode(token: string, id: string): Promise<string>
  adminAssign(token: string): Promise<{ count: number }>
  adminReset(token: string, scope: ResetScope, confirmText: string): Promise<void>
  adminChangePassword(token: string, current: string, next: string): Promise<void>
  adminRostersList(token: string): Promise<SavedRoster[]>
  adminRosterSave(token: string, name: string): Promise<{ count: number }>
  adminRosterLoad(token: string, id: string, mode: RosterLoadMode, keepCodes: boolean): Promise<{ added: number; regenerated: number }>
  adminRosterDelete(token: string, id: string): Promise<void>
}

export class ApiError extends Error {
  code: string
  constructor(code: string, message: string) {
    super(message)
    this.code = code
  }
}
