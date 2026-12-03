# B4UBoard MIS Track B · Source cho Codex

Bộ source gồm giao diện HTML, CSS, JavaScript, backend Python và dữ liệu khởi tạo SQLite của bản demo MIS. Mở thư mục **B4UBoard_Codex_Source** trong Codex. File `AGENTS.md` ở thư mục gốc ghi luồng nghiệp vụ và cách kiểm tra.

| Muốn sửa | File cần mở |
|---|---|
| Khung trang, menu, đăng nhập và giao diện gốc | `web/index.html` |
| Decision Studio, Dự báo lên xe và My Journey | `web/decision-ui.js`, `web/decision.css`, `web/decision-copy.js` |
| Quy tắc xếp hạng chuyến | `web/decision-engine.js`, `storage.py` |
| Vận hành MIS, nhập liệu, duyệt và dashboard | `web/operations-ui.js`, `web/operations.css`, `web/operations-content.js` |
| Gọi API và hiển thị trạng thái SQLite | `web/database-client.js`, `web/database.css` |
| API, cơ sở dữ liệu và dữ liệu mẫu | `server.py`, `storage.py`, `schema.sql`, `seed.sql` |
| Thẻ giải thích quyết định và so sánh dự thảo | `web/mis-insights.css`, `web/decision-ui.js`, `web/operations-ui.js` |
| Giao diện và lưu trữ riêng cho bản tĩnh | `web/decision-local-ui.js`, `web/operations-local-{store,ui}.js` |
| Ảnh gốc | `web/assets/` |

Backend ghép các file giao diện khi khởi động. Sau khi sửa JS, CSS hoặc HTML, khởi động lại backend rồi tải lại trang. Lệnh bên dưới chạy bản thử với tệp SQLite riêng.

```sh
python server.py --no-open --database data/b4uboard_dev.sqlite3
```

