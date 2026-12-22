# Thông tin cá nhân trên App tài xế

| Ngày | Phiên bản | Nội dung |
|---|---|---|
| 21/12/2026 | v.1 | Khởi tạo tài liệu |

## 1. Phạm vi

Tài xế tự xem và sửa hồ sơ của mình trên App tài xế (VETC Cứu hộ).

Trường thông tin lấy theo màn Chi tiết nhân viên trên CMS Provider.

Thay đổi áp dụng ngay khi lưu, không qua bước quản lý duyệt.

Ngoài phạm vi:

- Đổi vai trò, đơn vị, trạm, loại hợp đồng, ngày vào: Chỉ làm trên CMS.
- Đổi mật khẩu: Dùng màn Đổi mật khẩu.
- Xóa giấy tờ: Tài xế chỉ thêm và sửa.

## 2. Lối vào

Tab Tài khoản, có hai cách:

- Ấn vào tên ở đầu màn.
- Ấn dòng "Thông tin cá nhân" trong danh sách.

Mọi vai trò đều vào được.

## 3. Trường thông tin

### 3.1. Thông tin liên hệ

Ấn vào từng dòng → Mở sheet sửa riêng trường đó.

| Trường | Bắt buộc | Kiểm tra | Thông báo lỗi |
|---|---|---|---|
| Họ và tên | Có | Từ 2 đến 100 ký tự<br>Tự bỏ khoảng trắng thừa | "Họ tên từ 2 đến 100 ký tự" |
| Số điện thoại | Có | 10 số, bắt đầu bằng 0<br>Nhập +84 thì tự đổi thành 0 | "Số điện thoại gồm 10 số, bắt đầu bằng 0" |
| | | Không trùng nhân sự khác | "Số điện thoại đã được nhân sự khác sử dụng" |
| CCCD | Không | 12 chữ số, ô nhập chỉ nhận số | "CCCD gồm 12 chữ số" |
| Email | Không | Đúng định dạng email | "Email không đúng định dạng" |
| Địa chỉ | Không | Không kiểm tra | — |

Trường còn trống hiện chữ "Thêm".

### 3.2. Giấy tờ và chứng chỉ

Có hai loại, mỗi loại chỉ có một bản hiệu lực:

- Bằng lái
- Chứng chỉ vận hành cẩu

Ngoài danh sách chỉ hiện tình trạng, không hiện số giấy tờ:

| Tình trạng | Điều kiện | Màu nhãn |
|---|---|---|
| Chưa có | Chưa khai báo | Xám |
| Còn hạn | Còn trên 30 ngày | Xanh |
| Còn x ngày | Còn từ 0 đến 30 ngày | Vàng |
| Quá hạn x ngày | Đã qua ngày hết hạn | Đỏ |

Ấn vào dòng → Mở sheet nhập:

| Trường | Bắt buộc | Kiểm tra |
|---|---|---|
| Số bằng lái / Số chứng chỉ | Có | Không để trống |
| Hạng | Có, chỉ với Bằng lái | Chọn một trong: B1, B2, B, C1, C, D1, D2, D, BE, C1E, CE, D1E, D2E, DE, FB2, FC |
| Ngày cấp | Không | Ngày có thật, dạng dd/mm/yyyy |
| Hết hạn | Có | Ngày có thật, dạng dd/mm/yyyy<br>Phải sau ngày cấp<br>Được nhập ngày đã qua, khi đó hiện nhãn "Quá hạn" |
| Ảnh hoặc file đính kèm | Không | Ảnh hoặc PDF, một file |

Vai trò có đi cứu hộ ("Vừa báo giá, vừa cứu hộ", "Chỉ cứu hộ") mà chưa có bằng lái:

- Hiện khung vàng "Bạn chưa khai báo bằng lái, vui lòng bổ sung."
- Không chặn sửa các trường khác.

### 3.3. Thông tin công việc

