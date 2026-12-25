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
    <header className="top-nav-shell">
      <div className="top-nav-meta">
        <div className="app-brand-title">Sổ Tuần</div>
        <div
          className={`firebase-badge ${firebaseSyncState}`}
          title={firebaseError ?? 'Firebase không cần đăng nhập'}
        >
          {firebaseSyncState === 'connected' || firebaseSyncState === 'connecting' ? (
            <Cloud size={12} />
          ) : (
            <CloudOff size={12} />
          )}
          <span>
            {firebaseSyncState === 'connected' && 'Đã kết nối với máy chủ'}
            {firebaseSyncState === 'connecting' && 'Đang kết nối tới máy chủ...'}
            {firebaseSyncState === 'error' && 'Lỗi kết nối máy chủ (đang lưu trên máy)'}
            {firebaseSyncState === 'disabled' && 'Chưa cấu hình máy chủ (đang lưu trên máy)'}
          </span>
        </div>
      </div>

      <nav className="top-tab-bar" aria-label="Điều hướng chính">
        <button
          type="button"
          className={`top-tab-btn ${activeTab === 'photos' ? 'active' : ''}`}
          onClick={() => onChangeTab('photos')}
        >
          <Images size={16} />
          <span className="tab-label-desktop">Hồ sơ học sinh</span>
          <span className="tab-label-mobile">Hồ sơ</span>
          {photoCount > 0 && <span className="tab-count">{photoCount}</span>}
        </button>

        <button
          type="button"
          className={`top-tab-btn ${activeTab === 'reviews' ? 'active' : ''}`}
          onClick={() => onChangeTab('reviews')}
        >
          <ClipboardCheck size={16} />
          <span className="tab-label-desktop">Bảng nhận xét &amp; Duyệt</span>
          <span className="tab-label-mobile">Nhận xét</span>
          {needsFixCount > 0 && <span className="tab-count alert">{needsFixCount}</span>}
        </button>

        <button
          type="button"
          className={`top-tab-btn ${activeTab === 'reports' ? 'active' : ''}`}
          onClick={() => onChangeTab('reports')}
        >
          <Send size={16} />
          <span className="tab-label-desktop">Tạo phiếu &amp; Gửi Zalo</span>
          <span className="tab-label-mobile">Gửi Zalo</span>
          {savedTodayCount > 0 && <span className="tab-count">{savedTodayCount}</span>}
        </button>
      </nav>
    </header>
  );
};
