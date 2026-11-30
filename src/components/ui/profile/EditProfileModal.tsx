'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  FileText,
  GraduationCap,
  IdCard,
  MapPin,
  Phone,
  Save,
  User as UserIcon,
  X,
} from 'lucide-react';
import { profileApi } from '@/lib/profile-api';
import { useAuthStore } from '@/lib/auth-store';
import type { UserDto } from '@/types/auth';
import { translateProfileServerMessage } from './profile-helpers';

const PHONE_REGEX = /^\+?[0-9]{9,15}$/;

interface EditProfileModalProps {
  user: UserDto;
  language: 'vi' | 'en';
  onClose: () => void;
  onUpdated: (updated: UserDto) => void;
}

export function EditProfileModal({ user, language, onClose, onUpdated }: EditProfileModalProps) {
  const isVi = language === 'vi';
  const setUser = useAuthStore((s) => s.setUser);

  const [fullName, setFullName] = useState(user.fullName || '');
  const [bio, setBio] = useState(user.bio || '');
  const [phoneNumber, setPhoneNumber] = useState(user.phoneNumber || '');
  const [schoolName, setSchoolName] = useState(user.schoolName || '');
  const [studentCode, setStudentCode] = useState(user.studentCode || '');
  const [commonArea, setCommonArea] = useState(user.commonArea || '');
  const [dormitory, setDormitory] = useState(user.dormitory || '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSaving, onClose]);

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

    if (!trimmedArea) {
      setError(isVi ? 'Vui lòng nhập Khu vực giao dịch chính.' : 'Meetup area is required.');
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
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
                ? 'Cập nhật giới thiệu bản thân, thông tin sinh viên và khu vực giao dịch.'
                : 'Update your bio, campus verification info, and meetup location.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label={isVi ? 'Đóng' : 'Close'}
            className="w-9 h-9 rounded-full flex items-center justify-center border border-[#EADBCE] dark:border-stone-700 bg-white dark:bg-stone-800 text-[#6D5D52] dark:text-stone-300 hover:bg-[#FAF7F2] dark:hover:bg-stone-700 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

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
                {isVi ? 'Khu vực giao dịch' : 'Meetup Area'}{' '}
                <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#9B8E83] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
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
              disabled={isSaving}
              className="px-4 py-2.5 rounded-xl border border-[#EADBCE] dark:border-stone-700 text-xs sm:text-sm font-semibold text-[#6D5D52] dark:text-stone-300 hover:bg-[#FAF7F2] dark:hover:bg-stone-800 transition cursor-pointer"
            >
              {isVi ? 'Hủy' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C46A28] hover:bg-[#B05B1E] dark:bg-[#F5A764] dark:hover:bg-[#E89650] text-white dark:text-stone-950 text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? (isVi ? 'Đang lưu...' : 'Saving...') : isVi ? 'Lưu thay đổi' : 'Save Changes'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
