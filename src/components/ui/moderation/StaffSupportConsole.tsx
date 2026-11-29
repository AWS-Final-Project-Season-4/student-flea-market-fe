'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Headphones,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  UserCheck,
} from 'lucide-react';
import { moderatorApi } from '@/lib/moderator-api';
import {
  joinSupportThreadHub,
  leaveSupportThreadHub,
  startChatHub,
  subscribeChatHub,
} from '@/lib/chat-hub';
import { useAuthStore } from '@/lib/auth-store';
import { useLanguageStore } from '@/lib/language-store';
import type { SupportMessageDto, SupportThreadDto } from '@/types/support';

type ThreadFilter = 'ALL' | 1 | 2 | 3;

export const StaffSupportConsole: React.FC = () => {
  const { user } = useAuthStore();
  const { language } = useLanguageStore();
  const isVi = language === 'vi';

  const [statusFilter, setStatusFilter] = useState<ThreadFilter>('ALL');
  const [onlyMine, setOnlyMine] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [threads, setThreads] = useState<SupportThreadDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessageDto[]>([]);
  const [draft, setDraft] = useState('');
  const [isLoadingThreads, setIsLoadingThreads] = useState(true);
  const [isLoadingMsgs, setIsLoadingMsgs] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const selectedIdRef = useRef<string | null>(selectedId);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const loadThreads = useCallback(async () => {
    setIsLoadingThreads(true);
    try {
      const res = await moderatorApi.listSupportThreads({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        onlyMine,
        keyword: keyword.trim() || undefined,
        page: 1,
        pageSize: 40,
      });
      setThreads(res.items || []);
      setErrorMsg(null);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load support queue.');
    } finally {
      setIsLoadingThreads(false);
    }
  }, [statusFilter, onlyMine, keyword]);

  useEffect(() => {
    let active = true;
    moderatorApi
      .listSupportThreads({
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        onlyMine,
        keyword: keyword.trim() || undefined,
        page: 1,
        pageSize: 40,
      })
      .then((res) => {
        if (!active) return;
        setThreads(res.items || []);
        setErrorMsg(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load support queue.');
      })
      .finally(() => {
        if (active) setIsLoadingThreads(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, onlyMine, keyword]);

  useEffect(() => {
    void startChatHub();
    const unsub = subscribeChatHub({
      onReceiveSupportMessage: (msg) => {
        if (msg.supportThreadId === selectedIdRef.current) {
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          void moderatorApi.markSupportRead(msg.supportThreadId).catch(() => {});
        }
      },
      onSupportThreadUpdated: (updated) => {
        setThreads((prev) => {
          const exists = prev.some((t) => t.id === updated.id);
          const next = exists
            ? prev.map((t) => (t.id === updated.id ? updated : t))
            : [updated, ...prev];
          return next;
        });
      },
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!selectedId) return;

    let cancelled = false;
    void joinSupportThreadHub(selectedId);

    moderatorApi
      .listSupportMessages(selectedId)
      .then((msgs) => {
        if (cancelled) return;
        setMessages(msgs);
        void moderatorApi.markSupportRead(selectedId).catch(() => {});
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

  const handleClaim = async (thread: SupportThreadDto) => {
    try {
      const updated = await moderatorApi.claimSupportThread(thread.id);
      setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setSelectedId(updated.id);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to claim thread.');
    }
  };

  const handleResolve = async (thread: SupportThreadDto) => {
    try {
      const updated = await moderatorApi.resolveSupportThread(thread.id);
      setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to resolve thread.');
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThread || !draft.trim() || isSending) return;
    setIsSending(true);
    try {
      const msg = await moderatorApi.sendSupportMessage(selectedThread.id, draft.trim());
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      setDraft('');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send reply.');
    } finally {
      setIsSending(false);
    }
  };

  const statusBadge = (status: number) => {
    if (status === 1) {
      return {
        label: isVi ? 'Đang chờ nhận' : 'Open',
        cls: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      };
    }
    if (status === 2) {
      return {
        label: isVi ? 'Đang tư vấn' : 'In Progress',
        cls: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
      };
    }
    return {
      label: isVi ? 'Đã xong' : 'Resolved',
      cls: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    };
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#2A211B] dark:text-stone-100 flex items-center gap-2">
            <Headphones className="w-6 h-6 text-[#C46A28] dark:text-[#F5A764]" />
            <span>{isVi ? 'Tư vấn & Hỗ trợ khách hàng' : 'Customer Support Consultation'}</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#6D5D52] dark:text-stone-400 mt-1">
            {isVi
              ? 'Nhận yêu cầu giải đáp chính sách, đăng bán hoặc sự cố đơn hàng từ sinh viên và phản hồi trực tiếp.'
              : 'Claim customer questions and chat live with students when consultation is needed.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadThreads()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DFCEBA] dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoadingThreads ? 'animate-spin' : ''}`} />
          <span>{isVi ? 'Làm mới' : 'Refresh'}</span>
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[620px]">
        {/* Left Queue */}
        <div className="lg:col-span-5 bg-white dark:bg-stone-900 rounded-2xl border border-[#E7DAC9] dark:border-stone-800 flex flex-col overflow-hidden">
          <div className="p-3 border-b border-[#EFE8DD] dark:border-stone-800 space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6D5D52] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder={isVi ? 'Tìm tiêu đề, tên khách...' : 'Search subject or user...'}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#DFCEBA] dark:border-stone-700 bg-[#FCF9F4] dark:bg-stone-800 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL' as ThreadFilter, label: isVi ? 'Tất cả' : 'All' },
                  { id: 1 as ThreadFilter, label: isVi ? 'Chờ nhận' : 'Open' },
                  { id: 2 as ThreadFilter, label: isVi ? 'Đang xử lý' : 'In Progress' },
                  { id: 3 as ThreadFilter, label: isVi ? 'Đã xong' : 'Resolved' },
                ]
              ).map((f) => (
                <button
                  key={String(f.id)}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    statusFilter === f.id
                      ? 'bg-[#C46A28] dark:bg-[#F5A764] text-white dark:text-stone-950'
                      : 'bg-[#FAF7F2] dark:bg-stone-800 text-[#6D5D52] dark:text-stone-300'
                  }`}
                >
                  {f.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setOnlyMine((v) => !v)}
                className={`ml-auto px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                  onlyMine
                    ? 'border-[#C46A28] bg-amber-50 dark:bg-amber-950/50 text-[#C46A28] dark:text-[#F5A764]'
                    : 'border-[#EADBCE] dark:border-stone-700 text-[#6D5D52] dark:text-stone-400'
                }`}
              >
                {isVi ? 'Của tôi' : 'Assigned to me'}
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#F2E9DD] dark:divide-stone-800">
            {isLoadingThreads ? (
              <div className="p-8 text-center text-xs text-[#6D5D52]">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                {isVi ? 'Đang tải hàng chờ...' : 'Loading threads...'}
              </div>
            ) : threads.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#6D5D52] dark:text-stone-400">
                {isVi ? 'Chưa có yêu cầu tư vấn nào.' : 'No support threads yet.'}
              </div>
            ) : (
              threads.map((t) => {
                const badge = statusBadge(t.status);
                const isActive = t.id === selectedId;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      if (t.id !== selectedId) setIsLoadingMsgs(true);
                      setSelectedId(t.id);
                    }}
                    className={`w-full text-left p-3.5 transition cursor-pointer ${
                      isActive
                        ? 'bg-[#FAF3E8] dark:bg-stone-800/90'
                        : 'hover:bg-[#FCF9F4] dark:hover:bg-stone-800/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badge.cls}`}>
                        {badge.label}
                      </span>
                      {t.staffUnreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                          {t.staffUnreadCount}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-[#2A211B] dark:text-stone-100 line-clamp-1">
                      {t.subject}
                    </p>
                    <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 mt-0.5">
                      {t.customer.fullName}
                      {t.assignedStaff ? ` • ${isVi ? 'Nhận bởi' : 'By'}: ${t.assignedStaff.fullName}` : ''}
                    </p>
                    {t.lastMessage && (
                      <p className="text-[11px] text-[#7A6D63] dark:text-stone-400 line-clamp-1 mt-1">
                        {t.lastMessage}
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Chat Console */}
        <div className="lg:col-span-7 bg-white dark:bg-stone-900 rounded-2xl border border-[#E7DAC9] dark:border-stone-800 flex flex-col overflow-hidden">
          {!selectedThread ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <MessageSquare className="w-10 h-10 text-[#C46A28] dark:text-[#F5A764] mb-3 opacity-75" />
              <p className="text-sm font-bold text-[#2A211B] dark:text-stone-100">
                {isVi ? 'Chọn một phiên tư vấn ở cột trái' : 'Select a support thread'}
              </p>
              <p className="text-xs text-[#6D5D52] dark:text-stone-400 mt-1 max-w-sm">
                {isVi
                  ? 'Bạn có thể nhận xử lý yêu cầu đang mở và trò chuyện realtime với khách hàng tại đây.'
                  : 'Claim an open inquiry and chat with the customer in real time.'}
              </p>
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-[#EFE8DD] dark:border-stone-800 flex flex-wrap items-center justify-between gap-2 bg-[#FAF6F0] dark:bg-stone-800/60">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#2A211B] dark:text-stone-100 truncate">
                    {selectedThread.subject}
                  </p>
                  <p className="text-[11px] text-[#6D5D52] dark:text-stone-400">
                    {selectedThread.customer.fullName} ({selectedThread.customer.email})
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {selectedThread.status === 1 && (
                    <button
                      type="button"
                      onClick={() => void handleClaim(selectedThread)}
                      className="px-3 py-1.5 rounded-xl bg-[#C46A28] dark:bg-[#F5A764] text-white dark:text-stone-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{isVi ? 'Nhận tư vấn' : 'Claim'}</span>
                    </button>
                  )}
                  {selectedThread.status !== 3 && (
                    <button
                      type="button"
                      onClick={() => void handleResolve(selectedThread)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isVi ? 'Đánh dấu xong' : 'Resolve'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FCF9F4] dark:bg-stone-950/60">
                {isLoadingMsgs ? (
                  <div className="py-10 text-center text-xs text-[#6D5D52]">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto" />
                  </div>
                ) : (
                  visibleMessages.map((m) => {
                    const isMe = m.senderId === user?.id || m.isFromStaff;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                      >
                        <span className="text-[10px] text-[#7A6D63] dark:text-stone-400 mb-0.5 px-1">
                          {m.senderName} {m.isFromStaff ? `(${isVi ? 'Hỗ trợ' : 'Staff'})` : ''}
                        </span>
                        <div
                          className={`max-w-[80%] px-3.5 py-2.5 rounded-2xl text-xs whitespace-pre-wrap leading-relaxed ${
                            isMe
                              ? 'bg-[#C46A28] dark:bg-[#F5A764] text-white dark:text-stone-950 rounded-br-sm'
                              : 'bg-white dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 text-[#2A211B] dark:text-stone-100 rounded-bl-sm'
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
                onSubmit={handleSend}
                className="p-3 border-t border-[#EFE8DD] dark:border-stone-800 flex items-center gap-2 bg-white dark:bg-stone-900"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  disabled={selectedThread.status === 3}
                  placeholder={
                    selectedThread.status === 3
                      ? isVi
                        ? 'Phiên tư vấn đã đóng.'
                        : 'Thread is resolved.'
                      : isVi
                        ? 'Nhập phản hồi tư vấn cho khách hàng...'
                        : 'Type your consultation reply...'
                  }
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DFCEBA] dark:border-stone-700 bg-[#FCF9F4] dark:bg-stone-800 text-xs focus:outline-none focus:ring-2 focus:ring-[#C46A28]"
                />
                <button
                  type="submit"
                  disabled={isSending || !draft.trim() || selectedThread.status === 3}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#C46A28] hover:bg-[#A65A24] dark:bg-[#F5A764] dark:hover:bg-[#E89650] text-white dark:text-stone-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  <span>{isVi ? 'Gửi' : 'Send'}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
