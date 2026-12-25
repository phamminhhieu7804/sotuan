import React, { useState } from 'react';
import { CheckCircle2, ClipboardList, Sparkles, X } from 'lucide-react';
import { appUpdatedAt } from 'virtual:app-updated-at';

const SESSION_DISMISS_KEY = 'so_tuan_welcome_dismissed_session_v1';

function isDismissedThisSession(): boolean {
  try {
    return sessionStorage.getItem(SESSION_DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export const WelcomeModal: React.FC = () => {
  const [open, setOpen] = useState<boolean>(() => !isDismissedThisSession());

  if (!open) return null;

  const handleClose = () => {
    setOpen(false);
  };

  const handleDismissSession = () => {
    try {
      sessionStorage.setItem(SESSION_DISMISS_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    setOpen(false);
  };

  return (
    <div
      className="welcome-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcomeModalTitle"
      onClick={handleClose}
    >
      <div className="welcome-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="welcome-modal-header">
          <div className="welcome-title-wrap">
            <Sparkles size={18} />
            <h2 id="welcomeModalTitle">Thông báo &amp; Hướng dẫn Sổ Tuần</h2>
          </div>
          <button
            type="button"
            className="welcome-close-icon"
            onClick={handleClose}
            aria-label="Đóng thông báo"
            title="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        <div className="welcome-modal-body">
          <section className="welcome-section">
            <h3>
              <Sparkles size={15} />
              <span>Bản cập nhật mới ({appUpdatedAt})</span>
            </h3>
            <ul className="welcome-list">
              <li>Đổi tên ứng dụng thành <strong>Sổ Tuần</strong>, chia gọn 3 tab: <strong>Hồ sơ</strong>, <strong>Nhận xét</strong>, <strong>Gửi Zalo</strong>.</li>
              <li>Quản lý <strong>Hồ sơ học sinh</strong> trực tiếp trên máy chủ dùng chung: thêm, sửa tên (tự lưu), đổi/xóa ảnh, gộp file Word ảnh.</li>
              <li>Xóa học sinh bên <strong>Hồ sơ</strong> sẽ tự xóa luôn dòng nhận xét tương ứng bên tab <strong>Nhận xét</strong>.</li>
              <li>Bảng nhận xét tuần tự khớp ảnh theo tên (chấp nhận hoa/thường/không dấu), ô chữ tự giãn để hiện trọn nội dung.</li>
              <li>Bấm vào avatar bị thiếu ảnh ngay trên bảng nhận xét để bổ sung thẳng vào <strong>Hồ sơ</strong>.</li>
              <li>Tách rõ luồng <strong>Duyệt</strong> / <strong>Cần sửa</strong>: dòng bị bấm Cần sửa sau khi sửa lại sẽ tự hiện màu vàng kèm giờ sửa và quay về Chờ duyệt.</li>
              <li>Bỏ nút phụ rườm rà, thêm nút xóa nhanh hình vuông cho cả tuần và tối ưu thẻ dọc cho điện thoại.</li>
              <li>Tự động viết hoa chữ cái đầu tên bé khi tạo phiếu sang tab <strong>Gửi Zalo</strong>.</li>
            </ul>
          </section>

          <section className="welcome-section guide">
            <h3>
              <ClipboardList size={15} />
              Hướng dẫn sử dụng nhanh
            </h3>
            <ol className="welcome-steps">
              <li>
                <strong>Bước 1 (Chuẩn bị Hồ sơ):</strong> mở tab <strong>Hồ sơ</strong>, bấm <em>Nhập file Word ảnh (gộp)</em> hoặc <em>Thêm học sinh</em>. Bấm vào ảnh để đổi ảnh, sửa tên sẽ tự lưu.
              </li>
              <li>
                <strong>Bước 2 (Nhập nhận xét tuần):</strong> mở tab <strong>Nhận xét</strong>, chọn đúng tuần. Bấm <em>Thêm bé</em> hoặc <em>Nhập nhanh từ Word</em>, ảnh tự khớp theo tên.
              </li>
              <li>
                <strong>Bước 3 (Kiểm tra và Duyệt):</strong> gõ nhận xét trực tiếp (ô tự giãn). Dòng nào ổn bấm <strong>Duyệt</strong>; dòng nào lỗi bấm <strong>Cần sửa</strong> (lý do không bắt buộc).
              </li>
              <li>
                <strong>Bước 4 (Tạo phiếu và Gửi Zalo):</strong> bấm <strong>Tạo phiếu nhận xét</strong> để chuyển các bé đã duyệt sang tab <strong>Gửi Zalo</strong>. Kiểm tra thông tin dùng chung (giáo viên, SĐT Zalo), chọn từng bé hoặc hàng loạt để tải ảnh hay gửi qua Zalo.
              </li>
            </ol>
          </section>
        </div>

        <div className="welcome-modal-footer">
          <button
            type="button"
            className="btn-welcome-dismiss-session"
            onClick={handleDismissSession}
          >
            <CheckCircle2 size={15} />
            Tắt trong phiên này
          </button>
          <button type="button" className="btn-welcome-close" onClick={handleClose}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
