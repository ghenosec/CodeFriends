import { FriendRequestsResponse, FriendSummary, PublicUser } from '@codefriends/shared';
import { AuthService } from './authService';
import { getApiUrl } from './config';

type RequestOptions = RequestInit & {
  authenticated?: boolean;
};

export class ApiClient {
  constructor(private readonly auth: AuthService) {}

  async me(): Promise<PublicUser> {
    return this.request<PublicUser>('/auth/me');
  }

  async updateMe(input: Partial<Pick<PublicUser, 'name' | 'username' | 'status'>>): Promise<PublicUser> {
    return this.request<PublicUser>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(input)
    });
  }

  async searchUsers(username: string): Promise<PublicUser[]> {
    return this.request<PublicUser[]>(`/users/search?username=${encodeURIComponent(username)}`);
  }

  async sendFriendRequest(username: string) {
    return this.request('/friends/request', {
      method: 'POST',
      body: JSON.stringify({ username })
    });
  }

  async listFriendRequests(): Promise<FriendRequestsResponse> {
    return this.request<FriendRequestsResponse>('/friends/requests');
  }

  async acceptFriendRequest(id: string) {
    return this.request(`/friends/requests/${encodeURIComponent(id)}/accept`, {
      method: 'POST'
    });
  }

  async rejectFriendRequest(id: string) {
    return this.request(`/friends/requests/${encodeURIComponent(id)}/reject`, {
      method: 'POST'
    });
  }

  async listFriends(): Promise<FriendSummary[]> {
    return this.request<FriendSummary[]>('/friends');
  }

  async listFriendsPresence(): Promise<FriendSummary[]> {
    return this.request<FriendSummary[]>('/presence/friends');
  }

  private async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const token = await this.auth.getToken();

    if (options.authenticated !== false && !token) {
      throw new Error('Voce precisa fazer login no CodeFriends.');
    }

    const response = await fetch(`${getApiUrl()}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers ?? {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    });

    if (response.status === 401) {
      await this.auth.clearToken();
      throw new Error('Sua sessao expirou. Faca login novamente.');
    }

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Erro inesperado no CodeFriends.' }));
      throw new Error(Array.isArray(error.message) ? error.message.join(', ') : error.message);
    }

    return response.json() as Promise<T>;
  }
}
