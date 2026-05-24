import { formatOfflineDuration, FriendRequestSummary, FriendSummary, PresencePayload, PublicUser } from '@codefriends/shared';

type UserLike = {
  id: string;
  username: string;
  name: string | null;
  avatarUrl: string | null;
  status: string;
  lastSeenAt: Date | string | null;
};

type PresenceLike = {
  status: string;
  activityType: string;
  activityText: string | null;
  language: string | null;
  isDebugging: boolean;
  isIdle: boolean;
} | null;

export function toPublicUser(user: UserLike): PublicUser {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    avatarUrl: user.avatarUrl,
    status: user.status as PublicUser['status'],
    lastSeenAt: user.lastSeenAt ? new Date(user.lastSeenAt).toISOString() : null
  };
}

export function toPresencePayload(presence: PresenceLike): PresencePayload | null {
  if (!presence) {
    return null;
  }

  return {
    status: presence.status as PresencePayload['status'],
    activityType: presence.activityType as PresencePayload['activityType'],
    activityText: presence.activityText,
    language: presence.language,
    isDebugging: presence.isDebugging,
    isIdle: presence.isIdle
  };
}

export function toFriendSummary(user: UserLike, presence: PresenceLike): FriendSummary {
  const publicUser = toPublicUser(user);
  const mappedPresence = toPresencePayload(presence);

  return {
    ...publicUser,
    presence: mappedPresence,
    offlineText: publicUser.status === 'offline' ? formatOfflineDuration(publicUser.lastSeenAt) : null
  };
}

export function toFriendRequestSummary(request: {
  id: string;
  status: string;
  createdAt: Date | string;
  sender: UserLike;
  receiver: UserLike;
}): FriendRequestSummary {
  return {
    id: request.id,
    status: request.status as FriendRequestSummary['status'],
    createdAt: new Date(request.createdAt).toISOString(),
    sender: toPublicUser(request.sender),
    receiver: toPublicUser(request.receiver)
  };
}
