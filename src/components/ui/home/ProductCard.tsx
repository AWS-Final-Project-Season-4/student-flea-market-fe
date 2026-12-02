
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Eye, Heart, MapPin, ShoppingCart, Trash2 } from 'lucide-react';
import { isStaffUser } from '@/types/auth';
import { ProductItem, formatItemCodeDisplay } from '@/types/item';
import { useLanguageStore, DICTIONARY } from '@/lib/language-store';
import { useAuthStore } from '@/lib/auth-store';
import { favoritesApi } from '@/lib/favorites-api';
import { useItemInteractionStore } from '@/lib/item-interaction-store';

interface ProductCardProps {
    product: ProductItem;
    onContact?: (product: ProductItem) => void;
    onAddToCart?: (product: ProductItem) => void;
    onAuthRequired?: (product: ProductItem) => void;
    onDelete?: (product: ProductItem) => void;
}

export const formatCardCondition = (cond: string, lang: 'vi' | 'en') => {
    if (lang === 'en') return cond;
    if (cond === 'Like New') return 'Như mới';
    if (cond.includes('New')) return cond.replace('New', 'Mới');
    return cond;
};

export const formatCardLocation = (loc: string, lang: 'vi' | 'en') => {
    if (lang === 'en') return loc;
    if (loc.startsWith('Dorm Area ')) return loc.replace('Dorm Area ', 'KTX Khu ');
    if (loc === 'Main Campus Gate') return 'Cổng trường chính';
    if (loc === 'Campus Library') return 'Thư viện trường';
    if (loc === 'Student Activity Center') return 'Nhà văn hóa SV';
    return loc;
};

