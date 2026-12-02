///////////////////////////////////////////////////////////
//                                                       //
//                   ITEM TYPES & DTOS                   //
//                                                       //
///////////////////////////////////////////////////////////

export interface CategoryDto {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  order: number;
  itemCount: number;
}

export interface ItemSummaryDto {
  id: string;
  title: string;
  slug: string;
  itemCode: string;
  price: number;
  color?: string | null;
  quantity?: number;
  pendingQuantity?: number;
  availableQuantity?: number;
  hasPendingRefund?: boolean;
  condition: number;
  conditionName: string;
  isExchangeEnabled: boolean;
  location: string;
  status: number;
  statusName: string;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  sellerId: string;
  sellerName: string;
  primaryImageUrl?: string | null;
  favoriteCount: number;
  isFavorited: boolean;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface ItemImageDto {
  id: string;
  imageUrl: string;
  isPrimary: boolean;
  order: number;
}

export interface ItemDetailDto {
  id: string;
  title: string;
  slug: string;
  itemCode: string;
  description?: string | null;
  color?: string | null;
  quantity?: number;
  pendingQuantity?: number;
  availableQuantity?: number;
  hasPendingRefund?: boolean;
  price: number;
  condition: number;
  conditionName: string;
  isExchangeEnabled: boolean;
  location: string;
  status: number;
  statusName: string;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  category: CategoryDto;
  seller: {
    id: string;
    fullName: string;
    avatarUrl?: string | null;
    schoolName?: string | null;
    studentCode?: string | null;
    ratingAverage?: number | null;
    ratingCount?: number;
    memberSince: string;
  };
  images: Array<{
    id: string;
    imageUrl: string;
    isPrimary: boolean;
    order: number;
  }>;
  favoriteCount: number;
  isFavorited: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateItemRequestDto {
  title: string;
  categoryId: number;
  description?: string | null;
  color?: string | null;
  quantity?: number;
  pendingQuantity?: number;
  availableQuantity?: number;
  hasPendingRefund?: boolean;
  price: number;
  condition: number; // 1: New, 2: LikeNew, 3: Good, 4: Fair, 5: Poor
  isExchangeEnabled: boolean;
  location: string;
  imageUrls?: string[];
}

export interface ItemSearchQuery {
  keyword?: string;
  categoryIds?: number[];
  categorySlug?: string;
  minPrice?: number;
  maxPrice?: number;
  conditions?: number[];
  statuses?: number[];
  exchangeOnly?: boolean;
  location?: string;
  sellerId?: string;
  sortBy?: 'newest' | 'price_asc' | 'price_desc' | 'most_favorited';
  page?: number;
  pageSize?: number;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

export interface CategoryItem {
  id: string;
  name: string;
  iconName:
    | 'LayoutGrid'
    | 'BookOpen'
    | 'Laptop'
    | 'Home'
    | 'Shirt'
    | 'Lipstick'
    | 'Clover'
    | 'PenTool'
    | 'Utensils'
    | 'Wrench'
    | 'Dumbbell'
    | 'Music';
}

export interface ProductItem {
  id: string;
  itemCode: string;
  sellerId?: string;
  title: string;
  price: string;
  condition: string;
  conditionVariant: 'emerald' | 'orange';
  location: string;
  imageUrl: string;
  category: string;
  color?: string | null;
  quantity?: number;
  pendingQuantity?: number;
  availableQuantity?: number;
  hasPendingRefund?: boolean;
  favoriteCount?: number;
  isFavorited?: boolean;
}

export const CATEGORIES: CategoryItem[] = [
  { id: 'all', name: 'All', iconName: 'LayoutGrid' },
  { id: 'books', name: 'Books & Textbooks', iconName: 'BookOpen' },
  { id: 'electronics', name: 'Electronics', iconName: 'Laptop' },
  { id: 'dorm-living', name: 'Dorm & Living', iconName: 'Home' },
  { id: 'fashion', name: 'Fashion', iconName: 'Shirt' },
  { id: 'sports-supplements', name: 'Sports & Supplements', iconName: 'Dumbbell' },
  { id: 'beauty-health', name: 'Beauty & Health', iconName: 'Lipstick' },
  { id: 'stationery-study', name: 'Stationery & Study', iconName: 'PenTool' },
  { id: 'food-drinks', name: 'Food & Drinks', iconName: 'Utensils' },
];

export const formatItemCodeDisplay = (code?: string): string => {
  if (!code) return '';
  const clean = code.trim().toUpperCase().replace('-', '');
  if (clean.length === 8) {
    return `${clean.slice(0, 2)}-${clean.slice(2)}`;
  }
  return clean;
};

export const mapItemSummaryToProduct = (
  item: ItemSummaryDto,
  overrides?: Partial<ProductItem>
): ProductItem => ({
  id: item.id,
  itemCode: item.itemCode,
  sellerId: item.sellerId,
  title: item.title,
  price: item.price === 0 ? '0 VND (Free)' : `${item.price.toLocaleString('vi-VN')} VND`,
  condition: item.conditionName || (item.condition <= 2 ? 'Like New' : 'Good'),
  conditionVariant: item.condition <= 2 ? 'emerald' : 'orange',
  location: item.location,
  imageUrl:
    item.primaryImageUrl ||
    'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=500&auto=format&fit=crop&q=80',
  category: item.categorySlug,
  color: item.color,
  quantity: item.quantity,
  pendingQuantity: item.pendingQuantity,
  availableQuantity: item.availableQuantity,
  hasPendingRefund: item.hasPendingRefund,
  favoriteCount: item.favoriteCount,
  isFavorited: item.isFavorited,
  ...overrides,
});

