import React from 'react';
import { ClipboardCheck, Cloud, CloudOff, Images, Send } from 'lucide-react';
import type { AppTab } from '../types/report';
import type { FirebaseSyncState } from '../utils/firebaseSync';

interface TabNavProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
  photoCount: number;
  needsFixCount: number;
  savedTodayCount: number;
  firebaseSyncState: FirebaseSyncState;
  firebaseError: string | null;
}

const SYNC_SHORT_LABEL: Record<FirebaseSyncState, string> = {
  connected: 'Online',
  connecting: 'Đang kết nối',
  error: 'Offline',
  disabled: 'Cục bộ',
};

const SYNC_FULL_LABEL: Record<FirebaseSyncState, string> = {
  connected: 'Đã kết nối máy chủ',
  connecting: 'Đang kết nối...',
  error: 'Lỗi máy chủ (lưu trên máy)',
  disabled: 'Chưa cấu hình (lưu trên máy)',
};

export const TabNav: React.FC<TabNavProps> = ({
  activeTab,
  onChangeTab,
  photoCount,
  needsFixCount,
  savedTodayCount,
  firebaseSyncState,
  firebaseError,
}) => {
  return (
    <>
      <header className="top-nav-shell">
        <div className="top-nav-meta">
          <div className="brand-cluster">
            <span className="brand-mark" aria-hidden="true">ST</span>
            <span className="app-brand-title">Sổ Tuần</span>
          </div>

          <nav className="top-tab-bar desktop-tab-bar" aria-label="Điều hướng chính">
            <button
              type="button"
              className={`top-tab-btn ${activeTab === 'photos' ? 'active' : ''}`}
              onClick={() => onChangeTab('photos')}
            >
              <Images size={16} />
              <span>Hồ sơ học sinh</span>
              {photoCount > 0 && <span className="tab-count tabular-nums">{photoCount}</span>}
            </button>

            <button
              type="button"
              className={`top-tab-btn ${activeTab === 'reviews' ? 'active' : ''}`}
              onClick={() => onChangeTab('reviews')}
            >
              <ClipboardCheck size={16} />
              <span>Bảng nhận xét &amp; Duyệt</span>
              {needsFixCount > 0 && <span className="tab-count alert tabular-nums">{needsFixCount}</span>}
            </button>

            <button
              type="button"
              className={`top-tab-btn ${activeTab === 'reports' ? 'active' : ''}`}
              onClick={() => onChangeTab('reports')}
            >
              <Send size={15} />
              <span>Tạo phiếu &amp; Gửi Zalo</span>
              {savedTodayCount > 0 && <span className="tab-count tabular-nums">{savedTodayCount}</span>}
            </button>
          </nav>

          <div
            className={`firebase-badge ${firebaseSyncState}`}
            title={firebaseError ?? 'Đồng bộ máy chủ không cần đăng nhập'}
          >
            {firebaseSyncState === 'connected' ? (
              <span className="sync-dot" aria-hidden="true" />
            ) : firebaseSyncState === 'connecting' ? (
              <Cloud size={12} />
            ) : (
              <CloudOff size={12} />
            )}
            <span className="sync-label-desktop">{SYNC_FULL_LABEL[firebaseSyncState]}</span>
            <span className="sync-label-mobile">{SYNC_SHORT_LABEL[firebaseSyncState]}</span>
          </div>
        </div>
      </header>

      <nav className="mobile-floating-nav" aria-label="Điều hướng di động">
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'photos' ? 'active' : ''}`}
          onClick={() => onChangeTab('photos')}
        >
          <Images size={18} />
          <span>Hồ sơ</span>
          {photoCount > 0 && <span className="mobile-nav-badge neutral tabular-nums">{photoCount}</span>}
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'reviews' ? 'active' : ''}`}
          onClick={() => onChangeTab('reviews')}
        >
          <ClipboardCheck size={18} />
          <span>Nhận xét</span>
          {needsFixCount > 0 && <span className="mobile-nav-badge alert tabular-nums">{needsFixCount}</span>}
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'reports' ? 'active' : ''}`}
          onClick={() => onChangeTab('reports')}
        >
          <Send size={17} />
          <span>Gửi Zalo</span>
          {savedTodayCount > 0 && <span className="mobile-nav-badge neutral tabular-nums">{savedTodayCount}</span>}
        </button>
      </nav>
    </>
  );
};