export const ProductCard: React.FC<ProductCardProps> = ({
    product,
    onContact,
    onAddToCart,
    onAuthRequired,
    onDelete,
}) => {
    const [isTogglingFav, setIsTogglingFav] = useState(false);
    const { language } = useLanguageStore();
    const t = DICTIONARY[language];
    const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
    const currentUser = useAuthStore((s) => s.user);
    const currentUserId = currentUser?.id;
    const isStaff = isStaffUser(currentUser);
    const favEntry = useItemInteractionStore((s) => s.favorites[product.id]);
    const setFavorite = useItemInteractionStore((s) => s.setFavorite);

    const isOwner = Boolean(currentUserId && product.sellerId && currentUserId === product.sellerId);
    const availableQty = product.availableQuantity ?? product.quantity ?? 1;
    const isReserved = availableQty <= 0;
    const isLiked = favEntry ? favEntry.isFavorited : Boolean(product.isFavorited);
    const favCount = favEntry ? favEntry.favoriteCount : (product.favoriteCount ?? 0);

    const handleToggleFavorite = async (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (!isAuthenticated) {
            onAuthRequired?.(product);
            return;
        }

        if (isTogglingFav) return;
        const optimisticLiked = !isLiked;
        const optimisticCount = Math.max(0, favCount + (optimisticLiked ? 1 : -1));
        setFavorite(product.id, {
            isFavorited: optimisticLiked,
            favoriteCount: optimisticCount,
        });
        setIsTogglingFav(true);

        try {
            const res = await favoritesApi.toggle(product.id);
            setFavorite(product.id, {
                isFavorited: res.isFavorited,
                favoriteCount: res.favoriteCount,
            });
        } catch {
            setFavorite(product.id, {
                isFavorited: isLiked,
                favoriteCount: favCount,
            });
        } finally {
            setIsTogglingFav(false);
        }
    };

    return (
        <div className="group bg-white dark:bg-stone-900 rounded-2xl border border-slate-100 dark:border-stone-800 p-2.5 sm:p-3 shadow-2xs hover:shadow-lg transition-all duration-300 flex flex-col justify-between">

            {/* Top Media Container */}
            <div>
                <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-slate-100 dark:bg-stone-800 mb-3">

                    {/* Product Thumbnail Link */}
                    <Link
                        href={`/items/${product.id}`}
                        className="block w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C46A28]"
                        aria-label={product.title}
                    >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={product.imageUrl}
                            alt={product.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ease-out"
                            loading="lazy"
                        />
                    </Link>

                    {/* Floating Condition Badge */}
                    <div
                        className={`pointer-events-none absolute top-2 left-2 px-2.5 py-0.5 rounded-lg text-xs font-semibold text-white shadow-xs ${
                            product.conditionVariant === 'orange'
                                ? 'bg-[#855A3C]'
                                : 'bg-emerald-700/95'
                        }`}
                    >
                        {formatCardCondition(product.condition, language)}
                    </div>

                    {isReserved && (
                        <div
                            className={`pointer-events-none absolute bottom-2 left-2 px-2.5 py-1 rounded-lg text-[11px] font-bold shadow-xs backdrop-blur-xs ${
                                product.hasPendingRefund
                                    ? 'bg-rose-600/95 text-white'
                                    : 'bg-amber-600/95 text-white'
                            }`}
                        >
                            {product.hasPendingRefund
                                ? language === 'vi'
                                    ? 'Đang xử lý hoàn tiền'
                                    : 'Refunding Lock'
                                : language === 'vi'
                                    ? 'Đang giao dịch'
                                    : 'In Transaction'}
                        </div>
                    )}

                    {/* Favorite Button */}
                    <button
                        type="button"
                        disabled={isTogglingFav}
                        onClick={handleToggleFavorite}
                        aria-pressed={isLiked}
                        aria-label={
                            language === 'vi'
                                ? (isLiked
                                    ? 'Bỏ khỏi danh sách yêu thích'
                                    : 'Lưu vào danh sách yêu thích')
                                : (isLiked
                                    ? 'Remove from favorites'
                                    : 'Save to favorite list')
                        }
                        className="absolute top-1.5 right-1.5 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full bg-white/90 dark:bg-stone-900/90 backdrop-blur-xs hover:bg-white dark:hover:bg-stone-900 text-slate-600 dark:text-stone-300 hover:text-rose-500 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                    >
                        <Heart
                            aria-hidden="true"
                            className={`w-4 h-4 transition-colors ${
                                isLiked
                                    ? 'fill-rose-500 text-rose-500'
                                    : 'text-slate-600 dark:text-stone-300'
                            }`}
                        />
                    </button>
                </div>

                {/* Product Details */}
                <div className="space-y-1.5">

                    {/* Title */}
                    <Link href={`/items/${product.id}`} className="block">
                        <h3
                            title={product.title}
                            className="font-serif font-bold text-sm sm:text-base text-[#2A211B] dark:text-stone-100 line-clamp-1 group-hover:text-[#7D563A] dark:group-hover:text-[#E5C9A8] transition-colors"
                        >
                            {product.title}
                        </h3>
                    </Link>

                    {/* Price and Item Code */}
                    <div className="flex items-center justify-between gap-2">
                        <div className="text-sm sm:text-base font-extrabold tabular-nums text-[#7D5435] dark:text-[#E5C9A8]">
                            {product.price}
                        </div>

                        {product.itemCode && (
                            <span
                                title={`${language === 'vi' ? 'Mã món đồ' : 'Item Code'}: ${formatItemCodeDisplay(product.itemCode)}`}
                                className="font-mono text-[10px] sm:text-[11px] font-bold text-[#7D5435] dark:text-[#E5C9A8] bg-[#FAF7F2] dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 px-1.5 py-0.5 rounded-md tracking-wider shrink-0"
                            >
                                {formatItemCodeDisplay(product.itemCode)}
                            </span>
                        )}
                    </div>

                    {/* Campus Location */}
                    <div className="flex items-center gap-1 text-[11px] sm:text-xs text-[#6D5D52] dark:text-stone-400 pb-1">
                        <MapPin
                            aria-hidden="true"
                            className="w-3.5 h-3.5 text-[#6D5D52] dark:text-stone-400 shrink-0"
                        />
                        <span className="truncate">
                            {formatCardLocation(product.location, language)}
                        </span>
                    </div>
                </div>
            </div>

            {/* Bottom Action Buttons */}
            <div className="mt-2.5 flex items-center gap-1.5">
                {isOwner && onDelete ? (
                    <>
                        <Link
                            href={`/items/${product.id}`}
                            className="flex-1 min-h-[40px] py-2 px-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE8DD] dark:bg-stone-800 dark:hover:bg-stone-700 text-[#2A211B] dark:text-stone-100 border border-[#EADBCE] dark:border-stone-600 font-semibold text-xs sm:text-sm shadow-2xs transition-all flex items-center justify-center gap-1.5"
                        >
                            <Eye aria-hidden="true" className="w-3.5 h-3.5" />
                            <span>{language === 'vi' ? 'Tin của bạn' : 'Your Listing'}</span>
                        </Link>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onDelete(product);
                            }}
                            title={language === 'vi' ? 'Gỡ tin đăng' : 'Remove listing'}
                            aria-label={language === 'vi' ? 'Gỡ tin đăng' : 'Remove listing'}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900 transition-all active:scale-95 cursor-pointer shrink-0"
                        >
                            <Trash2 aria-hidden="true" className="w-4 h-4" />
                        </button>
                    </>
                ) : (
                    <>
                        {/* Contact Button */}
                        <button
                            type="button"
                            onClick={(e) => {
                                e.preventDefault();
                                onContact?.(product);
                            }}
                            className="flex-1 min-h-[40px] py-1.5 px-2 rounded-xl bg-[#F3E8DA] hover:bg-[#E7D6C0] dark:bg-stone-800 dark:hover:bg-stone-700 active:scale-98 text-[#3D2B1F] dark:text-stone-100 border border-[#DEC9B0] dark:border-stone-600 font-semibold text-[11px] sm:text-xs leading-tight shadow-2xs transition-all text-center cursor-pointer"
                        >
                            {t.productCard.contactBtn}
                        </button>

                        {/* Add to Cart Button */}
                        {onAddToCart && (
                            <button
                                type="button"
                                disabled={isReserved}
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    if (!isReserved) onAddToCart(product);
                                }}
                                title={
                                    isReserved
                                        ? language === 'vi'
                                            ? 'Sản phẩm đang có giao dịch'
                                            : 'Item currently reserved'
                                        : language === 'vi'
                                            ? 'Thêm vào giỏ hàng'
                                            : 'Add to cart'
                                }
                                aria-label={
                                    language === 'vi'
                                        ? 'Thêm vào giỏ hàng'
                                        : 'Add to cart'
                                }
                                className="min-w-[38px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#DFC9AE] hover:bg-[#D2B796] dark:bg-stone-800 dark:hover:bg-stone-700 text-[#3D2B1F] dark:text-stone-100 border border-[#CEB290] dark:border-stone-600 transition-all active:scale-95 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
                            >
                                <ShoppingCart
                                    aria-hidden="true"
                                    className="w-4 h-4"
                                />
                            </button>
                        )}

                        {/* Staff (Admin / Moderator) Takedown Button */}
                        {isStaff && onDelete && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    onDelete(product);
                                }}
                                title={
                                    language === 'vi'
                                        ? 'Gỡ sản phẩm (Admin / Moderator)'
                                        : 'Remove listing (Admin / Moderator)'
                                }
                                aria-label={
                                    language === 'vi'
                                        ? 'Gỡ sản phẩm khỏi sàn'
                                        : 'Remove listing from marketplace'
                                }
                                className="min-w-[38px] min-h-[40px] flex items-center justify-center rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900 transition-all active:scale-95 cursor-pointer shrink-0"
                            >
                                <Trash2 aria-hidden="true" className="w-4 h-4" />
                            </button>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};
