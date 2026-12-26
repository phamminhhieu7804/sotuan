import React, { useEffect, useState } from 'react';
import { CheckCircle2, ClipboardList, Sparkles, Wrench, X } from 'lucide-react';
import { appUpdatedAt } from 'virtual:app-updated-at';

const SESSION_DISMISS_KEY = 'so_tuan_welcome_dismissed_session_v2';

function isDismissedThisSession(): boolean {
  try {
    return sessionStorage.getItem(SESSION_DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export const WelcomeModal: React.FC = () => {
  const [open, setOpen] = useState<boolean>(() => !isDismissedThisSession());

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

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
        <div className="sheet-grab-handle" aria-hidden="true" />
        <div className="welcome-modal-header">
          <div className="welcome-title-wrap">
            <span className="modal-icon-tile" aria-hidden="true">
              <Sparkles size={16} />
            </span>
            <h2 id="welcomeModalTitle">Big Update · Giao diện mới</h2>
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
          <section className="welcome-section features">
            <h3>
              <Sparkles size={15} />
              <span>Big Update: Giao diện mới gọn, dễ dùng ({appUpdatedAt})</span>
            </h3>
            <ul className="welcome-list">
              <li>Đồng bộ toàn bộ ứng dụng sang phong cách sáng gọn kiểu Apple với một màu xanh chủ đạo, chữ và số dễ nhìn hơn trên cả máy tính lẫn điện thoại.</li>
              <li><strong>Trên điện thoại:</strong> chuyển sang thanh điều hướng nổi ở đáy màn hình để bấm một tay; mục <strong>Hồ sơ học sinh</strong> thu gọn thành từng hàng ngang để xem được nhiều bé hơn mà không phải cuộn dài.</li>
              <li><strong>Mục Tạo phiếu &amp; Gửi Zalo:</strong> máy tính xếp gọn 3 thẻ song song (vẫn giữ 3 dòng riêng cho <strong>Giáo viên 1, 2, 3</strong> và hiện đủ ô <strong>Ảnh đại diện bé</strong>). Điện thoại tách 3 tab nhỏ <strong>Soạn · Xem phiếu · Đã lưu</strong> để đỡ phải cuộn dài.</li>
              <li><strong>Gọn lại thao tác hay dùng:</strong> bỏ khung chọn ngày bị lặp ở danh sách đã lưu (chỉ giữ hàng nút ngày cuộn ngang), gom các nút tải/sửa/xóa về cùng một cụm bên phải thẻ.</li>
              <li><strong>Đơn giản hóa mục Nhận xét:</strong> bỏ cơ chế Duyệt, Chờ duyệt, Cần sửa và Sửa để các cô viết nhận xét nhanh gọn hơn.</li>
              <li><strong>Thêm nút Nhập file Word &amp; Xuất file Word:</strong> sau khi viết xong có thể xuất ngay ra file Word chỉ gồm 2 cột <strong>Tên</strong> và <strong>Nhận xét</strong>, hoặc nhập lại từ file Word bất cứ lúc nào.</li>
              <li><strong>Sửa đè chữ &amp; hộp thoại:</strong> tách rõ nhãn <em>Giáo viên khác đang sửa</em> và <em>Thiếu ảnh · Bấm để thêm</em> để không bị đè nhau; ô nhập nhận xét không còn bị cắt dòng hướng dẫn. Hộp thoại mở dạng thẻ trượt từ dưới lên trên điện thoại và bấm phím <strong>Esc</strong> để đóng nhanh trên máy tính.</li>
              <li><strong>Giữ nguyên dữ liệu &amp; mẫu phiếu:</strong> toàn bộ nhận xét, danh sách bé và mẫu phiếu xuất ảnh <em>Student Progress Report</em> giữ nguyên như cũ.</li>
            </ul>
          </section>

          <section className="welcome-section fixes">
            <h3>
              <Wrench size={15} />
              <span>Cải thiện &amp; Sửa lỗi trước đó</span>
            </h3>
            <ul className="welcome-list">
              <li>Xóa một bé bên <strong>Hồ sơ</strong> chỉ xóa ở tuần hiện tại, các tuần cũ vẫn được giữ lại; báo rõ khi thêm/sửa trùng tên hoặc chọn file ảnh lỗi.</li>
              <li>Nút <strong>Chia sẻ</strong> chỉ đánh dấu <strong>Đã gửi</strong> khi gửi xong và mở đúng Zalo theo SĐT.</li>
              <li>Khóa ô đồng thời ổn định hơn, hiện chữ đang gõ theo thời gian thực và tự mở khóa sau 2 giây khi cô rời ô (kể cả khi máy kia tải lại trang).</li>
            </ul>
          </section>

          <section className="welcome-section guide">
            <h3>
              <ClipboardList size={15} />
              <span>Hướng dẫn sử dụng nhanh</span>
            </h3>
            <ol className="welcome-steps">
              <li>
                <strong>Bước 1 (Hồ sơ):</strong> mở mục <strong>Hồ sơ</strong>, bấm <em>Nhập file Word ảnh (gộp)</em> hoặc <em>Thêm học sinh</em>. Chạm vào ảnh để đổi ảnh, sửa tên sẽ tự lưu.
              </li>
              <li>
                <strong>Bước 2 (Nhận xét tuần):</strong> mở mục <strong>Nhận xét</strong>, chọn đúng tuần. Sang tuần mới danh sách bé tự lấy từ <strong>Hồ sơ</strong>; có thể thêm bé hoặc nhập nhanh từ Word.
              </li>
              <li>
                <strong>Bước 3 (Viết, Nhập &amp; Xuất Word):</strong> gõ trực tiếp (tự lưu ngay khi gõ, ô tự giãn) hoặc bấm <em>Nhập file Word</em>. Viết xong bấm <em>Xuất file Word</em> để tải bảng gồm <strong>Tên</strong> và <strong>Nhận xét</strong>. Nếu thấy nhãn <em>Giáo viên khác đang sửa</em>, chờ khoảng 2 giây sau khi cô kia rời ô.
              </li>
              <li>
                <strong>Bước 4 (Tạo phiếu &amp; Gửi Zalo):</strong> bấm <strong>Tạo phiếu nhận xét</strong> để chuyển các bé đã có nhận xét sang <strong>Gửi Zalo</strong>. Trên điện thoại chuyển giữa 3 mục <em>Soạn · Xem phiếu · Đã lưu</em> để kiểm tra tên 3 cô, SĐT Zalo rồi gửi từng bé hoặc gửi hàng loạt.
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
            Tắt phiên này
          </button>
          <button type="button" className="btn-welcome-close" onClick={handleClose}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
