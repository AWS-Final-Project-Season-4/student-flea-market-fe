'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Loader2,
  MapPin,
  Search,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {
  buildGoogleMapsUrl,
  type MeetupPlaceSuggestion,
  POPULAR_MEETUP_PLACES,
  searchMeetupPlaces,
} from '@/lib/location-search';

interface MeetupLocationPopoverProps {
  isVi: boolean;
  compact?: boolean;
  isSending?: boolean;
  onSelectAndSend: (place: MeetupPlaceSuggestion, note?: string) => Promise<void> | void;
  onClose: () => void;
}

const DEFAULT_QUICK_PLACES: MeetupPlaceSuggestion[] = POPULAR_MEETUP_PLACES.slice(0, 5).map((p) => ({
  id: p.id,
  title: p.title,
  address: p.address,
  wardNote: p.wardNote,
  lat: p.lat,
  lon: p.lon,
  source: 'preset',
}));

export const MeetupLocationPopover: React.FC<MeetupLocationPopoverProps> = ({
  isVi,
  compact = false,
  isSending = false,
  onSelectAndSend,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MeetupPlaceSuggestion[]>(DEFAULT_QUICK_PLACES);
  const [isSearching, setIsSearching] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<MeetupPlaceSuggestion | null>(null);
  const [meetupNote, setMeetupNote] = useState('');

  useEffect(() => {
    searchInputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-meetup-trigger="true"]')) return;
      if (containerRef.current && !containerRef.current.contains(target)) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onOutside);
    };
  }, [onClose]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      try {
        const items = await searchMeetupPlaces(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setResults(items);
        }
      } catch {
        if (!controller.signal.aborted) {
          setResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 320);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (val.trim().length < 2) {
      setResults(DEFAULT_QUICK_PLACES);
      setIsSearching(false);
    }
  };

  const handleSendCustomOrSelected = async () => {
    if (isSending) return;
    if (selectedPlace) {
      await onSelectAndSend(selectedPlace, meetupNote);
      onClose();
      return;
    }
    const clean = query.trim();
    if (!clean) return;
    await onSelectAndSend(
      {
        id: 'custom',
        title: clean,
        address: clean,
        source: 'osm',
      },
      meetupNote
    );
    onClose();
  };

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-label={isVi ? 'Chọn địa điểm hẹn giao dịch' : 'Pick meetup location'}
      className={`absolute right-0 bottom-full mb-2 z-50 rounded-2xl border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-900 shadow-2xl overflow-hidden flex flex-col ${
        compact ? 'w-[300px] sm:w-[340px] max-h-[340px]' : 'w-[340px] sm:w-[400px] max-h-[410px]'
      }`}
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 bg-[#FCF9F4] dark:bg-stone-800/80 border-b border-[#EFE8DD] dark:border-stone-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <MapPin className="w-4 h-4 text-[#C46A28] dark:text-[#F5A764] shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#2A211B] dark:text-stone-100 truncate">
              {isVi ? 'Gửi địa điểm hẹn giao dịch' : 'Send Meetup Location'}
            </p>
            <p className="text-[10px] text-[#75675C] dark:text-stone-400 truncate">
              {isVi
                ? 'Tìm tên khu vực / trường để tự hiện địa chỉ & phường mới'
                : 'Search campus or landmark to auto-fill full address'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={isVi ? 'Đóng' : 'Close'}
          className="p-1 rounded-lg text-[#75675C] hover:bg-white dark:hover:bg-stone-700 cursor-pointer transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Search Box */}
      <div className="p-2.5 border-b border-[#EFE8DD] dark:border-stone-800">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#9B8E83] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder={
              isVi
                ? 'VD: Vinhomes GrandPark, Đại học FPT, KTX...'
                : 'e.g., Vinhomes GrandPark, FPT University...'
            }
            className="w-full pl-8 pr-8 py-2 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/80 dark:bg-stone-800 text-xs text-[#2A211B] dark:text-stone-100 placeholder:text-[#75675C] focus:outline-none focus:ring-2 focus:ring-[#F5A764]"
          />
          {isSearching && (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C46A28] dark:text-[#F5A764] absolute right-2.5 top-1/2 -translate-y-1/2" />
          )}
        </div>
      </div>

      {/* Results List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {query.trim().length < 2 && (
          <p className="px-1.5 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#9F511A] dark:text-[#F5A764] flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            <span>{isVi ? 'Điểm hẹn sinh viên phổ biến' : 'Popular campus spots'}</span>
          </p>
        )}

        {results.length === 0 && !isSearching ? (
          <div className="py-5 px-3 text-center space-y-2">
            <p className="text-xs text-[#6D5D52] dark:text-stone-400">
              {isVi
                ? 'Không tìm thấy gợi ý khớp trên bản đồ. Bạn vẫn có thể gửi nguyên địa chỉ vừa gõ.'
                : 'No exact map match found. You can still send your custom location.'}
            </p>
          </div>
        ) : (
          results.map((place) => {
            const isSelected = selectedPlace?.id === place.id;
            return (
              <div
                key={place.id}
                className={`rounded-xl border p-2 transition ${
                  isSelected
                    ? 'border-[#C46A28] bg-[#FBF4EB] dark:border-[#F5A764] dark:bg-stone-800'
                    : 'border-[#EFE8DD] dark:border-stone-800 hover:bg-[#FAF7F2] dark:hover:bg-stone-800/60'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPlace(place)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#2A211B] dark:text-stone-100 truncate">
                        {place.title}
                      </span>
                      {place.source === 'preset' && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 shrink-0">
                          {isVi ? 'Phường mới' : 'Updated ward'}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#6D5D52] dark:text-stone-300 mt-0.5 leading-snug">
                      {place.address}
                    </p>
                    {place.wardNote && (
                      <p className="text-[10px] text-[#9F511A] dark:text-[#F5A764] mt-0.5">
                        {place.wardNote}
                      </p>
                    )}
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={buildGoogleMapsUrl(place)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={isVi ? 'Xem trước trên Google Maps' : 'Preview on Google Maps'}
                      className="p-1.5 rounded-lg text-[#75675C] hover:text-[#C46A28] dark:hover:text-[#F5A764] hover:bg-white dark:hover:bg-stone-700 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      disabled={isSending}
                      onClick={() => {
                        void Promise.resolve(onSelectAndSend(place, meetupNote)).then(onClose);
                      }}
                      title={isVi ? 'Gửi địa điểm này ngay' : 'Send now'}
                      className="px-2 py-1 rounded-lg bg-[#C46A28] hover:bg-[#B05B1E] dark:bg-[#F5A764] dark:hover:bg-[#E89650] text-white dark:text-stone-950 text-[10px] font-bold cursor-pointer transition disabled:opacity-50"
                    >
                      {isVi ? 'Gửi' : 'Send'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Note & Send Footer */}
      {(selectedPlace || query.trim().length > 0) && (
        <div className="p-2.5 border-t border-[#EFE8DD] dark:border-stone-800 bg-[#FCF9F4] dark:bg-stone-800/60 space-y-2">
          <input
            type="text"
            maxLength={120}
            value={meetupNote}
            onChange={(e) => setMeetupNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleSendCustomOrSelected();
              }
            }}
            placeholder={
              isVi
                ? 'Ghi chú hẹn (VD: Sảnh S1 lúc 17h30, gọi trước nhé)...'
                : 'Optional note (e.g., Main Gate at 5:30 PM)...'
            }
            className="w-full px-3 py-1.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-900 text-[11px] text-[#2A211B] dark:text-stone-100 placeholder:text-[#75675C] focus:outline-none focus:ring-2 focus:ring-[#F5A764]"
          />
          <button
            type="button"
            disabled={isSending}
            onClick={() => void handleSendCustomOrSelected()}
            className="w-full py-2 px-3 rounded-xl bg-[#C46A28] hover:bg-[#B05B1E] dark:bg-[#F5A764] dark:hover:bg-[#E89650] text-white dark:text-stone-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition disabled:opacity-60"
          >
            {isSending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            <span className="truncate">
              {selectedPlace
                ? isVi
                  ? `Gửi: ${selectedPlace.title}`
                  : `Send: ${selectedPlace.title}`
                : isVi
                  ? `Gửi địa chỉ "${query.trim()}"`
                  : `Send "${query.trim()}"`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
