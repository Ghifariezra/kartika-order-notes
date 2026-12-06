import { apiRequest, type QueryParams, withQuery } from './client'
import type { PaginatedResult } from './orders'

export interface UserRecord {
  id: string
  full_name: string
  email: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ListUsersQuery {
  q?: string
  is_active?: boolean
  page?: number
  limit?: number
}

export interface CreateUserInput {
  full_name: string
  email: string
  password: string
}

export interface UpdateUserInput {
  full_name?: string
  email?: string
  password?: string
  is_active?: boolean
}

export function listUsers(query: ListUsersQuery = {}): Promise<PaginatedResult<UserRecord>> {
  const params: QueryParams = {
    q: query.q,
    is_active: query.is_active,
    page: query.page,
    limit: query.limit,
  }
  return apiRequest<PaginatedResult<UserRecord>>(withQuery('/users', params), {
    requiresAuth: true,
  })
}

export function getUser(userId: string): Promise<UserRecord> {
  return apiRequest<UserRecord>(`/users/${encodeURIComponent(userId)}`, { requiresAuth: true })
}

export function createUser(input: CreateUserInput): Promise<UserRecord> {
  return apiRequest<UserRecord>('/users', {
    method: 'POST',
    body: JSON.stringify(input),
    requiresAuth: true,
  })
}

export function updateUser(userId: string, input: UpdateUserInput): Promise<UserRecord> {
  return apiRequest<UserRecord>(`/users/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
    requiresAuth: true,
  })
}

export function deactivateUser(
  userId: string,
): Promise<{ id: string; is_active: boolean; deactivated: true }> {
  return apiRequest<{ id: string; is_active: boolean; deactivated: true }>(
    `/users/${encodeURIComponent(userId)}`,
    { method: 'DELETE', requiresAuth: true },
  )
}
