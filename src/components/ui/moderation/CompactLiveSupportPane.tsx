'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Headphones,
  Loader2,
  RefreshCw,
  Search,
  Send,
  UserCheck,
} from 'lucide-react';
import { moderatorApi } from '@/lib/moderator-api';
import { emitAppSync } from '@/lib/app-sync';
import { formatMessageTime, formatShortTime } from '@/lib/chat-formatters';
import {
  joinSupportThreadHub,
  leaveSupportThreadHub,
  startChatHub,
  subscribeChatHub,
} from '@/lib/chat-hub';
import { useAuthStore } from '@/lib/auth-store';
import type { SupportMessageDto, SupportThreadDto } from '@/types/support';

type ThreadFilter = 'ALL' | 1 | 2 | 3;

interface CompactLiveSupportPaneProps {
  isVi: boolean;
  onOpenFullSupport?: () => void;
}

export const CompactLiveSupportPane: React.FC<CompactLiveSupportPaneProps> = ({
  isVi,
  onOpenFullSupport,
}) => {
  const { user } = useAuthStore();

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
  const [isMutating, setIsMutating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedIdRef = useRef<string | null>(selectedId);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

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
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load support threads.');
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
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load support threads.');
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
    const unsubscribe = subscribeChatHub({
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
    return () => unsubscribe();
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
        setErrorMsg(null);
        void moderatorApi
          .markSupportRead(selectedId)
          .then(() => {
            setThreads((prev) =>
              prev.map((t) => (t.id === selectedId ? { ...t, staffUnreadCount: 0 } : t))
            );
          })
          .catch(() => {});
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

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    const maxHeight = 128;
    el.style.height = 'auto';
    const nextHeight = Math.min(el.scrollHeight, maxHeight);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [draft]);

  const selectedThread = threads.find((t) => t.id === selectedId) ?? null;

  const handleClaim = async (thread: SupportThreadDto) => {
    if (isMutating) return;
    setIsMutating(true);
    try {
      const updated = await moderatorApi.claimSupportThread(thread.id);
      setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setSelectedId(updated.id);
      emitAppSync('staff-queue');
      emitAppSync('notifications');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to claim thread.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleResolve = async (thread: SupportThreadDto) => {
    if (isMutating) return;
    setIsMutating(true);
    try {
      const updated = await moderatorApi.resolveSupportThread(thread.id);
      setThreads((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      emitAppSync('staff-queue');
      emitAppSync('notifications');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to resolve thread.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const content = draft.trim();
    if (!selectedThread || !content || isSending || selectedThread.status === 3) return;
    setIsSending(true);
    setDraft('');
    try {
      const msg = await moderatorApi.sendSupportMessage(selectedThread.id, content);
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      setErrorMsg(null);
    } catch (err: unknown) {
      setDraft(content);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send reply.');
    } finally {
      setIsSending(false);
    }
  };

  const statusMeta = (status: number) => {
    if (status === 1) {
      return {
        label: isVi ? 'Chờ nhận' : 'Open',
        cls: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      };
    }
    if (status === 2) {
      return {
        label: isVi ? 'Đang xử lý' : 'In Progress',
        cls: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
      };
    }
    return {
      label: isVi ? 'Đã xong' : 'Resolved',
      cls: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    };
  };

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-12 sm:grid-rows-[minmax(0,1fr)] overflow-hidden">
      {/* Left Queue */}
      <aside
        className={`sm:col-span-5 border-r border-[#EFE8DD] dark:border-stone-800 flex flex-col min-h-0 overflow-hidden bg-white dark:bg-stone-900 ${
          selectedThread ? 'hidden sm:flex' : 'flex'
        }`}
      >
        <div className="p-2.5 border-b border-[#EFE8DD] dark:border-stone-800 space-y-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-[#9B8E83] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                aria-label={isVi ? 'Tìm phiên hỗ trợ' : 'Search support threads'}
                placeholder={isVi ? 'Tìm khách / tiêu đề...' : 'Search user / subject'}
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2] dark:bg-stone-800 text-xs text-[#2A211B] dark:text-stone-100 placeholder:text-[#9B8E83] focus:outline-none focus:ring-1 focus:ring-[#F5A764]"
              />
            </div>

            <button
              type="button"
              onClick={() => void loadThreads()}
              title={isVi ? 'Làm mới' : 'Refresh'}
              aria-label={isVi ? 'Làm mới hàng chờ hỗ trợ' : 'Refresh support queue'}
              className="p-1.5 rounded-lg border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2] dark:bg-stone-800 text-[#6D5D52] dark:text-stone-300 hover:text-[#C46A28] cursor-pointer transition shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingThreads ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'ALL' as ThreadFilter, label: isVi ? 'Tất cả' : 'All' },
                { id: 1 as ThreadFilter, label: isVi ? 'Chờ nhận' : 'Open' },
                { id: 2 as ThreadFilter, label: isVi ? 'Đang xử lý' : 'Active' },
              ]
            ).map((f) => (
              <button
                key={String(f.id)}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition cursor-pointer ${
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
              className={`ml-auto px-2 py-0.5 rounded-md text-[10px] font-semibold border cursor-pointer transition ${
                onlyMine
                  ? 'border-[#C46A28] bg-amber-50 dark:bg-amber-950/50 text-[#C46A28] dark:text-[#F5A764]'
                  : 'border-[#EADBCE] dark:border-stone-700 text-[#6D5D52] dark:text-stone-400'
              }`}
            >
              {isVi ? 'Của tôi' : 'Mine'}
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[#F7EFE6] dark:divide-stone-800/80">
          {isLoadingThreads ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-[#7A6D63] dark:text-stone-400">
              <Loader2 className="w-5 h-5 animate-spin text-[#E89650]" />
              <span>{isVi ? 'Đang tải...' : 'Loading...'}</span>
            </div>
          ) : threads.length === 0 ? (
            <div className="py-12 px-4 text-center text-xs text-[#7A6D63] dark:text-stone-400">
              {isVi ? 'Không có yêu cầu Live Support nào.' : 'No live support threads.'}
            </div>
          ) : (
            threads.map((t) => {
              const badge = statusMeta(t.status);
              const isSelected = t.id === selectedId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    if (t.id !== selectedId) setIsLoadingMsgs(true);
                    setSelectedId(t.id);
                  }}
                  className={`w-full px-3 py-2.5 text-left transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#FAF7F2] dark:bg-stone-800 border-l-3 border-l-[#C46A28] dark:border-l-[#F5A764]'
                      : 'hover:bg-[#FAF7F2]/70 dark:hover:bg-stone-800/50 border-l-3 border-l-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${badge.cls}`}>
                      {badge.label}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {t.staffUnreadCount > 0 && (
                        <span className="min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                          {t.staffUnreadCount}
                        </span>
                      )}
                      <span className="text-[10px] text-[#9B8E83] dark:text-stone-400 tabular-nums">
                        {formatShortTime(t.lastMessageAt || t.updatedAt, isVi)}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs font-bold text-[#2A211B] dark:text-stone-100 line-clamp-1">
                    {t.subject}
                  </p>
                  <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 truncate mt-0.5">
                    {t.customer.fullName}
                    {t.assignedStaff ? ` • ${t.assignedStaff.fullName}` : ''}
                  </p>
                  {t.lastMessage && (
                    <p className="text-[11px] text-[#7A6D63] dark:text-stone-400 truncate mt-0.5">
                      {t.lastMessage}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Support Thread */}
      <section
        className={`sm:col-span-7 flex flex-col min-h-0 overflow-hidden bg-[#FAF7F2]/40 dark:bg-stone-950/50 ${
          selectedThread ? 'flex' : 'hidden sm:flex'
        }`}
      >
        {!selectedThread ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-white dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 shadow-sm flex items-center justify-center text-[#C46A28] dark:text-[#F5A764]">
              <Headphones className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#2A211B] dark:text-stone-100">
                {isVi ? 'Live Support nhanh cho Staff' : 'Quick Staff Live Support'}
              </h3>
              <p className="text-xs text-[#6D5D52] dark:text-stone-400 max-w-[260px]">
                {isVi
                  ? 'Chọn yêu cầu hỗ trợ bên trái để nhận tư vấn và phản hồi ngay trong khi duyệt bài / báo cáo.'
                  : 'Select a support ticket on the left to claim and reply while reviewing.'}
              </p>
            </div>
            {onOpenFullSupport && (
              <button
                type="button"
                onClick={onOpenFullSupport}
                className="px-3.5 py-2 rounded-xl bg-white dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 hover:bg-[#FAF7F2] text-xs font-semibold text-[#A65A24] dark:text-[#F5A764] flex items-center gap-1.5 transition cursor-pointer"
              >
                <Headphones className="w-3.5 h-3.5" />
                <span>{isVi ? 'Mở trang Customer Support' : 'Open Support Console'}</span>
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="px-3 py-2 border-b border-[#EFE8DD] dark:border-stone-800 bg-[#FAF7F2]/80 dark:bg-stone-900 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="sm:hidden p-1.5 rounded-lg border border-[#EADBCE] dark:border-stone-700 text-[#5C5047] dark:text-stone-300 cursor-pointer shrink-0"
                  aria-label={isVi ? 'Quay lại hàng chờ' : 'Back to queue'}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#2A211B] dark:text-stone-100 truncate">
                    {selectedThread.subject}
                  </p>
                  <p className="text-[10px] text-[#7A6D63] dark:text-stone-400 truncate">
                    {selectedThread.customer.fullName}
                    {selectedThread.customer.email ? ` • ${selectedThread.customer.email}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {selectedThread.status === 1 && (
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => void handleClaim(selectedThread)}
                    className="px-2.5 py-1 rounded-lg bg-[#C46A28] dark:bg-[#F5A764] text-white dark:text-stone-950 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <UserCheck className="w-3 h-3" />
                    <span>{isVi ? 'Nhận' : 'Claim'}</span>
                  </button>
                )}
                {selectedThread.status !== 3 && (
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => void handleResolve(selectedThread)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>{isVi ? 'Xong' : 'Resolve'}</span>
                  </button>
                )}
              </div>
            </div>

            {errorMsg && (
              <div className="mx-3 mt-2 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-[11px] text-rose-700 dark:text-rose-300 shrink-0">
                {errorMsg}
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
              {isLoadingMsgs ? (
                <div className="h-full flex items-center justify-center py-10">
                  <Loader2 className="w-5 h-5 animate-spin text-[#E89650]" />
                </div>
              ) : messages.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#7A6D63] dark:text-stone-400">
                  {isVi ? 'Chưa có tin nhắn trong phiên hỗ trợ này.' : 'No support messages yet.'}
                </div>
              ) : (
                messages.map((m) => {
                  const isMe = m.senderId === user?.id || m.isFromStaff;
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-[10px] text-[#7A6D63] dark:text-stone-400 mb-0.5 px-1">
                        {m.senderName} • {formatMessageTime(m.sentAt, isVi)}
                      </span>
                      <div
                        className={`max-w-[82%] px-3 py-2 rounded-2xl text-xs whitespace-pre-wrap break-words leading-relaxed shadow-2xs ${
                          isMe
                            ? 'bg-gradient-to-r from-[#E89650] to-[#F5A764] text-white rounded-br-xs'
                            : 'bg-white dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 text-[#2A211B] dark:text-stone-100 rounded-bl-xs'
                        }`}
                      >
                        {m.content}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="p-2.5 border-t border-[#F0E4D7] dark:border-stone-800 bg-white dark:bg-stone-900 flex items-end gap-2 shrink-0"
            >
              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={selectedThread.status === 3}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={
                  selectedThread.status === 3
                    ? isVi
                      ? 'Phiên tư vấn đã đóng.'
                      : 'Support thread resolved.'
                    : isVi
                      ? 'Nhập phản hồi Live Support...'
                      : 'Reply to customer support...'
                }
                className="flex-1 min-h-[36px] max-h-[128px] px-3 py-2 rounded-2xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2] dark:bg-stone-800 text-xs text-[#2A211B] dark:text-stone-100 placeholder:text-[#9B8E83] focus:outline-none focus:ring-2 focus:ring-[#F5A764] resize-none"
              />
              <button
                type="submit"
                disabled={isSending || !draft.trim() || selectedThread.status === 3}
                aria-label={isVi ? 'Gửi phản hồi' : 'Send reply'}
                className="h-[36px] px-3 rounded-2xl bg-gradient-to-r from-[#E89650] to-[#F5A764] hover:from-[#DC833B] hover:to-[#EC954B] text-white font-bold flex items-center justify-center shadow-xs transition cursor-pointer disabled:opacity-50 shrink-0"
              >
                {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
};
