'use client';

import React, { useEffect } from 'react';
import { Headphones, MessageCircle } from 'lucide-react';
import { MiniChatWidget } from '@/components/ui/chat/MiniChatWidget';
import { useAuthStore } from '@/lib/auth-store';
import { useLanguageStore } from '@/lib/language-store';
import { useChatStore } from '@/lib/chat-store';

interface StaffChatWidgetProps {
  role: 'admin' | 'moderator';
  supportCount?: number;
}

export const StaffChatWidget: React.FC<StaffChatWidgetProps> = ({
  role,
  supportCount = 0,
}) => {
  const { isAuthenticated } = useAuthStore();
  const { language } = useLanguageStore();
  const { totalUnread, isMiniChatOpen, toggleMiniChat, refreshUnreadCount } = useChatStore();
  const isVi = language === 'vi';

  useEffect(() => {
    if (!isAuthenticated) return;
    void refreshUnreadCount().catch(() => {});
  }, [isAuthenticated, refreshUnreadCount]);

  if (!isAuthenticated) return null;

  const combinedCount = totalUnread + Math.max(0, supportCount);
  const supportHref = role === 'admin' ? '/admin/support' : '/moderator/support';

  return (
    <>
      {!isMiniChatOpen && (
        <div className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-40 group/chat flex items-center gap-2">
          <span
            aria-hidden="true"
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap bg-[#2A211B] dark:bg-stone-800 text-white dark:text-stone-100 border border-[#3B2E26] dark:border-stone-700 shadow-lg absolute right-full mr-3 top-1/2 -translate-y-1/2 opacity-0 translate-x-2 pointer-events-none group-hover/chat:opacity-100 group-hover/chat:translate-x-0 transition-all duration-200"
          >
            <Headphones className="w-3.5 h-3.5 text-[#F5A764]" />
            <span>
              {isVi ? 'Tin nhắn & Live Support' : 'Messages & Live Support'}
            </span>
          </span>

          <button
            type="button"
            onClick={toggleMiniChat}
            aria-label={
              combinedCount > 0
                ? `${isVi ? 'Tin nhắn & Live Support' : 'Messages & Live Support'} (${combinedCount})`
                : isVi
                  ? 'Tin nhắn & Live Support'
                  : 'Messages & Live Support'
            }
            title={isVi ? 'Tin nhắn & Live Support' : 'Messages & Live Support'}
            className="relative flex items-center justify-center w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-[#C46A28] hover:bg-[#B55E20] dark:bg-[#F5A764] dark:hover:bg-[#E89650] text-white dark:text-stone-950 ring-4 ring-[#FAF7F2]/85 dark:ring-stone-950/85 shadow-[0_12px_30px_rgba(196,106,40,0.34)] dark:shadow-[0_12px_30px_rgba(0,0,0,0.6)] active:scale-95 transition-all duration-200 cursor-pointer"
          >
            <MessageCircle
              aria-hidden="true"
              className="w-6 h-6 transition-transform duration-200 group-hover/chat:scale-110"
            />
            {combinedCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1.5 flex items-center justify-center text-[11px] font-bold tabular-nums text-white bg-rose-600 rounded-full border-2 border-[#FAF7F2] dark:border-stone-950 shadow-sm">
                {combinedCount > 99 ? '99+' : combinedCount}
              </span>
            )}
          </button>
        </div>
      )}

      <MiniChatWidget
        enableStaffSupport
        supportCount={supportCount}
        supportHref={supportHref}
      />
    </>
  );
};