Trên macOS hoặc Linux có thể dùng `python3`. Mở [B4UBoard trên máy](http://127.0.0.1:8765) sau khi server khởi động. Có thể dùng `--port 8766` nếu đang chạy bản demo ở cổng mặc định.

## Prompt mở đầu trong Codex

```text
Đọc AGENTS.md và phần bản đồ file trong README.md. Chạy B4UBoard trên một
tệp SQLite riêng để kiểm tra luồng hiện tại. Tiếp theo thực hiện thay đổi sau:
[Mô tả phần mình muốn sửa]
Sửa đúng các file liên quan, chạy lại luồng người dùng bị ảnh hưởng và báo
cụ thể file đã đổi cùng kết quả kiểm tra.
```

[Hướng dẫn AGENTS.md của Codex](https://learn.chatgpt.com/docs/agent-configuration/agents-md)

## Mở bản demo

Giải nén toàn bộ gói. Trên Windows có Python 3.10 trở lên, mở **START_B4UBOARD.bat**. Cửa sổ đang chạy sẽ mở trang B4UBoard ở **http://127.0.0.1:8765**. Giữ cửa sổ đó mở trong lúc demo.

Trên macOS hoặc Linux, mở Terminal trong thư mục đã giải nén và chạy.

```sh
python3 server.py
```

Backend dùng thư viện chuẩn của Python và chỉ lắng nghe trên máy đang chạy. Phần nhập liệu, duyệt và lưu hành trình hoạt động khi máy ngắt Internet. Truy cập lại bằng cùng địa chỉ và trình duyệt để mở hành trình của khách đã lưu.

## Tài khoản demo trên trình duyệt

Ở màn hình đăng nhập, chọn **Tạo tài khoản demo** để lưu tên hiển thị và
trường. Bạn có thể mở lại hoặc chỉnh hồ sơ trên cùng trình duyệt. Hồ sơ này
không yêu cầu mật khẩu và sử dụng chung dữ liệu của phiên demo trên thiết bị.
Chức năng đăng ký và xác thực tài khoản thật cần dịch vụ phía máy chủ.

## Kịch bản trình diễn

1. Chọn **Demo Guest → Khám phá B4UBoard → Value Chain và vận hành**. Tại **Value Chain**, trình bày quá trình từ quan sát tại cổng đến tư vấn chuyến đi.
2. Mở **Quản lý → Cơ sở dữ liệu và lịch sử duyệt**. Bản công bố ban đầu **MIS-0700-v1** có **24/120** lượt không lên được xe ở Cổng 1 và **5/84** ở Cổng 2.
3. Mở **Nhân viên → Nạp ca cảnh báo → Gửi người duyệt**. Quan sát mới là **32/40** của Bus B, ngày 27/11/2026 lúc 06:42.
4. Quay lại **Quản lý** và duyệt đúng dòng **Bus B** mới gửi. Bấm **Xem dự thảo**. Dự thảo có **37/124** lượt ở Cổng 2. Bản công bố vẫn là **MIS-0700-v1**.
5. Bấm **Phát hành bản đã duyệt**. **MIS-PILOT-v2** xuất hiện trong lịch sử, Dự báo lên xe và Decision Studio. Bấm **Lưu hành trình** để lưu lựa chọn và Plan B.
6. Dừng backend bằng Ctrl+C. Mở lại và vào **Hành trình của tôi** từ cùng trình duyệt. Bản dữ liệu đã công bố, hàng duyệt và hành trình được giữ trong cùng tệp SQLite.

## Các bảng chính

Tệp cơ sở dữ liệu là **data/b4uboard.sqlite3**. **schema.sql** mô tả cấu trúc. **seed.sql** chứa dữ liệu giả lập bám theo Bảng 4.1 và các ca kiểm thử trong report. Có thể mở tệp SQLite trong công cụ xem CSDL để đối chiếu các bảng.

| Bảng | Dữ liệu và liên kết |
|---|---|
| `gates`, `routes`, `boarding_windows` | Tuyến gắn với cổng và các khung quan sát theo chiều, dịch vụ và loại ngày. |
| `observations` | Một lượt xe trong một khung quan sát. Lưu số đếm, điều kiện, trạng thái duyệt và lý do loại. |
| `data_releases`, `release_routes`, `release_observations` | Từng bản dữ liệu có bộ tùy chọn tuyến và tập quan sát riêng. `active_release` chỉ bản công bố hiện hành. |
| `journeys`, `journey_outcomes` | Kế hoạch của khách theo trình duyệt, phương án chính, Plan B và mã bản dữ liệu. Kết quả lên xe được ghi riêng. |
| `feedback`, `audit_events` | Phản hồi ca kiểm thử và lịch sử gửi, duyệt, loại, phát hành. |
| `trip_reports` | Báo cáo tự ghi nhận tại hai cổng. Các dòng này thuộc danh mục tuyến minh họa của màn báo cáo. |

```sql
SELECT release_code, gate_id, departures, attempts, left_behind
FROM published_gate_totals;
```

Backend kiểm tra quyền theo phiên vai trò demo. Quy trình duyệt và đổi bản công bố dùng một giao dịch SQLite cho mỗi thao tác phát hành. CSDL tự chặn số đếm sai và bản ghi trùng chuyến. Mỗi kết nối bật kiểm tra khóa ngoại.

Vai trò và số liệu được thiết kế cho demo môn MIS. Backend tạo tệp SQLite từ schema và dữ liệu mẫu khi chạy lần đầu. Dữ liệu của bản HTML cũ nằm trong vùng lưu trữ của trình duyệt nơi tạo.

- [Tài liệu SQLite về khóa ngoại](https://sqlite.org/foreignkeys.html)
- [Tài liệu SQLite về giao dịch](https://www.sqlite.org/lang_transaction.html)


## Deploy bản demo tĩnh lên Vercel

Import repo GitHub, chọn thư mục gốc và preset **Other**. `vercel.json`
sao chép `index.html` và CSS, JavaScript cần thiết vào `dist/`. Bản tĩnh và
backend dùng chung bộ quy tắc xếp hạng trong `web/decision-engine.js`. Bản demo
dùng dữ liệu trình duyệt và không cần cài dependencies hay khai báo biến môi trường.
Trình duyệt đã lưu dữ liệu từ bản demo cũ tiếp tục dùng bản đó để giữ đúng lịch sử.
Ca thử 07:00 luôn sử dụng bộ mẫu đã cập nhật.

Luồng dùng API và ghi dữ liệu bền vững chạy bằng `server.py` (Python 3.10+)
với SQLite trên máy chủ. Cấu hình Vercel này chỉ phục vụ bản tĩnh. Để đưa
luồng SQLite lên mạng cần môi trường chạy backend và lưu trữ bền vững,
cùng cơ chế xác thực thay cho vai trò demo.
