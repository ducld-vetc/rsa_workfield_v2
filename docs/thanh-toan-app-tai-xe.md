# Thanh toán trên app tài xế VETC Cứu hộ

Tài liệu mô tả luồng thu tiền của tài xế trên app VETC Cứu hộ (bản mockup `rsa-driver-mobile`).

Nguồn nghiệp vụ: Confluence RSAC, trang "a. Thanh toán đơn cứu hộ (Toàn phần)" (page 55134009).
Luồng trên app tài xế khác luồng CMS ở một số điểm, ghi ở mục 1.

Trang thiết kế chi tiết: [thiet-ke-thanh-toan-app-tai-xe.html](thiet-ke-thanh-toan-app-tai-xe.html).

---

## 1. Quy tắc nghiệp vụ

- Tài xế chỉ thu phần còn lại (FINAL).
- Tài xế không thu cọc (DEPOSIT).
  Cọc chỉ phát sinh và được thu trên CMS/admin.
- Tài xế không sửa phí, không sửa cọc.
  Tài xế chỉ thu tiền.
- `payment_source`: Đẩy sang App VETC thanh toán là `PUSH_ORDER`.
  Các trường hợp còn lại tạo từ app tài xế (Mã QR, Tiền mặt) là `DRIVER_APP`.
  `payment_method` giữ như CMS.
- Xác nhận tiền mặt → giao dịch SUCCESS ngay.
  Không cần OSA duyệt.
- Không cần hoàn thành cứu hộ mới thu được.
  Đơn có phí phải thu là thu được.
- Một đơn tạo được nhiều giao dịch, kể cả nhiều giao dịch cùng phương thức (ví dụ 2 mã QR).
  Giới hạn duy nhất: tổng các giao dịch đang chờ không vượt số còn phải thu.
- Đổi tài xế → giữ nguyên mọi giao dịch của tài xế cũ, cả PENDING và SUCCESS.
  Tài xế mới thấy số Đang chờ, nhưng không thấy và không hủy được dòng của tài xế cũ.
  OSA, Admin hủy dòng đó trên CMS nếu cần.
