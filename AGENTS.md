# AGENTS.md

## Dự án

B4UBoard là prototype MIS Track B cho việc chọn chuyến xe ở KTX Khu B. Người quan sát nhập số lượt thử lên xe và số lượt không lên được. Quản lý duyệt và phát hành dữ liệu. Decision Studio và Dự báo lên xe dùng cùng bản công bố. My Journey lưu lựa chọn, Plan B và phiên bản dữ liệu. Dữ liệu khởi tạo là các ca demo trong report.

## Cách sửa

- Xem bản đồ file trong `README.md`. JS, CSS và ảnh được ghép vào `web/index.html` khi backend khởi động.
- Giao diện tính xếp hạng trong `web/decision-engine.js`. Backend kiểm tra lại lựa chọn trong `storage.py` khi lưu hành trình. Cập nhật và đối chiếu cả hai khi sửa quy tắc.
- Thực hiện ghi và đọc dữ liệu nghiệp vụ qua `server.py` và `storage.py`. SQLite giữ các quan sát, bản phát hành, hành trình và báo cáo.
- Với dịch vụ ngoài như Dify, đọc khóa API từ biến môi trường của backend.

## Cách chạy và đối chiếu

- Dùng Python 3.10 trở lên. Chạy `python server.py --no-open --database data/b4uboard_dev.sqlite3` và mở địa chỉ backend in ra.
- Kiểm tra theo luồng bị ảnh hưởng. Ca 07:00 dùng bản đầu MIS-0700-v1 có Bus B là phương án chính và Bus A là Plan B. Nạp ca cảnh báo, duyệt riêng quan sát Bus B rồi phát hành sẽ đổi dữ liệu Cổng 2 từ 5/84 thành 37/124.
- Khi thay đổi cách lưu, mở lại My Journey sau khi khởi động lại backend để đối chiếu đúng phiên bản đã lưu.
