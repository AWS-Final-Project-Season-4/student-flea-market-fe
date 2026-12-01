'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Camera,
  CheckCircle2,
  FileText,
  GraduationCap,
  IdCard,
  ImagePlus,
  MapPin,
  Phone,
  Save,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ALLOWED_IMAGE_TYPES, removeAvatar, removeCover } from '@/lib/media-api';
import { profileApi } from '@/lib/profile-api';
import { useAuthStore } from '@/lib/auth-store';
import type { UserDto } from '@/types/auth';
import { ProfileImageCropModal } from './ProfileImageCropModal';
import {
  translateProfileServerMessage,
  uploadCroppedProfileImage,
  validateProfileSourceFile,
} from './profile-helpers';

const PHONE_REGEX = /^\+?[0-9]{9,15}$/;

interface EditProfileModalProps {
  user: UserDto;
  language: 'vi' | 'en';
  onClose: () => void;
  onUpdated: (updated: UserDto) => void;
  onMediaUpdated?: (updated: UserDto) => void;
}

export function EditProfileModal({
  user,
  language,
  onClose,
  onUpdated,
  onMediaUpdated,
}: EditProfileModalProps) {
  const isVi = language === 'vi';
  const setUser = useAuthStore((s) => s.setUser);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatarUrl ?? null);
  const [coverUrl, setCoverUrl] = useState<string | null>(user.coverUrl ?? null);
  const [cropDraft, setCropDraft] = useState<{ file: File; kind: 'avatar' | 'cover' } | null>(null);
  const [uploadingKind, setUploadingKind] = useState<'avatar' | 'cover' | null>(null);
  const [mediaStatus, setMediaStatus] = useState<string | null>(null);

  const [fullName, setFullName] = useState(user.fullName || '');
  const [bio, setBio] = useState(user.bio || '');
  const [phoneNumber, setPhoneNumber] = useState(user.phoneNumber || '');
  const [schoolName, setSchoolName] = useState(user.schoolName || '');
  const [studentCode, setStudentCode] = useState(user.studentCode || '');
  const [commonArea, setCommonArea] = useState(user.commonArea || '');
  const [dormitory, setDormitory] = useState(user.dormitory || '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isBusy = isSaving || uploadingKind !== null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy && !cropDraft) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isBusy, cropDraft, onClose]);

  const handleSelectImageForCrop = (file: File, kind: 'avatar' | 'cover') => {
    setError(null);
    setMediaStatus(null);
    const validationErr = validateProfileSourceFile(file, language);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setCropDraft({ file, kind });
  };

  const handleConfirmCroppedUpload = async (croppedFile: File, kind: 'avatar' | 'cover') => {
    setError(null);
    setMediaStatus(null);
    setUploadingKind(kind);
    try {
      const updated = await uploadCroppedProfileImage(croppedFile, kind, language);
      setAvatarUrl(updated.avatarUrl ?? null);
      setCoverUrl(updated.coverUrl ?? null);
      setUser(updated);
      onMediaUpdated?.(updated);
      setCropDraft(null);
      setMediaStatus(
        kind === 'avatar'
          ? isVi
            ? 'Đã cập nhật ảnh đại diện.'
            : 'Avatar updated.'
          : isVi
            ? 'Đã cập nhật ảnh bìa.'
            : 'Cover photo updated.'
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : isVi
            ? 'Không thể tải ảnh lên. Vui lòng thử lại.'
            : 'Unable to upload image.';
      setError(msg);
      throw err instanceof Error ? err : new Error(msg);
    } finally {
      setUploadingKind(null);
    }
  };

  const handleRemoveImage = async (kind: 'avatar' | 'cover') => {
    if (isBusy) return;
    setError(null);
    setMediaStatus(null);
    setUploadingKind(kind);
    try {
      const updated = kind === 'avatar' ? await removeAvatar() : await removeCover();
      setAvatarUrl(updated.avatarUrl ?? null);
      setCoverUrl(updated.coverUrl ?? null);
      setUser(updated);
      onMediaUpdated?.(updated);
      setMediaStatus(
        kind === 'avatar'
          ? isVi
            ? 'Đã gỡ ảnh đại diện.'
            : 'Avatar removed.'
          : isVi
            ? 'Đã gỡ ảnh bìa.'
            : 'Cover photo removed.'
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : isVi
            ? 'Không thể gỡ ảnh.'
            : 'Unable to remove image.'
      );
    } finally {
      setUploadingKind(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmedName = fullName.trim();
    const trimmedBio = bio.trim();
    const trimmedPhone = phoneNumber.trim();
    const trimmedSchool = schoolName.trim();
    const trimmedCode = studentCode.trim();
    const trimmedArea = commonArea.trim();
    const trimmedDorm = dormitory.trim();

    if (trimmedName.length < 2) {
      setError(
        isVi
          ? 'Họ và tên bắt buộc và phải có ít nhất 2 ký tự.'
          : 'Full name is required and must be at least 2 characters.'
      );
      return;
    }

    if (!trimmedPhone || !PHONE_REGEX.test(trimmedPhone)) {
      setError(
        isVi
          ? 'Số điện thoại (Zalo) không hợp lệ (9–15 chữ số).'
          : 'Invalid Zalo phone number (9–15 digits).'
      );
      return;
    }

    if (!trimmedSchool) {
      setError(isVi ? 'Vui lòng nhập tên trường học.' : 'University / School name is required.');
      return;
    }

    if (!trimmedCode) {
      setError(isVi ? 'Vui lòng nhập Mã số sinh viên.' : 'Student ID is required.');
      return;
    }

    setIsSaving(true);
    try {
      const updated = await profileApi.updateProfile({
        fullName: trimmedName,
        bio: trimmedBio,
        phoneNumber: trimmedPhone,
        schoolName: trimmedSchool,
        studentCode: trimmedCode,
        commonArea: trimmedArea,
        dormitory: trimmedDorm,
      });
      setUser(updated);
      onUpdated(updated);
      onClose();
    } catch (err: unknown) {
      const raw =
        err instanceof Error
          ? err.message
          : isVi
            ? 'Không thể cập nhật hồ sơ.'
            : 'Unable to update profile.';
      setError(translateProfileServerMessage(raw, language));
    } finally {
      setIsSaving(false);
    }
  };

  const avatarInitial = (fullName || user.fullName || 'S').charAt(0).toUpperCase();

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget && !isBusy && !cropDraft) onClose();
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-profile-modal-title"
          className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-3xl border border-[#EADBCE] dark:border-stone-800 bg-white dark:bg-stone-900 shadow-2xl"
        >
          <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-[#FCF9F4] dark:bg-stone-900 border-b border-[#EADBCE] dark:border-stone-800">
            <div>
              <h2
                id="edit-profile-modal-title"
                className="font-serif text-xl font-bold text-[#2A211B] dark:text-stone-100"
              >
                {isVi ? 'Chỉnh sửa hồ sơ cá nhân' : 'Edit Profile'}
              </h2>
              <p className="text-xs text-[#6D5D52] dark:text-stone-400 mt-0.5">
                {isVi
                  ? 'Tùy chỉnh ảnh đại diện, ảnh bìa, giới thiệu bản thân và khu vực giao dịch.'
                  : 'Customize your avatar, cover photo, bio, and meetup location.'}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              aria-label={isVi ? 'Đóng' : 'Close'}
              className="w-9 h-9 rounded-full flex items-center justify-center border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-800 text-[#6D5D52] dark:text-stone-300 hover:bg-[#FAF7F2] dark:hover:bg-stone-700 transition cursor-pointer disabled:opacity-50"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700 dark:text-rose-300"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {mediaStatus && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/50 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-700 dark:text-emerald-300"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{mediaStatus}</span>
              </div>
            )}

            {/* Cover + Circular Avatar Customizer */}
            <div className="rounded-2xl border border-[#EFE8DD] dark:border-stone-800 bg-[#FBF8F3]/70 dark:bg-stone-800/40 overflow-hidden">
              <input
                ref={coverInputRef}
                type="file"
                accept={ALLOWED_IMAGE_TYPES.join(',')}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleSelectImageForCrop(f, 'cover');
                  e.target.value = '';
                }}
              />
              <input
                ref={avatarInputRef}
                type="file"
                accept={ALLOWED_IMAGE_TYPES.join(',')}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleSelectImageForCrop(f, 'avatar');
                  e.target.value = '';
                }}
              />

              {/* Cover Preview */}
              <div className="relative h-28 sm:h-32 bg-gradient-to-br from-[#F9E3C8] via-[#F2BE8A] to-[#C87434] dark:from-stone-800 dark:via-[#5E381B] dark:to-[#8C4D1E] overflow-hidden">
                {coverUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={coverUrl}
                    alt={isVi ? 'Ảnh bìa hiện tại' : 'Current cover photo'}
                    className="block w-full h-full object-cover object-center"
                  />
                )}
                <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/35 to-transparent pointer-events-none" />
                <div className="absolute right-3 bottom-3 flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => coverInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-stone-900/90 hover:bg-white dark:hover:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 text-xs font-bold text-[#2A211B] dark:text-stone-100 shadow-sm transition cursor-pointer disabled:opacity-50"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#C46A28] dark:text-[#F5A764]" />
                    <span>
                      {uploadingKind === 'cover'
                        ? isVi
                          ? 'Đang xử lý...'
                          : 'Processing...'
                        : coverUrl
                          ? isVi
                            ? 'Đổi ảnh bìa'
                            : 'Change cover'
                          : isVi
                            ? 'Thêm ảnh bìa'
                            : 'Add cover'}
                    </span>
                  </button>
                  {coverUrl && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRemoveImage('cover')}
                      aria-label={isVi ? 'Gỡ ảnh bìa' : 'Remove cover'}
                      className="p-1.5 rounded-xl bg-white/95 dark:bg-stone-900/90 hover:bg-rose-50 dark:hover:bg-rose-950/60 border border-[#EADBCE] dark:border-stone-700 text-rose-600 dark:text-rose-400 shadow-sm transition cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Overlapping Circular Avatar Preview */}
              <div className="px-4 pb-3.5 pt-2 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="relative -mt-10 shrink-0">
                    <div className="w-20 h-20 rounded-full ring-4 ring-white dark:ring-stone-900 bg-gradient-to-br from-[#E89650] to-[#C46A28] text-white text-2xl font-bold shadow-md overflow-hidden">
                      {avatarUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={avatarUrl}
                          alt={fullName || user.fullName}
                          className="block w-full h-full object-cover object-center"
                        />
                      ) : (
                        <span className="w-full h-full flex items-center justify-center">
                          {avatarInitial}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => avatarInputRef.current?.click()}
                      aria-label={isVi ? 'Đổi ảnh đại diện' : 'Change avatar'}
                      className="absolute right-0 bottom-0 w-7 h-7 rounded-full bg-white dark:bg-stone-800 border border-[#EADBCE] dark:border-stone-700 shadow flex items-center justify-center text-[#C46A28] dark:text-[#F5A764] hover:bg-[#FAF7F2] dark:hover:bg-stone-700 transition cursor-pointer disabled:opacity-50"
                    >
                      <Camera className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div>
                    <p className="text-xs font-bold text-[#2A211B] dark:text-stone-100">
                      {isVi ? 'Ảnh đại diện & Ảnh bìa' : 'Profile Picture & Cover'}
                    </p>
                    <p className="text-[11px] text-[#6D5D52] dark:text-stone-400">
                      {isVi
                        ? 'Chọn ảnh để kéo canh tròn vừa khít avatar hoặc kéo lên xuống cho ảnh bìa.'
                        : 'Pick a photo to zoom/pan into the circle or drag cover up/down.'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => avatarInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 text-xs font-semibold text-[#2A211B] dark:text-stone-200 transition cursor-pointer disabled:opacity-50"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-[#C46A28] dark:text-[#F5A764]" />
                    <span>
                      {uploadingKind === 'avatar'
                        ? isVi
                          ? 'Đang lưu...'
                          : 'Saving...'
                        : isVi
                          ? 'Đổi ảnh đại diện'
                          : 'Change avatar'}
                    </span>
                  </button>
                  {avatarUrl && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRemoveImage('avatar')}
                      aria-label={isVi ? 'Gỡ ảnh đại diện' : 'Remove avatar'}
                      className="p-1.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-rose-50 dark:hover:bg-rose-950/60 text-rose-600 dark:text-rose-400 transition cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>

          {/* Bio */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-[#2A211B] dark:text-stone-200 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-[#C46A28] dark:text-[#F5A764]" />
                <span>{isVi ? 'Giới thiệu ngắn' : 'Bio'}</span>
              </label>
              <span className="text-[11px] text-[#75675C] dark:text-stone-400 tabular-nums">
                {bio.length}/500
              </span>
            </div>
            <textarea
              rows={3}
              maxLength={500}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={
                isVi
                  ? 'Ví dụ: Sinh viên K18 chuyên pass lại giáo trình, đồ gia dụng và phụ kiện công nghệ tại KTX Khu B...'
                  : 'Tell fellow students what items you usually sell or exchange...'
              }
              className="w-full px-3.5 py-2.5 rounded-2xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800/80 text-sm text-[#2A211B] dark:text-stone-100 placeholder:text-[#75675C] focus:outline-none focus:ring-2 focus:ring-[#F5A764] transition resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Full Name */}
            <div>
              <label className="block text-xs font-bold text-[#2A211B] dark:text-stone-200 mb-1.5">
                {isVi ? 'Họ và tên' : 'Full Name'} <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-[#9B8E83] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  maxLength={150}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800/80 text-sm text-[#2A211B] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#F5A764] transition"
                />
              </div>
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-bold text-[#2A211B] dark:text-stone-200 mb-1.5">
                {isVi ? 'Số điện thoại (Zalo)' : 'Phone (Zalo)'}{' '}
                <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#9B8E83] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="tel"
                  required
                  maxLength={16}
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="0901234567"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800/80 text-sm text-[#2A211B] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#F5A764] transition"
                />
              </div>
            </div>

            {/* School */}
            <div>
              <label className="block text-xs font-bold text-[#2A211B] dark:text-stone-200 mb-1.5">
                {isVi ? 'Trường đại học / Cao đẳng' : 'University / School'}{' '}
                <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <GraduationCap className="w-4 h-4 text-[#9B8E83] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800/80 text-sm text-[#2A211B] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#F5A764] transition"
                />
              </div>
            </div>

            {/* Student Code */}
            <div>
              <label className="block text-xs font-bold text-[#2A211B] dark:text-stone-200 mb-1.5">
                {isVi ? 'Mã số sinh viên (MSSV)' : 'Student ID'}{' '}
                <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <IdCard className="w-4 h-4 text-[#9B8E83] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800/80 text-sm text-[#2A211B] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#F5A764] transition"
                />
              </div>
            </div>

            {/* Common Area */}
            <div>
              <label className="block text-xs font-bold text-[#2A211B] dark:text-stone-200 mb-1.5">
                {isVi ? 'Khu vực giao dịch (tùy chọn)' : 'Meetup Area (optional)'}
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#9B8E83] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  maxLength={200}
                  value={commonArea}
                  onChange={(e) => setCommonArea(e.target.value)}
                  placeholder={isVi ? 'VD: Làng Đại học, Thủ Đức' : 'e.g., Campus Gate A'}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800/80 text-sm text-[#2A211B] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#F5A764] transition"
                />
              </div>
            </div>

            {/* Dormitory */}
            <div>
              <label className="block text-xs font-bold text-[#2A211B] dark:text-stone-200 mb-1.5">
                {isVi ? 'Ký túc xá (tùy chọn)' : 'Dormitory (optional)'}
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-[#9B8E83] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  maxLength={200}
                  value={dormitory}
                  onChange={(e) => setDormitory(e.target.value)}
                  placeholder={isVi ? 'VD: KTX Khu B - Tòa BA2' : 'e.g., Dorm B - Block 2'}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 bg-[#FAF7F2]/60 dark:bg-stone-800/80 text-sm text-[#2A211B] dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-[#F5A764] transition"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-[#EFE8DD] dark:border-stone-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="px-4 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 text-xs sm:text-sm font-semibold text-[#6D5D52] dark:text-stone-300 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 transition cursor-pointer disabled:opacity-50"
            >
              {isVi ? 'Hủy' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isBusy}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C46A28] hover:bg-[#B05B1E] dark:bg-[#F5A764] dark:hover:bg-[#E89650] text-white dark:text-stone-950 text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? (isVi ? 'Đang lưu...' : 'Saving...') : isVi ? 'Lưu thay đổi' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>

      {cropDraft && (
        <ProfileImageCropModal
          key={`${cropDraft.kind}-${cropDraft.file.name}-${cropDraft.file.lastModified}`}
          file={cropDraft.file}
          mode={cropDraft.kind}
          language={language}
          isUploading={uploadingKind === cropDraft.kind}
          onCancel={() => {
            if (!uploadingKind) setCropDraft(null);
          }}
          onConfirm={(croppedFile) => handleConfirmCroppedUpload(croppedFile, cropDraft.kind)}
        />
      )}
    </>
  );
}
