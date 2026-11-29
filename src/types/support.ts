export interface SupportPartyDto {
  id: string;
  fullName: string;
  email?: string | null;
  avatarUrl?: string | null;
  roleName?: string | null;
}

export interface SupportThreadDto {
  id: string;
  subject: string;
  category: string;
  status: number; // 1: Open, 2: InProgress, 3: Resolved
  statusName: string;
  customer: SupportPartyDto;
  assignedStaff?: SupportPartyDto | null;
  lastMessage?: string | null;
  lastMessageAt?: string | null;
  customerUnreadCount: number;
  staffUnreadCount: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string | null;
}

export interface SupportMessageDto {
  id: string;
  supportThreadId: string;
  senderId: string;
  senderName: string;
  senderAvatarUrl?: string | null;
  content: string;
  isFromStaff: boolean;
  isRead: boolean;
  sentAt: string;
}

export interface CreateSupportThreadRequestDto {
  subject: string;
  category: string;
  initialMessage: string;
}