- Còn cọc PENDING khi tài xế thu phần còn lại → hệ thống tự hủy các giao dịch cọc đang chờ (mục 5 #5 tài liệu CMS), không hỏi tài xế.
  Phần cọc chưa thu dồn sang phần còn lại.
- Người tạo, người xác nhận giao dịch lưu ở `created_by`, `updated_by` của `payment_transaction`.

### Ai được thu

Tài xế được thu khi đủ cả các điều kiện sau:

- Là tài xế đang giữ đơn (`activeHandlerDriverId`).
- Đơn ở trạng thái Đang cứu hộ hoặc Hoàn thành.
- Không ở vai trò Chỉ báo giá.
- Đơn đã có phí phải thu.

Người khác mở màn Thanh toán chỉ xem được, không có ô nhập và nút phương thức.

---

## 2. Cách tính tiền

| Trường | Cách tính |
|---|---|
| Phí phải thu | Phí ước tính + chi phí phát sinh + VAT |
| Đã cọc | Tổng DEPOSIT thành công (từ CMS) |
| Đã thanh toán | Tổng giao dịch SUCCESS (gồm cả cọc) |
| Đang chờ | Tổng giao dịch FINAL đang PENDING |
| Còn lại | Phí phải thu − Đã thanh toán |
| Số còn phải thu (gán được) | Còn lại − Đang chờ |
| Tiền hoàn | Đã thanh toán − Phí phải thu, nếu dương |

Trạng thái thanh toán của đơn:

- **Chưa thanh toán**: chưa có tiền nào thành công.
- **Thanh toán một phần**: đã thu một phần.
- **Đã thanh toán**: đã thu đủ.

Khách trả thừa thì hiện Tiền hoàn.
Tổng đài hoàn cho khách, tài xế không trả lại tại chỗ.

---

## 3. Phương thức thanh toán

| Phương thức | Mã | Cách hoạt động |
|---|---|---|
| Ứng dụng VETC | `PUSH_ORDER` | Đẩy yêu cầu thanh toán lên App VETC của khách. Khách tự trả bằng ví hoặc thẻ. |
| Mã QR | `QRCODE` | Tạo mã QR, tài xế đưa màn hình cho khách quét. Mã hết hạn sau 15 phút. |
| Tiền mặt | `CASH` | Tài xế nhận tiền, chụp ảnh bằng chứng rồi xác nhận. |

- Ứng dụng VETC và Mã QR cần đơn có SĐT khách và biển số.
  Thiếu thì hai nút này bị khóa, có dòng giải thích.
- Tiền mặt luôn dùng được.

### Trạng thái giao dịch

| Trạng thái | Nhãn |
|---|---|
| `PENDING` | Đang chờ |
| `SUCCESS` | Thành công |
| `CANCELLED` | Đã hủy |
| `FAILED` | Thất bại |

Tài xế chỉ hủy được giao dịch PENDING do chính mình tạo.

---

## 4. Luồng màn hình

```
Màn gốc (Cứu hộ / Chỉ đường / Chi tiết đơn)
  └─ Thanh toán  /payments/:orderId
       ├─ Chọn phương thức → modal xác nhận → Giao dịch  /payments/:orderId/txn/:txnId
       │     ├─ Kiểm tra trạng thái / Đã thu tiền mặt → Thanh toán thành công  …/txn/:txnId/success
       │     │     ├─ Còn tiền: Thu tiếp → Thanh toán   |   Để sau → màn gốc
       │     │     └─ Đã đủ: Hoàn tất → Đã thu đủ  /payments/:orderId/done
       │     └─ Hủy giao dịch → về Thanh toán
       └─ Lịch sử giao dịch → giao dịch Đang chờ
```

Mọi bước bên trong `/payments` dùng `replace`.
Nút back trên màn Thanh toán về đúng màn đã mở Thanh toán (xem mục 6).

### 4.1. Lối vào

- **Màn Cứu hộ**: nút icon Thanh toán ở hàng nút dưới sheet, luôn hiện.
- **Màn Chỉ đường**: nút Thanh toán.
- **Chi tiết đơn**:
  - Đơn đang xử lý: nút icon Thanh toán ở footer.
  - Đơn đã hoàn thành và tài xế là người giữ đơn: nút "Thanh toán" chính ở footer.
- **Sau khi bấm Hoàn thành cứu hộ**: nếu còn tiền phải thu, app tự mở Thanh toán (`?from=complete`) trước bước đánh giá khách.

### 4.2. Màn Thanh toán

- **Header**: tiêu đề "Thanh toán", chip trạng thái thanh toán, mã đơn · biển số (ví dụ `RSA240215088 · 51F98765`).
- **Khung tóm tắt**: Phí phải thu, Đã cọc, Đã thanh toán, Đang chờ (nếu có), Tiền hoàn (nếu có), Còn lại.
- **Số còn phải thu**: số lớn.
- **Số tiền giao dịch**:
  - Tự điền bằng số còn phải thu.
  - Nhập nhỏ hơn để chia nhiều lần thu.
  - Lỗi nếu bằng 0 hoặc lớn hơn số còn phải thu.
- **Phương thức thanh toán**: 3 nút ngang hàng.
  Bấm một nút → modal xác nhận (mục 4.3).
- **Lịch sử giao dịch**:
  - Chỉ giao dịch do tài xế tạo.
  - Chỉ dòng Đang chờ bấm vào được.
  - Dòng Thành công / Đã hủy chỉ để xem.
- **Khi mở sau Hoàn thành cứu hộ**: thêm thông báo số còn lại và nút "Khách trả sau" / "Xong".

Các trường hợp không có form:

- Đơn đã thanh toán đủ.
- Đã gán hết số còn phải thu: hủy một giao dịch đang chờ nếu muốn tạo dòng khác.

### 4.3. Modal xác nhận phương thức

Chống bấm nhầm.
Chưa tạo giao dịch cho tới khi tài xế xác nhận.

| Phương thức | Tiêu đề | Nút xác nhận |
|---|---|---|
| Ứng dụng VETC | Đẩy thanh toán lên Ứng dụng VETC? | Đẩy thanh toán |
| Mã QR | Tạo mã QR thanh toán? | Tạo mã QR |
| Tiền mặt | Thu bằng tiền mặt? | Thu tiền mặt |

Modal có khung "Số tiền giao dịch" và nút "Quay lại".

### 4.4. Màn Giao dịch

Phần chung:

- Tiêu đề: phương thức · loại (ví dụ "QR · Còn lại").
- Chip trạng thái, số tiền.
- Dòng `hh:mm dd/mm/yyyy - username` của người tạo.

Footer khi giao dịch đang chờ và do tài xế tạo:

- Trái: "Hủy giao dịch" (viền đỏ).
- Phải: nút chính theo phương thức.

**Mã QR**

- Mã QR chỉ hiện khi giao dịch đang chờ.
- Khối đếm ngược "Mã hết hạn sau mm:ss" cỡ lớn.
  Còn dưới 2 phút thì chuyển màu cam.
- Hết hạn: mã mờ đi, nút chính thành "Tạo lại mã".
  Tạo lại mã không sinh giao dịch mới.
- Nút chính: "Kiểm tra trạng thái".
- App tự kiểm tra mỗi 5 giây trong 10 phút đầu.

**Ứng dụng VETC**

- Khung "Đã đẩy thanh toán cho khách hàng": Khách hàng nhận (SĐT che bớt), Thời điểm đẩy.
- Khối "Khách chưa nhận được thông báo?" với nút "Đẩy lại".
  Chờ 60 giây giữa hai lần đẩy.
- Nút chính: "Kiểm tra trạng thái".

**Tiền mặt**

- Ảnh bằng chứng thanh toán: bắt buộc ít nhất 1 ảnh, tối đa 5.
- Nút "Chụp ảnh" mở màn camera dùng chung với ảnh cứu hộ:
  - Khung căn biên nhận, bộ đếm 1/5.
  - Đóng dấu thời gian, vị trí, tài xế lên ảnh.
  - Chụp liên tiếp, tự đóng khi đủ 5 ảnh.
  - Không có quyền camera: vẫn chọn được ảnh từ thư viện.
- Nút chính "Đã thu tiền mặt" chỉ bấm được khi có ảnh.
  Bấm → modal "Xác nhận đã thu tiền mặt?" → SUCCESS ngay.

**Hộp hủy giao dịch**

- Tiêu đề "Hủy giao dịch đang chờ?".
- Nội dung: khách sẽ không thanh toán được giao dịch này nữa, các giao dịch khác giữ nguyên.
- Khung phương thức + số tiền.
- Nút "Giữ lại" / "Hủy giao dịch".
- Hủy xong về màn Thanh toán, ô số tiền điền lại số vừa hủy.

### 4.5. Màn Thanh toán thành công

Hiện sau "Kiểm tra trạng thái" báo đã trả, hoặc sau khi xác nhận tiền mặt.

- Icon tích lớn, "Thanh toán thành công", số tiền, mã đơn.
- Khung thông tin: Phương thức, Khách trả bằng (Ứng dụng VETC), Khách hàng nhận (Ứng dụng VETC), Thời gian, Người tạo, Mã giao dịch, Đơn còn lại.
- **Còn tiền phải thu**: nút "Để sau" (về màn gốc) và "Thu tiếp {số còn lại}".
- **Đã thu đủ**: nút "Hoàn tất" → màn Đã thu đủ.

### 4.6. Màn Đã thu đủ

- "Đã thu đủ phần còn lại".
  Khách đã nhận SMS và thông báo trên App VETC.
- Danh sách giao dịch thành công.
- Nút "Đánh giá khách hàng" (nếu đang chờ đánh giá) hoặc "Về trang chủ".

### 4.7. Trạng thái thanh toán ở màn khác

- **Quản lý đơn**: thẻ đơn có chip trạng thái thanh toán bên phải hàng dịch vụ.
  Đơn chưa có phí thì không hiện.
- **Chi tiết đơn**: khung "Thanh toán" thay cho khung chi phí cũ.

---

## 5. Màn Cứu hộ: vuốt lên xem chi tiết

- Bỏ nút "Chi tiết đơn".
- Vuốt sheet lên:
  - Sheet cao dần theo ngón tay.
  - Bản đồ thu lại, tâm vẫn ở giữa vùng còn thấy, mờ dần.
- Thả tay:
  - Kéo quá 28% quãng còn lại, hoặc vuốt nhanh → sheet lên kín màn rồi mở Chi tiết đơn.
  - Chưa đủ → sheet trượt về chỗ cũ.
- Chạm thanh xám trên đầu sheet cũng mở chi tiết.
- Chạm thường vẫn bấm được các nút trong sheet (chỉ tính là vuốt khi kéo quá 6px).

Hook dùng chung: `src/hooks/useExpandSheet.ts`.

---

## 6. Nút back trong cụm Thanh toán

- Khi mở Thanh toán, app ghi màn gốc và độ dài lịch sử vào `sessionStorage` (`paymentsEntry`).
- Back trên màn Thanh toán:
  - Lịch sử vẫn khớp → lùi 1 bước.
  - Lịch sử đã lệch (tải lại app, mở bằng link) → chuyển thẳng tới màn gốc.
  - Không biết màn gốc → về Chi tiết đơn (hoặc Trang chủ nếu mở sau Hoàn thành).
- Màn Giao dịch không tìm thấy giao dịch: có header, nút back và nút "Về màn Thanh toán".

---

## 7. Mô hình dữ liệu (mock)

`PaymentTxn` trong `src/data/payments.ts`:

| Trường | Ý nghĩa |
|---|---|
| `id`, `orderId` | Mã giao dịch, mã đơn |
| `paymentType` | `DEPOSIT` / `FINAL` |
| `kind` | `PUSH_ORDER` / `QRCODE` / `CASH` |
| `amount`, `state` | Số tiền, trạng thái |
| `paymentSource` | `CMS` / `PUSH_ORDER` / `DRIVER_APP` |
| `paymentMethod` | Cách khách trả thực tế: `QRCODE` / `CASH` / `EWALLET` / `CREDIT_CARD` |
| `createdAt`, `createdByType`, `createdById`, `createdByName` | Thời gian và người tạo (`OSA` / `DRIVER`) |
| `qrCode`, `qrExpireAt` | Mã QR và hạn |
| `pushedAt`, `lastCheckedAt` | Lần đẩy App, lần kiểm tra cuối |
| `photos` | Ảnh bằng chứng tiền mặt |
| `doneAt`, `confirmedById`, `cancelNote` | Thời điểm xong, người xác nhận, lý do hủy |

---

## 8. Giới hạn của bản demo

- Dữ liệu giao dịch nằm trong bộ nhớ, mất khi tải lại app.
- Chưa nối cổng thanh toán.
  "Kiểm tra trạng thái" luôn coi là khách đã trả.
  Khi nối API thật: chỉ mở màn thành công khi API báo đã thanh toán, còn lại giữ màn giao dịch và cập nhật "Kiểm tra lần cuối".
- Username tổng đài hiện là `tongdai` (giá trị tạm).
- Màn Demo có nút "Hiện thông báo" cho thông báo ứng tiền (`AdvanceArrivalNotice`).

---

## 9. File liên quan

| File | Nội dung |
|---|---|
| `src/data/payments.ts` | Store, luật nghiệp vụ, định dạng |
| `src/components/PaymentParts.tsx` | Khung tóm tắt, chip, dòng lịch sử, mã QR, hộp xác nhận |
| `src/pages/PaymentCollectPage.tsx` | Màn Thanh toán |
| `src/pages/PaymentTxnPage.tsx` | Màn Giao dịch |
| `src/pages/PaymentTxnSuccessPage.tsx` | Màn Thanh toán thành công |
| `src/pages/PaymentDonePage.tsx` | Màn Đã thu đủ |
| `src/payment.css` | Style của luồng thanh toán |
| `src/hooks/useExpandSheet.ts` | Vuốt sheet lên ở màn Cứu hộ |
| `src/components/RescueCameraCapture.tsx` | Màn camera dùng chung, thêm chọn thư viện khi lỗi quyền |
