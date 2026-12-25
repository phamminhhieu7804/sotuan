import React, { useState } from 'react';
import { CheckCircle2, ClipboardList, Sparkles, Wrench, X } from 'lucide-react';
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
          <section className="welcome-section fixes">
            <h3>
              <Wrench size={15} />
              <span>Cải thiện &amp; Sửa lỗi ({appUpdatedAt})</span>
            </h3>
            <ul className="welcome-list">
              <li>Không còn bị mất chữ khi đang gõ nhận xét rồi bấm thẳng nút <strong>Duyệt</strong> hoặc <strong>Cần sửa</strong>.</li>
              <li>Khi xóa một bé bên <strong>Hồ sơ</strong>, chỉ xóa ở tuần hiện tại, các tuần cũ vẫn được giữ lại đầy đủ.</li>
              <li>Báo rõ khi thêm hoặc sửa bị trùng tên bé trong <strong>Hồ sơ</strong>; báo lỗi dễ hiểu nếu chọn nhầm file ảnh bị lỗi.</li>
              <li>Nếu xóa trắng chữ ở ô <strong>Cần sửa</strong> thì sẽ không còn hiện nhầm nhãn <strong>Đã sửa</strong> nữa.</li>
              <li>Số lượng trên ô <strong>Đã duyệt</strong> luôn khớp đúng với số phiếu ở nút <strong>Tạo phiếu nhận xét</strong>.</li>
              <li>Nút <strong>Chia sẻ</strong> chỉ đánh dấu <strong>Đã gửi</strong> khi gửi xong, mở thẳng hộp thư Zalo để cô dán ảnh nhanh hơn và bấm SĐT sẽ mở đúng Zalo theo số đó.</li>
              <li>Khắc phục lỗi khóa nhầm nhiều ô cùng lúc khi bấm nhanh; giờ tốc độ báo ô đang sửa nhanh hơn hẳn và tự mở lại sau 2 giây khi cô rời khỏi ô.</li>
              <li>Sửa lỗi thoát ô rồi bấm vào lại bị mất màu khóa xanh trên máy khác và lỗi tải lại trang lúc đang nhập nhưng máy khác vẫn bị khóa ô.</li>
              <li>Dọn gọn ứng dụng để chạy mượt và mở nhanh hơn trên cả điện thoại lẫn máy tính.</li>
            </ul>
          </section>

          <section className="welcome-section features">
            <h3>
              <Sparkles size={15} />
              <span>Tính năng mới</span>
            </h3>
            <ul className="welcome-list">
              <li>Đổi tên ứng dụng thành <strong>Sổ Tuần</strong>, chia gọn 3 mục: <strong>Hồ sơ</strong>, <strong>Nhận xét</strong>, <strong>Gửi Zalo</strong>.</li>
              <li>Quản lý <strong>Hồ sơ học sinh</strong> dùng chung cho các cô: thêm bé, sửa tên tự lưu, đổi hoặc xóa ảnh, gộp thêm ảnh từ file Word.</li>
              <li>Sang tuần mới, danh sách các bé bên <strong>Hồ sơ</strong> tự động hiện sẵn ở mục <strong>Nhận xét</strong>, cô không cần nhập lại từng tên.</li>
              <li><strong>Gõ tới đâu lưu tới đó &amp; tránh sửa đụng nhau:</strong> khi một cô đang gõ, máy cô khác sẽ hiện màu xanh kèm dòng <em>Đang có giáo viên sửa ô này</em> và thấy chữ đang gõ ngay lập tức. Khi cô rời ô, sau 2 giây ô sẽ tự mở lại.</li>
              <li>Tự khớp ảnh theo tên bé (không phân biệt chữ hoa, chữ thường hay thiếu dấu), ô gõ tự kéo dài để hiện hết chữ; bấm thẳng vào ảnh còn thiếu để bổ sung vào <strong>Hồ sơ</strong>.</li>
              <li>Tách rõ <strong>Duyệt</strong> và <strong>Cần sửa</strong>: dòng cần sửa sau khi cô sửa lại sẽ tự hiện màu vàng kèm giờ sửa và quay về chờ duyệt.</li>
              <li>Thêm nút xóa nhanh cả tuần hình vuông, tự viết hoa chữ cái đầu tên bé khi tạo phiếu gửi Zalo, và sắp xếp gọn dọc trên điện thoại.</li>
              <li>Ngày giờ ở mục cập nhật tự động đổi theo lần chỉnh sửa mới nhất.</li>
            </ul>
          </section>

          <section className="welcome-section guide">
            <h3>
              <ClipboardList size={15} />
              <span>Hướng dẫn sử dụng nhanh</span>
            </h3>
            <ol className="welcome-steps">
              <li>
                <strong>Bước 1 (Chuẩn bị Hồ sơ):</strong> mở mục <strong>Hồ sơ</strong>, bấm <em>Nhập file Word ảnh (gộp)</em> hoặc <em>Thêm học sinh</em>. Bấm vào ảnh để đổi ảnh, sửa tên sẽ tự lưu.
              </li>
              <li>
                <strong>Bước 2 (Nhập nhận xét tuần):</strong> mở mục <strong>Nhận xét</strong>, chọn đúng tuần. Qua tuần mới danh sách bé tự có sẵn từ <strong>Hồ sơ</strong>; cô cũng có thể bấm <em>Thêm bé</em> hoặc <em>Nhập nhanh từ Word</em>.
              </li>
              <li>
                <strong>Bước 3 (Gõ, kiểm tra và Duyệt):</strong> gõ nhận xét trực tiếp (tự lưu ngay khi gõ, ô tự kéo dài). Nếu thấy ô màu xanh <em>Đang có giáo viên sửa ô này</em>, cô chờ khoảng 2 giây sau khi người kia rời ô rồi mới sửa. Dòng nào ổn bấm <strong>Duyệt</strong>; dòng nào cần chỉnh bấm <strong>Cần sửa</strong> (không bắt buộc ghi lý do).
              </li>
              <li>
                <strong>Bước 4 (Tạo phiếu và Gửi Zalo):</strong> bấm <strong>Tạo phiếu nhận xét</strong> để chuyển các bé đã duyệt sang mục <strong>Gửi Zalo</strong>. Kiểm tra lại tên cô giáo và SĐT Zalo, sau đó chọn gửi từng bé hoặc gửi nhiều bé cùng lúc.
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
