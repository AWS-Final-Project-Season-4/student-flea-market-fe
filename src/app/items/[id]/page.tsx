'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Flag,
  Heart,
  Loader2,
  MapPin,
  MessageSquare,
  Minus,
  Palette,
  Plus,
  Repeat,
  Share2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { Navbar } from '@/components/ui/layout/Navbar';
import { AuthRequiredModal, AuthRequiredReason } from '@/components/ui/auth/AuthRequiredModal';
import { ConfirmDeleteItemModal } from '@/components/ui/items/ConfirmDeleteItemModal';
import { ReportItemModal } from '@/components/ui/items/ReportItemModal';
import { SellerContactModal } from '@/components/ui/home/SellerContactModal';
import { itemsApi } from '@/lib/items-api';
import { subscribeAppSync } from '@/lib/app-sync';
import { favoritesApi } from '@/lib/favorites-api';
import { ReviewDto, reviewsApi } from '@/lib/reviews-api';
import { transactionsApi } from '@/lib/transactions-api';
import { useAuthStore } from '@/lib/auth-store';
import { useCartStore } from '@/lib/cart-store';
import { useLanguageStore } from '@/lib/language-store';
import { useItemInteractionStore } from '@/lib/item-interaction-store';
import { formatItemCodeDisplay, ProductItem } from '@/types/item';
import type { ItemDetailDto } from '@/types/item';
import { isStaffUser } from '@/types/auth';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&auto=format&fit=crop&q=80';

function mapDetailToProduct(item: ItemDetailDto): ProductItem {
  return {
    id: item.id,
    itemCode: item.itemCode,
    title: item.title,
    price: item.price === 0 ? '0 VND (Free)' : `${item.price.toLocaleString('vi-VN')} VND`,
    condition: item.conditionName || (item.condition <= 2 ? 'Like New' : 'Good'),
    conditionVariant: item.condition <= 2 ? 'emerald' : 'orange',
    location: item.location,
    imageUrl: item.images?.[0]?.imageUrl || FALLBACK_IMAGE,
    category: item.category?.slug || 'other',
    color: item.color,
    quantity: item.quantity,
    favoriteCount: item.favoriteCount,
    isFavorited: item.isFavorited,
  };
}

