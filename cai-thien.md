# Đề xuất cải thiện: Công cụ Cây Nhị Phân, BST & AVL

Các nhận xét dựa trên việc đọc `index.html`, `script.js` và `style.css`, chưa chạy thử trên trình duyệt.
Mức ưu tiên: **P1** nên làm trước, **P2** nên làm, **P3** làm khi rảnh.

## 1. Thêm nút (P1)

**Hiện trạng:** muốn thêm một số phải tạo bóng rồi kéo (hoặc bấm chọn rồi bấm) vào khe L/R. Cách này hợp để tự luyện, nhưng không tự tìm vị trí theo quy tắc BST.

**Đề xuất:**
- Thêm ô `Nhập số… [Thêm]` trên thanh công cụ, nhấn Enter để chèn. Dùng lại `insertBST` / `insertAVL`.
- Cho nhập nhiều số một lúc (`15 8 27`), chèn lần lượt.
- Mô phỏng đường đi: tô sáng từng nút được so sánh, kèm chú thích như `35 < 41 → sang trái`.
- Báo rõ khi số đã tồn tại (hiện `insertBST` lặng lẽ bỏ qua).
- Giữ khe L/R làm chế độ "Tự lắp cây".
- Cập nhật ô dãy số sau khi thêm/xóa, hoặc ghi rõ đó chỉ là dãy ban đầu. Hiện bấm "Dựng cây" lại sẽ mất các thay đổi.

## 2. Xóa nút và cân bằng cho trực quan (P1)

**Hiện trạng:**
- Đúp chuột hoặc chuột phải là xóa ngay, không xem trước.
- Xóa, thế mạng và tất cả phép xoay diễn ra trong một lần vẽ lại. Người học không thấy cây trước và sau.
- Phần giải thích nằm trong khung nhỏ (cao tối đa 175px) ở sidebar, xa chỗ đang nhìn.
- Nút được tô sáng chỉ 1,8 giây, mọi vai trò cùng một màu.
- Nhãn "2 trường hợp xử lý" cộng chung trường hợp xóa và số phép xoay, dễ hiểu nhầm.

**Đề xuất:**

**a. Bấm vào nút để mở menu nhỏ** gồm `Xóa` và `Hủy`, kèm dự báo: "Nút 41 có 2 con → TH3, thế mạng là 50".

**b. Chạy từng bước**, có nút `◀ Trước`, `Tiếp ▶`, `Tự chạy`, `Bỏ qua`:

| Bước | Trên cây | Chú thích |
|---|---|---|
| 1 | Nút cần xóa tô đỏ | Xác định TH1 / TH2 / TH3 |
| 2 | Nút thế mạng tô cam, vẽ đường đi tới nó | "Nhỏ nhất cây con phải" |
| 3 | Giá trị bay lên thay chỗ | Đổi giá trị |
| 4 | Nút cũ mờ dần rồi biến mất | Xóa nút thế mạng |
| 5 | Nút mất cân bằng viền đỏ, hiện BF | "BF = +2 → LR" |
| 6 | Các nút trượt sang vị trí mới | Mỗi phép xoay là một bước (LR, RL tách 2 bước) |

**c. Đặt thẻ chú thích ngay trên vùng vẽ**, mỗi lúc chỉ giải thích bước hiện tại. Lịch sử đầy đủ vẫn có thể mở xem.

**d. Xem lại "Trước / Sau"** của thao tác gần nhất.

**Gợi ý kỹ thuật:** tách thuật toán khỏi phần vẽ. Hàm xóa trả về danh sách bước `{cây tại bước đó, nút cần tô, chú thích}`, rồi một trình phát hiển thị lần lượt. Dùng lại được cho cả thêm nút. Để nút trượt mượt, cần giữ và cập nhật phần tử SVG theo `node.id` thay vì xóa hết bằng `innerHTML = ""` trong `renderTree()`.

## 3. Tối giản menu (P2)

**Hiện trạng:** 4 mục xếp chồng, 3 mục mở sẵn. "Cân bằng" xuất hiện 2 lần. "Tạo bóng" và "Làm mới" cùng gọi một hàm. Danh sách "Cách dựng cây" trộn loại cây (BST, AVL) với kiểu dữ liệu đầu vào (NLR, LRN, theo mức).

**Đề xuất bố cục:**

```
Thanh công cụ: [Số…][Thêm]  [Cân bằng] [Hoàn tác] [Xóa cây]  [Xuất ảnh ▾] [⚙]

Sidebar:
  Loại cây:    (BST) (AVL)
  Dãy số:      [______________]
  Đọc dãy là:  [Chèn lần lượt ▾]
  [ Dựng cây ]
  ▸ Kết quả duyệt
```

- Đưa "Thế mạng xóa" và "Hiện BF" vào ⚙.
- Đưa "Xuất ảnh" (nền, tải PNG, copy) vào một nút thả xuống.
- Chuyển bảng tóm tắt 3 trường hợp xóa vào nút `?`.
- Thu gọn khay bóng thành chế độ "Luyện tập", mặc định ẩn.

## 4. Lỗi và điểm dễ gây nhầm (nên sửa cùng lúc)

| Ưu tiên | Vấn đề | Cách sửa |
|---|---|---|
| P1 | Gắn bóng vào cây rồi Hoàn tác thì bóng không quay lại khay, vì undo chỉ lưu cây | Lưu cả `poolBalls`, `answerBalls` vào `undoStack` |
| P1 | Dãy có số trùng: cây BST bỏ số trùng nhưng vẫn tạo đủ bóng | Lọc trùng và thông báo |
| P1 | Cây lắp tay sai thứ tự BST: bấm "Cân bằng" sẽ dựng lại toàn bộ mà không hỏi | Hỏi xác nhận trước |
| P2 | Cây lắp tay sai thứ tự BST vẫn được giải thích xóa theo quy tắc BST | Cảnh báo "Cây chưa đúng BST" |
| P2 | Xóa nút gốc có 1 con vẫn ghi "Nối trực tiếp nút cha" | Viết câu riêng cho trường hợp xóa gốc |
| P2 | "Cân bằng" cây lệch nhiều dùng xoay lặp nhiều lượt, BF có thể lớn hơn ±2 và kết quả có thể khác cách làm trong giáo trình (cân bằng sau mỗi lần chèn) | Ghi chú rõ, hoặc cho chọn "Dựng lại bằng AVL" |
| P3 | Hai lần tô sáng liên tiếp: hẹn giờ cũ có thể tắt sớm lần mới | `clearTimeout` trước khi đặt mới |
| P3 | Bấm "Cân bằng" khi cây đã cân bằng vẫn thêm một mốc Hoàn tác | Chỉ `pushUndo()` khi cây thay đổi |

## 5. Điện thoại và màn hình nhỏ (P3)

- Sidebar rộng cố định 340px và CSS chưa có `@media`. Nên chuyển thành ngăn kéo trên màn hình hẹp.
- Kéo cây chỉ xử lý sự kiện chuột, và kéo bóng dùng drag-and-drop của HTML5. Nên chuyển sang Pointer Events.

## Thứ tự thực hiện gợi ý

1. Sửa các lỗi P1 ở mục 4.
2. Tách thuật toán thành danh sách bước.
3. Làm trình phát từng bước cho xóa và cân bằng.
4. Thêm chức năng thêm nút, dùng chung trình phát.
5. Sắp xếp lại menu.
6. Hỗ trợ điện thoại.
