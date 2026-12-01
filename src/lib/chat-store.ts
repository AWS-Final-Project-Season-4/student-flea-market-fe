///////////////////////////////////////////////////////////
//                                                       //
//                  CHAT STORE (ZUSTAND)                 //
//                                                       //
///////////////////////////////////////////////////////////

import { create } from 'zustand';
import { chatApi } from './chat-api';

export type HubConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';
export type MiniChatTab = 'messages' | 'support';

interface ChatState {
  totalUnread: number;
  hubStatus: HubConnectionStatus;
  isMiniChatOpen: boolean;
  miniChatConvId: string | null;
  miniChatTab: MiniChatTab;
  setTotalUnread: (count: number) => void;
  setHubStatus: (status: HubConnectionStatus) => void;
  setMiniChatTab: (tab: MiniChatTab) => void;
  openMiniChat: (convId?: string | null, tab?: MiniChatTab) => void;
  closeMiniChat: () => void;
  toggleMiniChat: () => void;
  refreshUnreadCount: () => Promise<void>;
  resetChatState: () => void;
}

export const useChatStore = create<ChatState>((set) => ({
  totalUnread: 0,
  hubStatus: 'disconnected',
  isMiniChatOpen: false,
  miniChatConvId: null,
  miniChatTab: 'messages',

  setTotalUnread: (count: number) => set({ totalUnread: Math.max(0, count) }),

  setHubStatus: (status: HubConnectionStatus) => set({ hubStatus: status }),

  setMiniChatTab: (tab: MiniChatTab) => set({ miniChatTab: tab }),

  openMiniChat: (convId?: string | null, tab?: MiniChatTab) =>
    set((state) => ({
      isMiniChatOpen: true,
      miniChatConvId: convId !== undefined ? convId : state.miniChatConvId,
      miniChatTab: tab ?? state.miniChatTab,
    })),

  closeMiniChat: () => set({ isMiniChatOpen: false }),

  toggleMiniChat: () => set((state) => ({ isMiniChatOpen: !state.isMiniChatOpen })),

  refreshUnreadCount: async () => {
    const count = await chatApi.getUnreadCount();
    set({ totalUnread: Math.max(0, count) });
  },

  resetChatState: () =>
    set({
      totalUnread: 0,
      hubStatus: 'disconnected',
      isMiniChatOpen: false,
      miniChatConvId: null,
      miniChatTab: 'messages',
    }),
}));
