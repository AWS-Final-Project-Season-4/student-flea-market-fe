'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Heart, RefreshCw, Search, ShoppingBag } from 'lucide-react';
import { Navbar } from '@/components/ui/layout/Navbar';
import { ProductCard } from '@/components/ui/home/ProductCard';
import { SellerContactModal } from '@/components/ui/home/SellerContactModal';
import { AuthRequiredModal } from '@/components/ui/auth/AuthRequiredModal';
import { ConfirmDeleteItemModal } from '@/components/ui/items/ConfirmDeleteItemModal';
import { useAuthStore } from '@/lib/auth-store';
import { useCartStore } from '@/lib/cart-store';
import { useLanguageStore } from '@/lib/language-store';
import { favoritesApi } from '@/lib/favorites-api';
import { itemsApi } from '@/lib/items-api';
import { subscribeAppSync } from '@/lib/app-sync';
import { useItemInteractionStore } from '@/lib/item-interaction-store';
import { isStaffUser } from '@/types/auth';
import { mapItemSummaryToProduct, ProductItem } from '@/types/item';

function FavoritesContent() {
  const router = useRouter();
  const { user, isAuthenticated, isInitialized, initAuth } = useAuthStore();
  const { language } = useLanguageStore();
  const isVi = language === 'vi';

  const addToCart = useCartStore((s) => s.addToCart);
  const removeFromCart = useCartStore((s) => s.removeFromCart);
  const favMap = useItemInteractionStore((s) => s.favorites);

  const [items, setItems] = useState<ProductItem[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [keyword, setKeyword] = useState<string>('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [isSellerContactOpen, setIsSellerContactOpen] = useState<boolean>(false);
  const [isAuthRequiredOpen, setIsAuthRequiredOpen] = useState<boolean>(false);
  const [itemToDelete, setItemToDelete] = useState<ProductItem | null>(null);
  const [isDeletingItem, setIsDeletingItem] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.replace('/login?redirect=/favorites');
    }
  }, [isInitialized, isAuthenticated, router]);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  useEffect(() => {
    if (!isInitialized || !isAuthenticated) return;
    let active = true;

    const loadFavorites = (showSpinner: boolean) => {
      if (showSpinner) setIsLoading(true);
      favoritesApi
        .list(1, 50)
        .then((res) => {
          if (!active) return;
          const rawList = Array.isArray(res?.items) ? res.items : [];
          const existingStore = useItemInteractionStore.getState().favorites;
          useItemInteractionStore.getState().seedFavorites(
            rawList.map((it) => ({
              id: it.id,
              isFavorited: true,
              favoriteCount:
                it.favoriteCount > 0
                  ? it.favoriteCount
                  : Math.max(1, existingStore[it.id]?.favoriteCount ?? 1),
            }))
          );
          const mapped = rawList.map((it) =>
            mapItemSummaryToProduct(it, {
              isFavorited: true,
              favoriteCount:
                it.favoriteCount > 0
                  ? it.favoriteCount
                  : Math.max(1, existingStore[it.id]?.favoriteCount ?? 1),
            })
          );
          setItems(mapped);
          setTotalCount(res?.totalCount ?? mapped.length);
          setErrorMsg(null);
        })
        .catch((err: unknown) => {
          if (!active || !showSpinner) return;
          setErrorMsg(
            err instanceof Error
              ? err.message
              : isVi
                ? 'Không thể tải danh sách sản phẩm yêu thích.'
                : 'Unable to load your favorites.'
          );
        })
        .finally(() => {
          if (active && showSpinner) setIsLoading(false);
        });
    };

    const initTimer = window.setTimeout(() => loadFavorites(true), 0);
    const refreshQuietly = () => loadFavorites(false);
    const unsubSync = subscribeAppSync(['favorites', 'items'], refreshQuietly);
    window.addEventListener('focus', refreshQuietly);

    return () => {
      active = false;
      window.clearTimeout(initTimer);
      unsubSync();
      window.removeEventListener('focus', refreshQuietly);
    };
  }, [isInitialized, isAuthenticated, isVi]);

  const visibleItems = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return items.filter((it) => {
      const storeEntry = favMap[it.id];
      if (storeEntry && !storeEntry.isFavorited) return false;
      if (!q) return true;
      return (
        it.title.toLowerCase().includes(q) ||
        it.itemCode.toLowerCase().includes(q) ||
        it.location.toLowerCase().includes(q)
      );
    });
  }, [items, favMap, keyword]);

  const handleAddToCart = (product: ProductItem) => {
    if ((product.availableQuantity ?? product.quantity ?? 1) <= 0) {
      setToastMsg(
        isVi
          ? 'Sản phẩm đang có giao dịch khác hoặc tạm khóa.'
          : 'This item is currently reserved.'
      );
      return;
    }
    if (!user) return;
    const currentCart = useCartStore.getState().carts[user.id] ?? [];
    if (currentCart.some((c) => c.id === product.id)) {
      setToastMsg(isVi ? 'Sản phẩm đã có trong giỏ hàng.' : 'Already in your cart.');
      return;
    }
    addToCart(user.id, product);
    setToastMsg(isVi ? 'Đã thêm sản phẩm vào giỏ hàng!' : 'Added to cart!');
  };

  const handleConfirmDeleteItem = async () => {
    if (!itemToDelete || isDeletingItem) return;
    setIsDeletingItem(true);
    setDeleteError(null);
    try {
      await itemsApi.deleteItem(itemToDelete.id);
      setItems((prev) => prev.filter((p) => p.id !== itemToDelete.id));
      setTotalCount((prev) => Math.max(0, prev - 1));
      if (user) {
        removeFromCart(user.id, itemToDelete.id);
      }
      const deletedTitle = itemToDelete.title;
      setItemToDelete(null);
      setToastMsg(
        isVi ? `Đã gỡ sản phẩm "${deletedTitle}".` : `Removed listing "${deletedTitle}".`
      );
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
      setDeleteError(
        apiErr?.response?.data?.message ||
          apiErr?.message ||
          (isVi ? 'Không thể gỡ tin đăng. Vui lòng thử lại.' : 'Failed to remove listing.')
      );
    } finally {
      setIsDeletingItem(false);
    }
  };

  if (!isInitialized || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FCF9F4] dark:bg-stone-950 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="w-10 h-10 rounded-full border-4 border-[#EADBCE] border-t-[#E89650] animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FCF9F4] dark:bg-stone-950 text-[#2A211B] dark:text-stone-100 flex flex-col transition-colors duration-200">
      <Navbar />

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-2xl bg-[#2A211B] dark:bg-stone-100 text-white dark:text-stone-950 px-4 py-3 text-xs sm:text-sm font-semibold shadow-xl animate-in fade-in slide-in-from-bottom-3"
        >
          {toastMsg}
        </div>
      )}

      <SellerContactModal
        isOpen={isSellerContactOpen}
        onClose={() => setIsSellerContactOpen(false)}
        product={selectedProduct}
      />

      <AuthRequiredModal
        isOpen={isAuthRequiredOpen}
        onClose={() => setIsAuthRequiredOpen(false)}
        product={selectedProduct}
      />

      <ConfirmDeleteItemModal
        item={itemToDelete}
        isDeleting={isDeletingItem}
        error={deleteError}
        isStaffModeration={Boolean(
          itemToDelete && user?.id !== itemToDelete.sellerId && isStaffUser(user)
        )}
        onCancel={() => {
          if (!isDeletingItem) {
            setItemToDelete(null);
            setDeleteError(null);
          }
        }}
        onConfirm={() => void handleConfirmDeleteItem()}
      />

      <main id="main-content" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#7A6D63] dark:text-stone-400 hover:text-[#C46A28] dark:hover:text-[#F5A764] transition mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isVi ? 'Quay lại trang chủ' : 'Back to Marketplace'}</span>
            </Link>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 flex items-center justify-center text-rose-500">
                <Heart className="w-5 h-5 fill-rose-500" />
              </div>
              <div>
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#2A211B] dark:text-stone-100">
                  {isVi ? 'Sản phẩm yêu thích' : 'Saved Favorites'}
                </h1>
                <p className="text-xs sm:text-sm text-[#7A6D63] dark:text-stone-400">
                  {isVi
                    ? `Đang lưu ${visibleItems.length}${totalCount > visibleItems.length ? ` / ${totalCount}` : ''} món đồ bạn quan tâm`
                    : `${visibleItems.length} saved item(s) you liked`}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#9B8E83] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder={isVi ? 'Lọc theo tên hoặc mã đồ...' : 'Filter by title or code...'}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-900 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#F5A764]"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setIsLoading(true);
                void favoritesApi
                  .list(1, 50)
                  .then((res) => {
                    const rawList = Array.isArray(res?.items) ? res.items : [];
                    const existingStore = useItemInteractionStore.getState().favorites;
                    useItemInteractionStore.getState().seedFavorites(
                      rawList.map((it) => ({
                        id: it.id,
                        isFavorited: true,
                        favoriteCount:
                          it.favoriteCount > 0
                            ? it.favoriteCount
                            : Math.max(1, existingStore[it.id]?.favoriteCount ?? 1),
                      }))
                    );
                    setItems(
                      rawList.map((it) =>
                        mapItemSummaryToProduct(it, {
                          isFavorited: true,
                          favoriteCount:
                            it.favoriteCount > 0
                              ? it.favoriteCount
                              : Math.max(1, existingStore[it.id]?.favoriteCount ?? 1),
                        })
                      )
                    );
                    setTotalCount(res?.totalCount ?? rawList.length);
                    setErrorMsg(null);
                  })
                  .catch(() => {})
                  .finally(() => setIsLoading(false));
              }}
              aria-label={isVi ? 'Làm mới' : 'Refresh'}
              className="p-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 text-[#7A6D63] dark:text-stone-300 transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-4 py-3 text-xs sm:text-sm text-rose-700 dark:text-rose-300"
          >
            {errorMsg}
          </div>
        )}

        {isLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-stone-900 rounded-2xl border border-slate-100 dark:border-stone-800 p-3 shadow-2xs animate-pulse flex flex-col justify-between h-64"
              >
                <div className="w-full aspect-square rounded-xl bg-slate-100 dark:bg-stone-800 mb-3" />
                <div className="space-y-2">
                  <div className="w-3/4 h-3 rounded-md bg-slate-200 dark:bg-stone-700" />
                  <div className="w-1/2 h-3 rounded-md bg-slate-200 dark:bg-stone-700" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="py-16 px-4 text-center bg-white dark:bg-stone-900 rounded-3xl border border-dashed border-[#EADBCE] dark:border-stone-700 flex flex-col items-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center">
              <Heart className="w-7 h-7" />
            </div>
            <h2 className="text-base font-bold text-[#2A211B] dark:text-stone-100">
              {keyword.trim()
                ? isVi
                  ? 'Không tìm thấy món yêu thích nào khớp từ khóa'
                  : 'No saved items match your filter'
                : isVi
                  ? 'Bạn chưa lưu sản phẩm yêu thích nào'
                  : 'Your favorites list is empty'}
            </h2>
            <p className="text-xs text-[#7A6D63] dark:text-stone-400 max-w-sm">
              {keyword.trim()
                ? isVi
                  ? 'Thử xóa từ khóa tìm kiếm để xem tất cả món đã thả tim.'
                  : 'Clear the filter to view all your favorited listings.'
                : isVi
                  ? 'Nhấn biểu tượng trái tim trên bất kỳ sản phẩm nào để lưu lại xem sau hoặc theo dõi khi người bán còn hàng.'
                  : 'Tap the heart icon on any listing to save it here for quick access.'}
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C46A28] hover:bg-[#A65A24] text-white dark:bg-[#F5A764] dark:text-stone-950 text-xs font-bold shadow-xs transition"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{isVi ? 'Khám phá sản phẩm ngay' : 'Explore Marketplace'}</span>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
            {visibleItems.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={handleAddToCart}
                onDelete={(prod) => {
                  setDeleteError(null);
                  setItemToDelete(prod);
                }}
                onContact={(prod) => {
                  setSelectedProduct(prod);
                  setIsSellerContactOpen(true);
                }}
                onAuthRequired={(prod) => {
                  setSelectedProduct(prod);
                  setIsAuthRequiredOpen(true);
                }}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default function FavoritesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FCF9F4] dark:bg-stone-950" />}>
      <FavoritesContent />
    </Suspense>
  );
}
