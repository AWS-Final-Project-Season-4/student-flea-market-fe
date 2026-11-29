'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Headphones,
  Loader2,
  MessageSquarePlus,
  Send,
} from 'lucide-react';
import { Navbar } from '@/components/ui/layout/Navbar';
import { supportApi } from '@/lib/support-api';
import {
  joinSupportThreadHub,
  leaveSupportThreadHub,
  startChatHub,
  subscribeChatHub,
} from '@/lib/chat-hub';
import { useAuthStore } from '@/lib/auth-store';
import { useLanguageStore } from '@/lib/language-store';
import type { SupportMessageDto, SupportThreadDto } from '@/types/support';

function SupportContent() {
  const router = useRouter();
  const { user, isAuthenticated, isInitialized, initAuth } = useAuthStore();
  const { language } = useLanguageStore();
  const isVi = language === 'vi';

  const [threads, setThreads] = useState<SupportThreadDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessageDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMsgs, setIsLoadingMsgs] = useState(false);

  const [showNewForm, setShowNewForm] = useState(false);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('general');
  const [initialMessage, setInitialMessage] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const [replyDraft, setReplyDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedIdRef = useRef<string | null>(selectedId);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace('/login?redirect=/support');
    }
  }, [isInitialized, isAuthenticated, router]);

  useEffect(() => {
    if (!isInitialized || !isAuthenticated) return;
    let active = true;
    supportApi
      .listMyThreads(1, 30)
      .then((res) => {
        if (!active) return;
        const list = res.items || [];
        setThreads(list);
        if (list.length > 0 && !selectedIdRef.current) {
          setSelectedId(list[0].id);
          setIsLoadingMsgs(true);
        }
        setErrorMsg(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load support threads.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isInitialized, isAuthenticated]);

  useEffect(() => {
    if (!isInitialized || !isAuthenticated) return;
    void startChatHub();
    const unsub = subscribeChatHub({
      onReceiveSupportMessage: (msg) => {
        if (msg.supportThreadId === selectedIdRef.current) {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          void supportApi.markRead(msg.supportThreadId).catch(() => {});
        }
      },
      onSupportThreadUpdated: (updated) => {
        setThreads((prev) => {
          const exists = prev.some((t) => t.id === updated.id);
          return exists ? prev.map((t) => (t.id === updated.id ? updated : t)) : [updated, ...prev];
        });
      },
    });
    return () => unsub();
  }, [isInitialized, isAuthenticated]);

  useEffect(() => {
    if (!selectedId) return;

    let cancelled = false;
    void joinSupportThreadHub(selectedId);

    supportApi
      .listMessages(selectedId)
      .then((msgs) => {
        if (cancelled) return;
        setMessages(msgs);
        void supportApi.markRead(selectedId).catch(() => {});
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load messages.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingMsgs(false);
      });

    return () => {
      cancelled = true;
      void leaveSupportThreadHub(selectedId);
    };
  }, [selectedId]);

  const visibleMessages = selectedId ? messages : [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const selectedThread = threads.find((t) => t.id === selectedId) ?? null;

  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !initialMessage.trim() || isCreating) return;
    setIsCreating(true);
    setErrorMsg(null);
    try {
      const created = await supportApi.createThread({
        subject: subject.trim(),
        category,
        initialMessage: initialMessage.trim(),
      });
      setThreads((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setShowNewForm(false);
      setSubject('');
      setInitialMessage('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit support request.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThread || !replyDraft.trim() || isSending) return;
    setIsSending(true);
    try {
      const msg = await supportApi.sendMessage(selectedThread.id, replyDraft.trim());
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      setReplyDraft('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setIsSending(false);
    }
  };

  if (!isInitialized || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] dark:bg-stone-950 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#C46A28]" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] dark:bg-stone-950 text-[#2A211B] dark:text-stone-100 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A6D63] dark:text-stone-400 hover:text-[#2A211B] mb-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {isVi ? 'Quay lại trang chủ' : 'Back to marketplace'}
            </Link>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold flex items-center gap-2.5">
              <Headphones className="w-7 h-7 text-[#C46A28] dark:text-[#F5A764]" />
              <span>{isVi ? 'Tư vấn & Hỗ trợ từ Moderator' : 'Moderator Support Desk'}</span>
            </h1>
            <p className="text-xs sm:text-sm text-[#6D5D52] dark:text-stone-400 mt-1">
              {isVi
                ? 'Nhắn tin trực tiếp với đội ngũ kiểm duyệt để được giải đáp quy định đăng bán, duyệt Seller hoặc hỗ trợ giao dịch.'
                : 'Message our Moderator team directly for listing policy help, seller verification, or order questions.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowNewForm(true)}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#C46A28] hover:bg-[#A65A24] dark:bg-[#F5A764] dark:hover:bg-[#E89650] text-white dark:text-stone-950 text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>{isVi ? 'Gửi yêu cầu tư vấn mới' : 'New Support Request'}</span>
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300"
          >
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[560px]">
          <div className="lg:col-span-4 bg-white dark:bg-stone-900 rounded-2xl border border-[#EADBCE] dark:border-stone-800 overflow-y-auto divide-y divide-[#F0E4D7] dark:divide-stone-800">
            {isLoading ? (
              <div className="p-8 text-center text-xs text-[#6D5D52]">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                {isVi ? 'Đang tải...' : 'Loading...'}
              </div>
            ) : threads.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <p className="text-xs font-semibold text-[#6D5D52] dark:text-stone-400">
                  {isVi ? 'Bạn chưa có phiên tư vấn nào.' : 'You have no support threads yet.'}
                </p>
                <button
                  type="button"
                  onClick={() => setShowNewForm(true)}
                  className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 text-xs font-bold text-[#C46A28] dark:text-[#F5A764] cursor-pointer"
                >
                  {isVi ? 'Tạo yêu cầu ngay' : 'Start a conversation'}
                </button>
              </div>
            ) : (
              threads.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    if (t.id !== selectedId) setIsLoadingMsgs(true);
                    setSelectedId(t.id);
                  }}
                  className={`w-full text-left p-4 transition cursor-pointer ${
                    t.id === selectedId
                      ? 'bg-[#FAF3E8] dark:bg-stone-800'
                      : 'hover:bg-[#FAF7F2] dark:hover:bg-stone-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FAF7F2] dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-700">
                      {t.status === 1
                        ? isVi
                          ? 'Chờ Moderator'
                          : 'Waiting'
                        : t.status === 2
                          ? isVi
                            ? 'Đang tư vấn'
                            : 'In Progress'
                          : isVi
                            ? 'Đã xong'
                            : 'Resolved'}
                    </span>
                    {t.customerUnreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                        {t.customerUnreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold line-clamp-1">{t.subject}</p>
                  {t.lastMessage && (
                    <p className="text-[11px] text-[#7A6D63] dark:text-stone-400 line-clamp-1 mt-1">
                      {t.lastMessage}
                    </p>
                  )}
                </button>
              ))
            )}
          </div>

          <div className="lg:col-span-8 bg-white dark:bg-stone-900 rounded-2xl border border-[#EADBCE] dark:border-stone-800 flex flex-col overflow-hidden">
            {!selectedThread ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                <Headphones className="w-10 h-10 text-[#C46A28] dark:text-[#F5A764] mb-3 opacity-80" />
                <p className="text-sm font-bold">
                  {isVi ? 'Chọn hoặc tạo yêu cầu tư vấn' : 'Select or start a support request'}
                </p>
              </div>
            ) : (
              <>
                <div className="p-4 border-b border-[#EFE8DD] dark:border-stone-800 flex items-center justify-between bg-[#FAF7F2] dark:bg-stone-800/60">
                  <div>
                    <p className="text-sm font-bold">{selectedThread.subject}</p>
                    <p className="text-[11px] text-[#6D5D52] dark:text-stone-400">
                      {selectedThread.assignedStaff
                        ? `${isVi ? 'Người hỗ trợ:' : 'Moderator:'} ${selectedThread.assignedStaff.fullName}`
                        : isVi
                          ? 'Đang chờ Moderator tiếp nhận...'
                          : 'Waiting for Moderator assignment...'}
                    </p>
                  </div>
                  {selectedThread.status === 3 && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      {isVi ? 'Đã giải quyết' : 'Resolved'}
                    </span>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FCF9F4] dark:bg-stone-950/60">
                  {isLoadingMsgs ? (
                    <div className="py-10 text-center">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto text-[#C46A28]" />
                    </div>
                  ) : (
                    visibleMessages.map((m) => {
                      const isMe = m.senderId === user?.id;
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                        >
                          <span className="text-[10px] text-[#7A6D63] dark:text-stone-400 mb-0.5 px-1">
                            {m.senderName} {m.isFromStaff ? `(${isVi ? 'Moderator' : 'Staff'})` : ''}
                          </span>
                          <div
                            className={`max-w-[80%] px-3.5 py-2.5 rounded-2xl text-xs whitespace-pre-wrap leading-relaxed ${
                              isMe
                                ? 'bg-[#C46A28] dark:bg-[#F5A764] text-white dark:text-stone-950 rounded-br-sm'
                                : 'bg-white dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 rounded-bl-sm'
                            }`}
                          >
                            {m.content}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={bottomRef} />
                </div>

                <form
                  onSubmit={handleSendReply}
                  className="p-3 border-t border-[#EFE8DD] dark:border-stone-800 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={replyDraft}
                    onChange={(e) => setReplyDraft(e.target.value)}
                    placeholder={
                      isVi ? 'Nhập câu hỏi hoặc phản hồi thêm...' : 'Type your message...'
                    }
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800 text-xs focus:outline-none focus:ring-2 focus:ring-[#C46A28]"
                  />
                  <button
                    type="submit"
                    disabled={isSending || !replyDraft.trim()}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#C46A28] hover:bg-[#A65A24] dark:bg-[#F5A764] text-white dark:text-stone-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isSending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>{isVi ? 'Gửi' : 'Send'}</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </main>

      {showNewForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs">
          <form
            onSubmit={handleCreateThread}
            className="w-full max-w-lg bg-white dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-800 rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <h2 className="font-serif text-xl font-bold">
              {isVi ? 'Gửi yêu cầu tư vấn tới Moderator' : 'Start Support Consultation'}
            </h2>

            <div>
              <label className="block text-xs font-bold mb-1">
                {isVi ? 'Chủ đề cần hỗ trợ' : 'Topic'}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800 text-xs"
              >
                <option value="listing_policy">
                  {isVi ? 'Quy định duyệt sản phẩm / Tin bị từ chối' : 'Listing Policy / Review'}
                </option>
                <option value="seller_kyc">
                  {isVi ? 'Đăng ký & Duyệt quyền Seller' : 'Seller Verification'}
                </option>
                <option value="order_help">
                  {isVi ? 'Tư vấn giao dịch / Đổi đồ / Thanh toán' : 'Orders & Payments'}
                </option>
                <option value="general">{isVi ? 'Hỏi đáp chung khác' : 'General Question'}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">
                {isVi ? 'Tiêu đề ngắn gọn *' : 'Subject *'}
              </label>
              <input
                type="text"
                required
                minLength={4}
                maxLength={200}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={
                  isVi
                    ? 'Vd: Hỏi lý do tin bán tai nghe chưa được duyệt'
                    : 'E.g. Question about listing approval'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">
                {isVi ? 'Nội dung chi tiết *' : 'Question details *'}
              </label>
              <textarea
                rows={4}
                required
                maxLength={1500}
                value={initialMessage}
                onChange={(e) => setInitialMessage(e.target.value)}
                placeholder={
                  isVi
                    ? 'Mô tả vấn đề bạn cần Moderator tư vấn...'
                    : 'Describe how we can help...'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="px-4 py-2 rounded-xl border border-[#EADBCE] dark:border-stone-700 text-xs font-semibold cursor-pointer"
              >
                {isVi ? 'Hủy' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={isCreating}
                className="px-5 py-2 rounded-xl bg-[#C46A28] dark:bg-[#F5A764] text-white dark:text-stone-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isCreating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isVi ? 'Gửi yêu cầu' : 'Submit'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function SupportPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF7F2] dark:bg-stone-950 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#C46A28]" />
        </div>
      }
    >
      <SupportContent />
    </Suspense>
  );
}