Chỉ xem: Tên đăng nhập, Vai trò, Đơn vị, Trạm cứu hộ, Loại hợp đồng, Ngày vào.

Cuối mục có dòng "Cần thay đổi phần này, vui lòng liên hệ quản lý trạm."

## 4. Luồng lưu

### 4.1. Lưu trường thường và giấy tờ

1. Ấn vào dòng → Mở sheet. Nút "Lưu" mờ khi chưa có thay đổi.
2. Sửa rồi ấn "Lưu".
3. Có lỗi → Hiện lỗi dưới ô nhập, giữ nguyên sheet.
4. Hợp lệ → Lưu ngay, đóng sheet, hiện thông báo nổi "Đã lưu …" khoảng 3 giây.

### 4.2. Đổi số điện thoại

1. Nhập số mới → Ấn "Gửi mã OTP".
2. Nhập mã 6 số gửi tới số mới.
3. Đúng mã → Lưu số mới, hiện "Đã lưu Số điện thoại."
4. Đóng bước OTP giữa chừng → Giữ số cũ.

Quy định OTP dùng chung với luồng Quên mật khẩu:

- Hiệu lực 2 phút.
- Sai tối đa 5 lần.
- Gửi lại sau 60 giây.

### 4.3. Đóng sheet khi đang nhập dở

Ấn X hoặc chạm ra ngoài khi đã có thay đổi → Hỏi "Chưa lưu thay đổi":

- "Nhập tiếp": Quay lại sheet, giữ dữ liệu đang nhập.
- "Bỏ thay đổi": Đóng sheet, giữ dữ liệu cũ.

## 5. Khác biệt so với CMS

| Nội dung | CMS Provider | App tài xế |
|---|---|---|
| Cách lưu | Lưu cả hồ sơ một lần | Lưu từng trường |
| Thiếu bằng lái | Chặn lưu hồ sơ tài xế | Chỉ nhắc, không chặn |
| Đổi số điện thoại | Không cần OTP | OTP gửi tới số mới |
| Trùng số điện thoại | Không kiểm tra | Có kiểm tra |
| Định dạng email | Không kiểm tra | Có kiểm tra |
| Ngày của giấy tờ | Không kiểm tra định dạng | Kiểm tra ngày có thật và thứ tự ngày |
| Loại hợp đồng, Ngày vào | Quản lý sửa được | Chỉ xem |
| Mã NV | Có hiện | Không hiện |

## 6. Việc cần làm phía hệ thống

App hiện dùng dữ liệu mẫu, tải lại trang thì mất thay đổi. Khi tích hợp cần:

- API Lấy hồ sơ của tài xế đang đăng nhập.
- API Cập nhật thông tin liên hệ: Kiểm tra lại toàn bộ điều kiện ở mục 3.1.
- API Gửi OTP và API Xác thực OTP đổi số điện thoại: Chỉ ghi số mới sau khi xác thực đúng.
- API Cập nhật giấy tờ, kèm tải file.
- Tài xế chỉ được sửa hồ sơ của chính mình. Các trường ở mục 3.3 không nhận giá trị từ App.

## 7. Điểm cần chốt

| # | Vấn đề | Đề xuất |
|---|---|---|
| 1 | Đổi số điện thoại chỉ xác thực số mới. Người cầm máy đang đăng nhập có thể đổi sang số của họ, rồi dùng Quên mật khẩu để chiếm tài khoản | Yêu cầu thêm mật khẩu hoặc OTP số cũ |
| 2 | Tài xế đổi được ngày hết hạn giấy tờ mà không cần ảnh mới | Bắt buộc đính kèm ảnh mới khi đổi ngày hết hạn |
| 3 | Chưa ghi lịch sử khi tài xế tự sửa | Ghi vào lịch sử thay đổi hồ sơ trên CMS, có giá trị trước và sau |
| 4 | Chưa thử bàn phím trên điện thoại thật | Kiểm tra bàn phím có che ô nhập và nút trong sheet không |