export default function ProductDetailPage() {
  const params = useParams<{ id: string }>();
  const itemId = typeof params?.id === 'string' ? params.id : '';
  const router = useRouter();

  const { language } = useLanguageStore();
  const isVi = language === 'vi';
  const { user, isAuthenticated, initAuth } = useAuthStore();
  const addToCart = useCartStore((s) => s.addToCart);
  const removeFromCart = useCartStore((s) => s.removeFromCart);

  const favEntry = useItemInteractionStore((s) => (itemId ? s.favorites[itemId] : undefined));
  const setFavorite = useItemInteractionStore((s) => s.setFavorite);

  const [item, setItem] = useState<ItemDetailDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const [isTogglingFav, setIsTogglingFav] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [isAuthRequiredOpen, setIsAuthRequiredOpen] = useState(false);
  const [authReason, setAuthReason] = useState<AuthRequiredReason>('contact');
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  const [isBuyNowOpen, setIsBuyNowOpen] = useState(false);
  const [isSubmittingBuy, setIsSubmittingBuy] = useState(false);
  const [buyError, setBuyError] = useState<string | null>(null);

  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeletingItem, setIsDeletingItem] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [sellerReviews, setSellerReviews] = useState<ReviewDto[]>([]);
  const [sellerReviewTotal, setSellerReviewTotal] = useState<number>(0);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  useEffect(() => {
    if (!itemId) return;
    let cancelled = false;

    const loadItem = (initial: boolean) => {
      itemsApi
        .getItemById(itemId)
        .then((data) => {
          if (cancelled) return;
          setItem(data);
          if (initial) {
            setSelectedImageIdx(0);
            setQuantity(1);
          }
          setFetchError(null);
          useItemInteractionStore.getState().setFavorite(data.id, {
            isFavorited: data.isFavorited,
            favoriteCount: data.favoriteCount,
          });
          void reviewsApi
            .listForUser(data.seller.id, 1, 6)
            .then((revRes) => {
              if (cancelled) return;
              setSellerReviews(Array.isArray(revRes.items) ? revRes.items : []);
              setSellerReviewTotal(revRes.totalCount ?? 0);
            })
            .catch(() => {});
        })
        .catch((err: unknown) => {
          if (cancelled || !initial) return;
          setFetchError(
            err instanceof Error
              ? err.message
              : isVi
                ? 'Không thể tải thông tin sản phẩm.'
                : 'Failed to load product details.'
          );
        })
        .finally(() => {
          if (!cancelled && initial) setIsLoading(false);
        });
    };

    loadItem(true);

    const refreshQuietly = () => loadItem(false);
    const unsubSync = subscribeAppSync(['items', 'transactions'], refreshQuietly);
    window.addEventListener('focus', refreshQuietly);

    return () => {
      cancelled = true;
      unsubSync();
      window.removeEventListener('focus', refreshQuietly);
    };
  }, [itemId, isVi]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const images = useMemo(() => {
    if (!item?.images || item.images.length === 0) {
      return [{ id: 'fallback', imageUrl: FALLBACK_IMAGE, isPrimary: true, order: 0 }];
    }
    return [...item.images].sort(
      (a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.order - b.order
    );
  }, [item]);

  const activeImage = images[selectedImageIdx] ?? images[0];
  const pendingStock = item?.pendingQuantity ?? 0;
  const maxStock = Math.max(0, item?.availableQuantity ?? item?.quantity ?? 1);
  const hasPendingRefund = Boolean(item?.hasPendingRefund);
  const isReserved = Boolean(item && item.status === 1 && maxStock <= 0);
  const isSoldOrUnavailable = !item || item.status !== 1 || maxStock <= 0;
  const isOwner = Boolean(user && item && user.id === item.seller.id);
  const canModerateRemove = Boolean(!isOwner && isStaffUser(user) && item && item.status !== 7);

  const isLiked = favEntry ? favEntry.isFavorited : Boolean(item?.isFavorited);
  const favCount = favEntry ? favEntry.favoriteCount : (item?.favoriteCount ?? 0);

  const fixedLocation = item?.location || '';
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fixedLocation)}`;

  const productForModals = useMemo(() => (item ? mapDetailToProduct(item) : null), [item]);

  const showNotice = (msg: string) => {
    setToastMessage(msg);
  };

  const requireAuth = (reason: AuthRequiredReason): boolean => {
    if (isAuthenticated && user) return true;
    setAuthReason(reason);
    setIsAuthRequiredOpen(true);
    return false;
  };

  const handleToggleFavorite = async () => {
    if (!item) return;
    if (!requireAuth('contact')) return;
    if (isTogglingFav) return;

    const optimisticLiked = !isLiked;
    const optimisticCount = Math.max(0, favCount + (optimisticLiked ? 1 : -1));
    setFavorite(item.id, { isFavorited: optimisticLiked, favoriteCount: optimisticCount });
    setIsTogglingFav(true);

    try {
      const res = await favoritesApi.toggle(item.id);
      setFavorite(item.id, {
        isFavorited: res.isFavorited,
        favoriteCount: res.favoriteCount,
      });
      showNotice(
        res.isFavorited
          ? isVi
            ? 'Đã thêm vào danh sách yêu thích'
            : 'Added to favorites'
          : isVi
            ? 'Đã bỏ khỏi danh sách yêu thích'
            : 'Removed from favorites'
      );
    } catch {
      setFavorite(item.id, { isFavorited: isLiked, favoriteCount: favCount });
    } finally {
      setIsTogglingFav(false);
    }
  };

  const handleShare = async () => {
    if (!item) return;
    const url = `${window.location.origin}/items/${item.id}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedShare(true);
    showNotice(isVi ? 'Đã sao chép liên kết sản phẩm!' : 'Product link copied to clipboard!');
    window.setTimeout(() => setCopiedShare(false), 2000);
  };

  const handleAddToCart = () => {
    if (!item || !productForModals) return;
    if (!requireAuth('cart')) return;
    if (!user) return;
    if (isOwner) {
      showNotice(isVi ? 'Bạn không thể tự mua sản phẩm của mình.' : 'You cannot buy your own item.');
      return;
    }
    if (isSoldOrUnavailable) {
      showNotice(isVi ? 'Sản phẩm hiện đã hết hàng.' : 'This item is no longer available.');
      return;
    }

    addToCart(user.id, {
      ...productForModals,
      selectedQuantity: quantity,
    });
    showNotice(
      isVi
        ? `Đã thêm ${quantity} sản phẩm vào giỏ hàng!`
        : `Added ${quantity} item(s) to cart!`
    );
  };

  const handleOpenBuyNow = () => {
    if (!item) return;
    if (!requireAuth('cart')) return;
    if (isOwner) {
      showNotice(isVi ? 'Bạn không thể tự mua sản phẩm của mình.' : 'You cannot buy your own item.');
      return;
    }
    if (isSoldOrUnavailable) {
      showNotice(isVi ? 'Sản phẩm hiện đã hết hàng.' : 'This item is no longer available.');
      return;
    }
    setBuyError(null);
    setIsBuyNowOpen(true);
  };

  const handleConfirmPurchase = async () => {
    if (!item || isSubmittingBuy) return;
    setBuyError(null);
    setIsSubmittingBuy(true);

    try {
      await transactionsApi.createPurchaseDirect({
        itemCode: item.itemCode,
        quantity,
        meetingLocation: item.location,
        paymentMethod: 1,
      });
      if (user) {
        removeFromCart(user.id, item.id);
      }
      setIsBuyNowOpen(false);
      router.push('/transactions');
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { message?: string } }; message?: string };
      setBuyError(
        apiErr?.response?.data?.message ||
          apiErr?.message ||
          (isVi ? 'Không thể tạo đơn hàng. Vui lòng thử lại.' : 'Failed to create order.')
      );
    } finally {
      setIsSubmittingBuy(false);
    }
  };

  const handleConfirmDeleteItem = async () => {
    if (!item || isDeletingItem) return;
    setIsDeletingItem(true);
    setDeleteError(null);
    try {
      await itemsApi.deleteItem(item.id);
      if (user) {
        removeFromCart(user.id, item.id);
      }
      setIsDeleteConfirmOpen(false);
      router.push(isOwner ? '/profile#my-listings' : '/');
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

  const ratingAvg = item?.seller?.ratingAverage ?? null;
  const ratingCount = item?.seller?.ratingCount ?? 0;
  const displayStars = Math.round(ratingAvg ?? 0);
  const totalOrderPrice = (item?.price ?? 0) * quantity;

  return (
    <div className="min-h-screen bg-[#FCF9F4] dark:bg-stone-950 text-[#2A211B] dark:text-stone-100 flex flex-col transition-colors duration-200">
      <Suspense
        fallback={
          <div className="h-16 bg-white dark:bg-stone-950 border-b border-[#EADBCE] dark:border-stone-800" />
        }
      >
        <Navbar />
      </Suspense>

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl bg-[#2A211B] dark:bg-stone-100 text-white dark:text-stone-950 px-4 py-3 text-xs sm:text-sm font-semibold shadow-xl animate-in fade-in slide-in-from-bottom-3"
        >
          <Check className="w-4 h-4 text-[#F5A764] dark:text-[#C46A28]" />
          <span>{toastMessage}</span>
        </div>
      )}

      <AuthRequiredModal
        isOpen={isAuthRequiredOpen}
        onClose={() => setIsAuthRequiredOpen(false)}
        product={productForModals}
        reason={authReason}
      />

      <SellerContactModal
        isOpen={isContactModalOpen}
        onClose={() => setIsContactModalOpen(false)}
        product={productForModals}
      />

      {item && (
        <ReportItemModal
          isOpen={isReportModalOpen}
          itemId={item.id}
          itemCode={item.itemCode}
          itemTitle={item.title}
          sellerName={item.seller.fullName}
          imageUrl={images[0]?.imageUrl}
          isVi={isVi}
          onClose={() => setIsReportModalOpen(false)}
        />
      )}

      <ConfirmDeleteItemModal
        item={isDeleteConfirmOpen && item ? item : null}
        isDeleting={isDeletingItem}
        error={deleteError}
        isStaffModeration={canModerateRemove}
        onCancel={() => {
          if (!isDeletingItem) {
            setIsDeleteConfirmOpen(false);
            setDeleteError(null);
          }
        }}
        onConfirm={() => void handleConfirmDeleteItem()}
      />

      {/* Buy Now Confirmation Modal */}
      {isBuyNowOpen && item && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-800 rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setIsBuyNowOpen(false)}
              aria-label={isVi ? 'Đóng' : 'Close'}
              className="absolute top-4 right-4 p-2 rounded-full text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <h2 className="font-serif text-xl font-bold mb-1">
              {isVi ? 'Xác nhận đặt mua' : 'Confirm Order'}
            </h2>
            <p className="text-xs text-[#6D5D52] dark:text-stone-400 mb-4">
              {isVi
                ? 'Đơn giao dịch sẽ được gửi tới người bán và theo dõi tại trang Giao dịch.'
                : 'Your order will be sent to the seller and tracked in Transactions.'}
            </p>

            <div className="rounded-2xl bg-[#FAF7F2] dark:bg-stone-800/70 border border-[#EADBCE] dark:border-stone-700 p-3.5 space-y-2 mb-4 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#6D5D52] dark:text-stone-400">
                  {isVi ? 'Sản phẩm:' : 'Item:'}
                </span>
                <span className="font-semibold text-right line-clamp-1">{item.title}</span>
              </div>
              {item.color && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#6D5D52] dark:text-stone-400">
                    {isVi ? 'Màu sắc:' : 'Color:'}
                  </span>
                  <span className="font-medium">{item.color}</span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-[#6D5D52] dark:text-stone-400">
                  {isVi ? 'Số lượng:' : 'Quantity:'}
                </span>
                <span className="font-semibold tabular-nums">x{quantity}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#6D5D52] dark:text-stone-400">
                  Location:
                </span>
                <span className="font-medium text-right max-w-[65%] break-words">
                  {fixedLocation}
                </span>
              </div>
              <div className="pt-2 border-t border-[#EADBCE] dark:border-stone-700 flex justify-between items-center">
                <span className="font-semibold">{isVi ? 'Tổng tiền hàng:' : 'Item Subtotal:'}</span>
                <span className="text-base font-extrabold text-[#C46A28] dark:text-[#F5A764] tabular-nums">
                  {totalOrderPrice === 0
                    ? '0 VND (Miễn phí)'
                    : `${totalOrderPrice.toLocaleString('vi-VN')} ₫`}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 mb-3 leading-relaxed">
              {isVi
                ? 'Hình thức giao nhận (gặp trực tiếp hay đặt ship ngoài) và điểm hẹn cuối cùng sẽ do người bán chọn & cập nhật trên đơn sau khi hai bên chốt qua chat.'
                : 'Delivery method (direct meetup or external shipper) and final location will be confirmed on the order by the seller after chatting.'}
            </p>

            <div className="mb-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-3 text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
              <p className="font-bold mb-0.5">
                {isVi
                  ? 'Thanh toán khi đồng kiểm & nhận hàng (COD / VietQR)'
                  : 'Pay on Inspection & Delivery (COD / VietQR)'}
              </p>
              <p className="text-[11px] opacity-90">
                {isVi
                  ? 'Sau khi kiểm tra hàng đạt yêu cầu, bạn có thể trả tiền mặt hoặc quét mã VietQR trên đơn để chuyển khoản trực tiếp cho người bán và chụp ảnh bill gửi xác nhận.'
                  : 'After inspecting the item, pay cash or scan the order VietQR to transfer directly to the seller and upload your transfer receipt.'}
              </p>
            </div>

            {buyError && (
              <div className="mb-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 p-3 text-xs text-rose-700 dark:text-rose-300">
                {buyError}
              </div>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setIsBuyNowOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 text-xs font-semibold hover:bg-stone-50 dark:hover:bg-stone-800 cursor-pointer"
              >
                {isVi ? 'Hủy' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isSubmittingBuy}
                onClick={() => void handleConfirmPurchase()}
                className="flex-1 py-2.5 rounded-xl bg-[#C46A28] hover:bg-[#A65A24] text-white dark:bg-[#F5A764] dark:hover:bg-[#E89650] dark:text-stone-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isSubmittingBuy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{isVi ? 'Xác nhận mua ngay' : 'Place Order'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center justify-between gap-3 mb-5">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#6D5D52] dark:text-stone-300 hover:text-[#C46A28] dark:hover:text-[#F5A764] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isVi ? 'Quay lại trang chủ' : 'Back to Storefront'}</span>
          </Link>

          {item?.category && (
            <span className="text-xs px-3 py-1 rounded-full bg-[#FAF7F2] dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-800 text-[#6D5D52] dark:text-stone-300">
              {item.category.name}
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="bg-white dark:bg-stone-900 rounded-3xl border border-[#EADBCE] dark:border-stone-800 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 animate-pulse">
            <div className="lg:col-span-5 aspect-square rounded-2xl bg-stone-200 dark:bg-stone-800" />
            <div className="lg:col-span-7 space-y-4">
              <div className="h-7 w-3/4 rounded-lg bg-stone-200 dark:bg-stone-800" />
              <div className="h-5 w-1/3 rounded-lg bg-stone-200 dark:bg-stone-800" />
              <div className="h-20 rounded-2xl bg-stone-200 dark:bg-stone-800" />
              <div className="h-12 w-full rounded-xl bg-stone-200 dark:bg-stone-800" />
            </div>
          </div>
        ) : fetchError || !item ? (
          <div className="bg-white dark:bg-stone-900 rounded-3xl border border-[#EADBCE] dark:border-stone-800 p-12 text-center">
            <p className="text-base font-bold mb-2">
              {fetchError || (isVi ? 'Không tìm thấy sản phẩm' : 'Product not found')}
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-2 mt-3 px-5 py-2.5 rounded-xl bg-[#C46A28] text-white dark:bg-[#F5A764] dark:text-stone-950 text-xs font-bold"
            >
              {isVi ? 'Về trang chủ' : 'Go Home'}
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Main Product Card */}
            <section className="bg-white dark:bg-stone-900 rounded-3xl border border-[#EADBCE] dark:border-stone-800 p-4 sm:p-7 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-7">
              {/* Left: Image Gallery */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                <div className="relative w-full aspect-square rounded-2xl overflow-hidden bg-[#FAF7F2] dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeImage.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />

                  <span
                    className={`absolute top-3 left-3 px-3 py-1 rounded-lg text-xs font-semibold text-white shadow-xs ${
                      item.condition <= 2 ? 'bg-emerald-700/95' : 'bg-[#855A3C]'
                    }`}
                  >
                    {item.conditionName}
                  </span>

                  <span className="absolute top-3 right-3 font-mono text-xs font-bold text-[#7D5435] dark:text-[#E5C9A8] bg-white/95 dark:bg-stone-900/95 border border-[#EADBCE] dark:border-stone-700 px-2.5 py-1 rounded-lg">
                    {formatItemCodeDisplay(item.itemCode)}
                  </span>

                  {images.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedImageIdx((prev) => (prev - 1 + images.length) % images.length)
                        }
                        aria-label={isVi ? 'Ảnh trước' : 'Previous photo'}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 dark:bg-stone-900/90 text-[#2A211B] dark:text-stone-100 shadow-md flex items-center justify-center hover:bg-white cursor-pointer"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedImageIdx((prev) => (prev + 1) % images.length)}
                        aria-label={isVi ? 'Ảnh tiếp theo' : 'Next photo'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 dark:bg-stone-900/90 text-[#2A211B] dark:text-stone-100 shadow-md flex items-center justify-center hover:bg-white cursor-pointer"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}
                </div>

                {/* Thumbnail strip */}
                {images.length > 1 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {images.map((img, idx) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => setSelectedImageIdx(idx)}
                        aria-label={`${isVi ? 'Chọn ảnh' : 'Select photo'} ${idx + 1}`}
                        className={`w-16 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition cursor-pointer ${
                          idx === selectedImageIdx
                            ? 'border-[#C46A28] dark:border-[#F5A764]'
                            : 'border-[#EADBCE] dark:border-stone-700 opacity-75 hover:opacity-100'
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.imageUrl}
                          alt={`${item.title} ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Right: Details + Actions */}
              <div className="lg:col-span-7 flex flex-col gap-5">
                {/* Title + Rating */}
                <div>
                  <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#2A211B] dark:text-stone-100 leading-snug">
                    {item.title}
                  </h1>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm">
                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center gap-0.5" aria-hidden="true">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-4 h-4 ${
                              star <= displayStars
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-stone-300 dark:text-stone-700'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="font-bold text-[#2A211B] dark:text-stone-100 tabular-nums">
                        {ratingAvg !== null ? ratingAvg.toFixed(1) : '0.0'}
                      </span>
                      <span className="text-[#6D5D52] dark:text-stone-400">
                        ({ratingCount} {isVi ? 'đánh giá' : 'reviews'})
                      </span>
                    </div>

                    <span className="text-stone-300 dark:text-stone-700">|</span>

                    <Link
                      href={`/sellers/${item.seller.id}`}
                      className="inline-flex items-center gap-1.5 text-[#6D5D52] dark:text-stone-300 hover:text-[#C46A28] dark:hover:text-[#F5A764] transition group"
                    >
                      <Store className="w-4 h-4 text-[#C46A28] dark:text-[#F5A764]" />
                      <span className="font-semibold underline decoration-[#EADBCE] group-hover:decoration-[#C46A28]">
                        {item.seller.fullName}
                      </span>
                      {item.seller.schoolName && (
                        <span className="text-xs text-[#6D5D52] dark:text-stone-400">
                          • {item.seller.schoolName}
                        </span>
                      )}
                    </Link>
                  </div>
                </div>

                {/* Single Original Price (NO discount) */}
                <div className="rounded-2xl bg-[#FAF7F2] dark:bg-stone-800/70 border border-[#EADBCE] dark:border-stone-700 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-[#6D5D52] dark:text-stone-400 mb-0.5">
                      {isVi ? 'Giá sản phẩm' : 'Price'}
                    </p>
                    <p className="text-3xl sm:text-4xl font-extrabold text-[#C46A28] dark:text-[#F5A764] tabular-nums">
                      {item.price === 0
                        ? isVi
                          ? 'Miễn phí (0 ₫)'
                          : 'Free (0 VND)'
                        : `${item.price.toLocaleString('vi-VN')} ₫`}
                    </p>
                  </div>

                  {item.isExchangeEnabled && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-stone-900 border border-[#EADBCE] dark:border-stone-700 text-xs font-semibold text-[#2A211B] dark:text-stone-200">
                      <Repeat className="w-3.5 h-3.5 text-[#C46A28] dark:text-[#F5A764]" />
                      {isVi ? 'Hỗ trợ trao đổi đồ' : 'Exchange Available'}
                    </span>
                  )}
                </div>

                {/* Structured Attributes Grid (Lazada-inspired) */}
                <div className="space-y-4 text-sm">
                  {/* Fixed Location provided by Seller */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <span className="sm:col-span-3 text-xs font-semibold text-[#6D5D52] dark:text-stone-400">
                      Location:
                    </span>
                    <div className="sm:col-span-9 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-[#C46A28] dark:text-[#F5A764] shrink-0" />
                      <a
                        href={mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-medium underline underline-offset-2 text-[#A65A24] hover:text-[#844519] dark:text-[#F5A764] dark:hover:text-[#FBD6B0] break-words"
                      >
                        {fixedLocation}
                      </a>
                    </div>
                  </div>

                  {/* Color */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <span className="sm:col-span-3 text-xs font-semibold text-[#6D5D52] dark:text-stone-400">
                      {isVi ? 'Màu sắc:' : 'Color:'}
                    </span>
                    <div className="sm:col-span-9 flex items-center gap-2">
                      <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border border-[#C46A28] dark:border-[#F5A764] bg-[#FAF7F2] dark:bg-stone-800 text-xs font-semibold text-[#2A211B] dark:text-stone-100">
                        <Palette className="w-3.5 h-3.5 text-[#C46A28] dark:text-[#F5A764]" />
                        {item.color?.trim() || (isVi ? 'Tiêu chuẩn / Ngẫu nhiên' : 'Standard')}
                      </span>
                    </div>
                  </div>

                  {/* Quantity Stepper + Stock */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <span className="sm:col-span-3 text-xs font-semibold text-[#6D5D52] dark:text-stone-400">
                      {isVi ? 'Số lượng:' : 'Quantity:'}
                    </span>
                    <div className="sm:col-span-9 flex flex-wrap items-center gap-3">
                      <div className="inline-flex items-center rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-900 overflow-hidden">
                        <button
                          type="button"
                          disabled={quantity <= 1 || isSoldOrUnavailable}
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          aria-label={isVi ? 'Giảm số lượng' : 'Decrease quantity'}
                          className="w-9 h-9 flex items-center justify-center hover:bg-[#FAF7F2] dark:hover:bg-stone-800 disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={Math.max(1, maxStock)}
                          disabled={isSoldOrUnavailable}
                          value={quantity}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            if (Number.isNaN(val)) return;
                            setQuantity(Math.max(1, Math.min(Math.max(1, maxStock), val)));
                          }}
                          aria-label={isVi ? 'Số lượng đặt mua' : 'Purchase quantity'}
                          className="w-12 h-9 text-center text-sm font-bold tabular-nums bg-transparent focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={quantity >= maxStock || isSoldOrUnavailable}
                          onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                          aria-label={isVi ? 'Tăng số lượng' : 'Increase quantity'}
                          className="w-9 h-9 flex items-center justify-center hover:bg-[#FAF7F2] dark:hover:bg-stone-800 disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>

                      <span className="text-xs text-[#6D5D52] dark:text-stone-400">
                        {hasPendingRefund && item?.status === 1
                          ? isVi
                            ? 'Tạm khóa (Đang chờ hoàn tiền cho đơn cũ)'
                            : 'Locked (Pending Refund)'
                          : isReserved
                            ? isVi
                              ? 'Đang giao dịch (Đã có người đặt mua)'
                              : 'In Transaction (Reserved)'
                            : isSoldOrUnavailable
                              ? isVi
                                ? 'Đã hết hàng / Ngừng bán'
                                : 'Out of stock / Unavailable'
                              : pendingStock > 0
                                ? isVi
                                  ? `Còn ${maxStock} sản phẩm khả dụng (${pendingStock} đang giao dịch)`
                                  : `${maxStock} available (${pendingStock} in transaction)`
                                : isVi
                                  ? `${maxStock} sản phẩm có sẵn`
                                  : `${maxStock} available`}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Row: Owner Controls OR Buyer Actions */}
                {isOwner ? (
                  <div className="pt-2 space-y-3">
                    {item.status === 5 && (
                      <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 text-xs text-amber-900 dark:text-amber-200">
                        <p className="font-bold">
                          {isVi ? '⏳ Tin đăng đang chờ Moderator duyệt' : '⏳ Pending Moderator Approval'}
                        </p>
                        <p className="mt-1 opacity-90">
                          {isVi
                            ? 'Sản phẩm hiện chỉ mình bạn xem được. Sau khi Moderator kiểm tra hợp lệ theo quy định sàn, tin sẽ tự động mở bán công khai.'
                            : 'Only you and Moderators can view this listing until it passes policy review.'}
                        </p>
                      </div>
                    )}

                    {item.status === 6 && (
                      <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-4 text-xs text-rose-900 dark:text-rose-200">
                        <p className="font-bold">
                          {isVi ? '❌ Tin đăng bị từ chối do chưa đạt quy định sàn' : '❌ Listing Rejected by Moderator'}
                        </p>
                        {item.rejectionReason && (
                          <p className="mt-1">
                            <strong>{isVi ? 'Lý do:' : 'Reason:'}</strong> {item.rejectionReason}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="rounded-2xl bg-[#FAF7F2] dark:bg-stone-800/70 border border-[#EADBCE] dark:border-stone-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-[#2A211B] dark:text-stone-100">
                          {isVi ? 'Đây là tin đăng của bạn' : 'This is your listing'}
                        </p>
                        <p className="text-[11px] text-[#6D5D52] dark:text-stone-400 mt-0.5">
                          {isVi
                            ? 'Nếu bạn đăng nhầm thông tin hoặc đã bán xong bên ngoài, bạn có thể gỡ tin bất cứ lúc nào.'
                            : 'If you posted by mistake or already sold it elsewhere, you can remove this listing anytime.'}
                        </p>
                      </div>
                      <Link
                        href="/profile#my-listings"
                        className="text-xs font-bold text-[#C46A28] dark:text-[#F5A764] hover:underline shrink-0"
                      >
                        {isVi ? 'Quản lý tin đăng →' : 'Manage listings →'}
                      </Link>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setIsDeleteConfirmOpen(true);
                        }}
                        className="flex-1 min-w-[180px] min-h-[46px] px-4 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>{isVi ? 'Gỡ tin / Xóa sản phẩm' : 'Remove Listing'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleShare()}
                        aria-label={isVi ? 'Chia sẻ sản phẩm' : 'Share product'}
                        className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition"
                      >
                        {copiedShare ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Share2 className="w-4 h-4 text-[#6D5D52] dark:text-stone-300" />
                        )}
                        <span>{isVi ? 'Chia sẻ' : 'Share'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {isReserved && (
                      <div
                        className={`rounded-2xl p-3.5 text-xs border ${
                          hasPendingRefund
                            ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                            : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                        }`}
                      >
                        <p className="font-bold">
                          {hasPendingRefund
                            ? isVi
                              ? '🔒 Sản phẩm đang tạm khóa để hoàn tiền'
                              : '🔒 Item locked during refund processing'
                            : isVi
                              ? '⏳ Sản phẩm hiện đang trong một giao dịch khác'
                              : '⏳ This item is currently reserved in another order'}
                        </p>
                        <p className="mt-1 opacity-90">
                          {hasPendingRefund
                            ? isVi
                              ? 'Giao dịch trước đó đang xử lý hoàn tiền nên sản phẩm tạm thời chưa thể đặt mua.'
                              : 'A previous transaction is awaiting refund confirmation before relisting.'
                            : isVi
                              ? 'Nếu giao dịch hiện tại bị hủy, sản phẩm sẽ tự động mở bán lại.'
                              : 'If the ongoing transaction is cancelled, this item will become available again.'}
                        </p>
                      </div>
                    )}

                    <div className="pt-2 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={isSoldOrUnavailable}
                        onClick={handleOpenBuyNow}
                        className="flex-1 min-w-[140px] min-h-[46px] px-4 py-3 rounded-xl border-2 border-[#C46A28] text-[#C46A28] hover:bg-[#FAF7F2] dark:border-[#F5A764] dark:text-[#F5A764] dark:hover:bg-stone-800 font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        <span>{isVi ? 'Mua ngay' : 'Buy Now'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSoldOrUnavailable}
                        onClick={handleAddToCart}
                        className="flex-1 min-w-[165px] min-h-[46px] px-4 py-3 rounded-xl bg-[#C46A28] hover:bg-[#A65A24] text-white dark:bg-[#F5A764] dark:hover:bg-[#E89650] dark:text-stone-950 font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <ShoppingCart className="w-4 h-4" />
                        <span>{isVi ? 'Thêm vào giỏ hàng' : 'Add to Cart'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleShare()}
                        aria-label={isVi ? 'Chia sẻ sản phẩm' : 'Share product'}
                        className="min-h-[46px] px-3.5 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 text-xs font-semibold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition"
                      >
                        {copiedShare ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Share2 className="w-4 h-4 text-[#6D5D52] dark:text-stone-300" />
                        )}
                        <span className="text-[11px]">{isVi ? 'Chia sẻ' : 'Share'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isTogglingFav}
                        onClick={() => void handleToggleFavorite()}
                        aria-pressed={isLiked}
                        aria-label={
                          isVi
                            ? isLiked
                              ? 'Bỏ yêu thích'
                              : 'Yêu thích sản phẩm'
                            : isLiked
                              ? 'Remove favorite'
                              : 'Favorite product'
                        }
                        className={`min-h-[46px] px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center justify-center gap-0.5 cursor-pointer transition disabled:opacity-60 ${
                          isLiked
                            ? 'border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-400'
                            : 'border-[#EADBCE] dark:border-stone-700 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 text-[#6D5D52] dark:text-stone-300'
                        }`}
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            isLiked ? 'fill-rose-500 text-rose-500' : ''
                          }`}
                        />
                        <span className="text-[11px] tabular-nums">
                          {isVi ? 'Thích' : 'Like'} ({favCount})
                        </span>
                      </button>
                    </div>

                    {/* Contact / Exchange Modal trigger */}
                    <button
                      type="button"
                      onClick={() => {
                        if (!requireAuth('contact')) return;
                        setIsContactModalOpen(true);
                      }}
                      className="w-full py-3 px-4 rounded-xl bg-[#F3E8DA] hover:bg-[#E7D6C0] dark:bg-stone-800 dark:hover:bg-stone-700 border border-[#DEC9B0] dark:border-stone-700 text-[#3D2B1F] dark:text-stone-100 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>
                        {isVi
                          ? 'Liên hệ / Trao đổi trực tiếp với người bán'
                          : 'Contact / Exchange with Seller'}
                      </span>
                    </button>

                    {/* Report Listing trigger (fake photos, improper approval, scam...) */}
                    <button
                      type="button"
                      onClick={() => {
                        if (!requireAuth('contact')) return;
                        setIsReportModalOpen(true);
                      }}
                      className="w-full py-2 px-3 rounded-xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/40 hover:bg-rose-50 dark:bg-rose-950/20 dark:hover:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>
                        {isVi
                          ? 'Báo cáo sản phẩm (ảnh mạng, duyệt ẩu, lừa đảo...)'
                          : 'Report Listing (stock photos, improper approval, scam...)'}
                      </span>
                    </button>

                    {/* Staff (Admin / Moderator) Direct Takedown */}
                    {canModerateRemove && (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setIsDeleteConfirmOpen(true);
                        }}
                        className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>
                          {isVi
                            ? 'Quản trị: Gỡ sản phẩm khỏi sàn'
                            : 'Staff Action: Remove Listing'}
                        </span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </section>

            {/* Bottom Description & Guarantees */}
            <section className="bg-white dark:bg-stone-900 rounded-3xl border border-[#EADBCE] dark:border-stone-800 p-5 sm:p-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EADBCE] dark:border-stone-800 pb-3">
                <h2 className="font-serif text-lg sm:text-xl font-bold">
                  {isVi ? 'Mô tả chi tiết sản phẩm' : 'Product Description'}
                </h2>
                <div className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {isVi
                      ? 'Giao dịch sinh viên trực tiếp tại trường'
                      : 'Direct campus student trading'}
                  </span>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[#2A211B] dark:text-stone-200 whitespace-pre-wrap">
                {item.description?.trim() ||
                  (isVi
                    ? 'Người bán chưa bổ sung mô tả chi tiết cho sản phẩm này.'
                    : 'No detailed description provided by the seller.')}
              </p>
            </section>

            {/* Seller Reviews */}
            <section className="bg-white dark:bg-stone-900 rounded-3xl border border-[#EADBCE] dark:border-stone-800 p-5 sm:p-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EADBCE] dark:border-stone-800 pb-3">
                <div>
                  <h2 className="font-serif text-lg sm:text-xl font-bold text-[#2A211B] dark:text-stone-100">
                    {isVi
                      ? `Đánh giá về người bán (${Math.max(ratingCount, sellerReviewTotal)})`
                      : `Seller Reviews (${Math.max(ratingCount, sellerReviewTotal)})`}
                  </h2>
                  <p className="text-xs text-[#6D5D52] dark:text-stone-400 mt-0.5">
                    {isVi
                      ? `Tổng hợp nhận xét từ các giao dịch đã hoàn tất của ${item.seller.fullName}`
                      : `Verified post-transaction feedback for ${item.seller.fullName}`}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF7F2] dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 text-xs font-bold">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  <span className="tabular-nums">
                    {ratingAvg !== null ? ratingAvg.toFixed(1) : '0.0'} / 5.0
                  </span>
                </div>
              </div>

              {sellerReviews.length === 0 ? (
                <p className="text-xs sm:text-sm text-[#7A6D63] dark:text-stone-400 py-4 text-center">
                  {isVi
                    ? 'Người bán chưa có đánh giá nào.'
                    : 'No reviews yet for this seller.'}
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {sellerReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-2xl border border-[#EADBCE] dark:border-stone-800 bg-[#FAF7F2]/60 dark:bg-stone-800/50 p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[#2A211B] dark:text-stone-100 truncate">
                            {rev.reviewerName}
                          </p>
                          <p className="text-[11px] text-[#7A6D63] dark:text-stone-400 truncate">
                            {isVi ? 'Sản phẩm:' : 'Item:'} {rev.itemTitle}
                          </p>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${
                                s <= rev.rating
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-stone-300 dark:text-stone-700'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      {rev.comment && (
                        <p className="text-xs text-[#2A211B] dark:text-stone-200 leading-relaxed whitespace-pre-wrap">
                          {rev.comment}
                        </p>
                      )}

                      <p className="text-[10px] text-[#8C7E74] dark:text-stone-400">
                        {new Date(rev.createdAt).toLocaleDateString(isVi ? 'vi-VN' : 'en-US')}
                        {rev.updatedAt
                          ? isVi
                            ? ' • Đã chỉnh sửa'
                            : ' • Edited'
                          : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
