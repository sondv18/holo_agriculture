// SPDX-License-Identifier: GPL-3.0-or-later
// Bản dịch tiếng Anh của module Hướng dẫn. Khóa = câu tiếng Việt gốc (như packages/shared/src/i18n/en).
// Để riêng trong module để chép sang app HOLO khác chỉ cần chép cả thư mục onboarding/
const en: Record<string, string> = {
  // Giao diện chung
  'Hướng dẫn': 'Guide',
  'Hướng dẫn màn này': 'Guide for this screen',
  'Có gì mới': "What's new",
  'Tiếp': 'Next',
  'Trước': 'Back',
  'Xong': 'Done',
  'Đóng': 'Close',
  'Bước {current}/{total}': 'Step {current}/{total}',
  'Xem': 'Start',
  'Xem lại': 'Replay',
  'Đã xem': 'Viewed',
  'Có cập nhật': 'Updated',
  'Mới': 'New',
  'Tất cả hướng dẫn': 'All guides',
  'Hướng dẫn từng bước': 'Step-by-step guides',
  'Bấm "Xem" để được chỉ từng bước ngay trên màn hình. Chỉ liệt kê các màn tài khoản của bạn được dùng.':
    'Click "Start" for an on-screen walkthrough. Only screens your account can use are listed.',
  'Hiện lại hướng dẫn cho người mới': 'Show beginner guides again',
  'Đã bật lại hướng dẫn cho người mới.': 'Beginner guides are back on.',
  'Bật hướng dẫn và mẹo trên màn hình': 'Show on-screen guides and tips',
  'Tắt thì không tự hiện hướng dẫn, ẩn nút ❓ và danh sách việc cần làm. Lưu riêng trên máy này cho tài khoản của bạn.':
    'When off, guides no longer start on their own and the ❓ button and to-do list are hidden. Saved on this device for your account.',
  'Hướng dẫn đang tắt. Bật lại để dùng nút ❓ và danh sách việc cần làm.': 'Guides are turned off. Turn them on to use the ❓ button and the to-do list.',
  'Hướng dẫn đã bị tắt khi đóng gói phần mềm.': 'Guides were disabled when this build was made.',
  'Hướng dẫn nhanh (văn bản)': 'Quick guide (text)',
  'Bản hướng dẫn dạng chữ hiện có bằng tiếng Việt.': 'The text guide is currently available in Vietnamese only.',
  'Không mở được hướng dẫn trên màn này.': 'Could not open the guide on this screen.',
  'Màn này chưa có hướng dẫn từng bước. Xem tất cả hướng dẫn?': 'This screen has no walkthrough yet. See all guides?',
  // Checklist
  'Việc cần làm để bắt đầu': 'Getting started',
  'Bấm một việc để được hướng dẫn từng bước.': 'Click a task for a step-by-step walkthrough.',
  '{done}/{total} việc': '{done}/{total} tasks',
  'Thu gọn': 'Collapse',
  'Mở rộng': 'Expand',
  'Ẩn': 'Hide',
  'Hiện danh sách việc cần làm': 'Show the to-do list',
  'Đã ẩn danh sách việc cần làm. Mở lại ở trang Hướng dẫn.': 'To-do list hidden. Reopen it from the Guide page.',
  'Tuyệt vời! Bạn đã hoàn thành các bước bắt đầu.': 'Great! You have finished getting started.',
  'Điền thông tin cửa hàng': 'Fill in store details',
  'Thêm mặt hàng đầu tiên': 'Add your first product',
  'Nhập hàng theo lô': 'Receive stock by lot',
  'Khai báo mùa vụ': 'Set up a crop season',
  'Bán đơn hàng đầu tiên': 'Make your first sale',
  'Xem báo cáo': 'View reports',
  // Tour: Chào mừng
  'Chào mừng đến HOLO Agriculture': 'Welcome to HOLO Agriculture',
  'Làm quen menu, màn bán hàng và danh sách việc cần làm.': 'Get to know the menu, the sales screen and the to-do list.',
  'Hướng dẫn sẽ đi lần lượt qua các màn chính của cửa hàng vật tư nông nghiệp. Bấm "Tiếp" để xem, "Bỏ qua" để dừng; mở lại và tiếp tục bất cứ lúc nào ở mục Hướng dẫn.':
    'This guide walks through the main screens of your farm supply store. Click "Next" to continue or "Skip" to stop; reopen and resume any time from the Guide menu.',
  'Menu chính': 'Main menu',
  'Các màn được chia theo nhóm: Bán hàng & công nợ, Vật tư & kho, Quản trị. Bạn chỉ thấy các màn mà tài khoản được phép dùng.':
    'Screens are grouped into Sales & debts, Supplies & stock, and Admin. You only see the screens your account may use.',
  'Màn bán hàng (F1)': 'Sales screen (F1)',
  'Bấm đây hoặc phím F1 ở bất kỳ đâu để vào màn bán hàng.': 'Click here or press F1 anywhere to open the sales screen.',
  'Danh sách 6 việc tự đánh dấu khi bạn làm xong (tính từ dữ liệu cửa hàng). Bấm một việc để được hướng dẫn từng bước.':
    'Six tasks that tick themselves off as you complete them (based on your store data). Click a task for a step-by-step walkthrough.',
  'Cần trợ giúp?': 'Need help?',
  'Nút ❓ ở góc màn hình mở hướng dẫn từ màn đang xem đến hết, hoặc chỉ màn đó. Trang Hướng dẫn trong menu cho xem lại toàn bộ hoặc tiếp tục từ chỗ dừng.':
    'The ❓ button in the corner opens the guide from the current screen to the end, or for this screen only. The Guide page in the menu lets you replay everything or resume where you stopped.',
  // Tour: Cài đặt cửa hàng
  'Cài đặt cửa hàng': 'Store settings',
  'Thông tin in trên hóa đơn, số ngày cận hạn, hạn trả nợ và phí chậm trả.': 'Receipt details, near-expiry days, default due dates and late fees.',
  'Thông tin cửa hàng': 'Store details',
  'Điền số điện thoại, địa chỉ, mã số thuế và lời chào cuối hóa đơn. Các thông tin này được in trên hóa đơn và phiếu đối chiếu công nợ.':
    'Enter the phone number, address, tax code and receipt footer. They are printed on receipts and debt statements.',
  'Hạn dùng và công nợ mùa vụ': 'Expiry and seasonal credit',
  'Đặt số ngày báo cận hạn, số ngày hạn trả mặc định khi bán chịu ngoài mùa vụ và mức phí chậm trả (nếu cửa hàng có tính).':
    'Set the near-expiry warning, the default credit term for sales outside a season, and the late fee (if your store charges one).',
  'Lưu cài đặt': 'Save settings',
  'Bấm "Lưu cài đặt" sau khi sửa. Việc này trong danh sách tự đánh dấu xong khi đã có số điện thoại hoặc địa chỉ.':
    'Click "Save settings" after editing. This task ticks itself off once a phone number or address is set.',
  // Tour: Vật tư & hàng hóa
  'Vật tư & hàng hóa': 'Supplies & products',
  'Thêm giống, phân bón, thuốc BVTV, vật tư; đơn vị quy đổi Kg / Bao / Tấn; nhập từ Excel.':
    'Add seeds, fertilisers, pesticides and supplies; unit conversion Kg / Bag / Tonne; import from Excel.',
  'Hàng hóa, danh mục, đơn vị': 'Products, categories, units',
  'Ba thẻ để quản lý danh sách vật tư, nhóm hàng (danh mục) và đơn vị tính (Kg, Bao, Chai, Gói...).':
    'Three tabs to manage the product list, product groups (categories) and units (Kg, Bag, Bottle, Pack...).',
  'Tìm và lọc': 'Search and filter',
  'Gõ tên hàng, hoạt chất, mã hàng hoặc quét mã vạch; lọc theo loại hàng, danh mục, đang bán hoặc ngừng bán.':
    'Type a product name, active ingredient or code, or scan a barcode; filter by kind, category, active or discontinued.',
  'Nhập nhiều mặt hàng từ Excel': 'Import many products from Excel',
  'Tải file mẫu, điền danh sách hàng, xem trước rồi nhập một lần.': 'Download the template, fill in your products, preview and import in one go.',
  'Thêm mặt hàng': 'Add a product',
  'Bấm "Thêm sản phẩm" để mở form. Hướng dẫn sẽ tự đi tiếp khi form hiện ra.': 'Click "Add product" to open the form. The guide continues when the form appears.',
  'Thông tin mặt hàng': 'Product details',
  'Chọn loại hàng (giống, phân bón, thuốc BVTV, vật tư), nhập tên, đơn vị cơ bản và giá bán. Thêm đơn vị quy đổi (Bao 50 kg = 50 Kg) để bán lẻ hay bán bao đều trừ đúng kho. Bấm Lưu khi xong.':
    'Choose the kind (seed, fertiliser, pesticide, supply), enter the name, base unit and price. Add conversion units (50 kg Bag = 50 Kg) so loose and bagged sales both deduct stock correctly. Click Save when done.',
  // Tour: Nhập hàng theo lô
  'Nhập hàng & kho': 'Receiving & stock',
  'Phiếu nhập ghi số lô, hạn dùng, hóa đơn đại lý; xem tồn kho.': 'Receipts record lot numbers, expiry dates and supplier invoices; view stock.',
  'Tạo phiếu nhập': 'Create a receipt',
  'Mỗi lần nhập hàng từ đại lý / nhà cung cấp tạo một phiếu: chọn hàng, số lượng, giá nhập; hàng theo lô thì ghi số lô và hạn dùng. Có thể ghi nợ đại lý ngay trên phiếu.':
    'Each delivery from a distributor or supplier gets a receipt: pick products, quantities and costs; lot-tracked items need a lot number and expiry date. You can record it as owed to the distributor on the receipt.',
  'Xác nhận nhập kho': 'Confirm the receipt',
  'Đối chiếu hàng thực nhận với hóa đơn rồi bấm "Xác nhận nhập kho". Phiếu đã nhập kho không sửa được, chỉ hủy (tồn kho được trả lại).':
    'Check the goods against the invoice, then click "Confirm receipt". A confirmed receipt cannot be edited, only cancelled (stock is reversed).',
  'Tồn kho': 'Stock',
  'Số mặt hàng, giá trị tồn theo giá vốn và số hàng đã hết.': 'Number of products, stock value at cost and items out of stock.',
  'Hàng sắp hết': 'Running low',
  'Đánh dấu "Chỉ hàng hết / âm" để biết cần nhập gì trước vụ. Bấm vào một dòng để xem thẻ kho (lịch sử nhập, xuất).':
    'Tick "Only out of stock / negative" to see what to restock before the season. Click a row for its stock card (in/out history).',
  // Tour: Đại lý & nhà cung cấp
  'Đại lý & nhà cung cấp': 'Distributors & suppliers',
  'Đại lý & NCC': 'Distributors',
  'Nợ phải trả đại lý cấp 1, trả tiền, sổ nợ từng nhà cung cấp.': 'Amounts owed to distributors, payments and each supplier’s ledger.',
  'Tổng nợ phải trả': 'Total payable',
  'Tìm đại lý / nhà cung cấp; dòng bên cạnh cho biết tổng số tiền cửa hàng còn nợ.': 'Search distributors and suppliers; the line next to it shows the total your store still owes.',
  'Sổ nợ từng đại lý': 'Ledger per distributor',
  'Bấm vào một dòng để xem sổ nợ (phiếu nhập ghi nợ, tiền đã trả, trả hàng) và ghi một lần trả tiền.':
    'Click a row to see its ledger (receipts on credit, payments, returns) and record a payment.',
  // Tour: Lô & hạn dùng
  'Lô và hạn dùng': 'Lots and expiry',
  'Lô & hạn dùng': 'Lots & expiry',
  'Lô hết hạn, cận hạn, cách ly / thu hồi; truy vết lô đã bán cho ai.': 'Expired, near-expiry, quarantined or recalled lots; trace who bought a lot.',
  'Lô cần xử lý': 'Lots needing action',
  'Số lô hết hạn còn tồn (không bán được, cần trả đại lý hoặc hủy), lô cận hạn và lô đang cách ly / thu hồi.':
    'Expired lots still in stock (cannot be sold; return to the distributor or dispose), near-expiry lots and quarantined / recalled lots.',
  'Lọc lô': 'Filter lots',
  'Xem lô cần chú ý, cận hạn, hết hạn hoặc tất cả lô còn tồn; tìm theo tên hàng, hoạt chất hoặc số lô.':
    'Show lots needing attention, near-expiry, expired or all lots in stock; search by product, active ingredient or lot number.',
  'Chi tiết và truy vết lô': 'Lot details and tracing',
  'Bấm vào một lô để xem lô nhập từ phiếu nào, đã bán cho nông hộ nào; cách ly, thu hồi, trả đại lý hoặc lập biên bản hủy ngay trên lô (cần quyền tương ứng).':
    'Click a lot to see which receipt it came from and which farmers bought it; quarantine, recall, return to the distributor or record a disposal right there (with the matching permission).',
  'Xuất Excel tồn theo lô': 'Export stock by lot to Excel',
  'Tải danh sách lô đang lọc về máy để lưu trữ hoặc gửi kiểm tra.': 'Download the filtered lot list to keep or send for inspection.',
  // Tour: Mùa vụ
  'Mùa vụ': 'Crop seasons',
  'Khai báo vụ (Đông Xuân, Hè Thu...) và hạn trả nợ cuối vụ cho đơn bán chịu.': 'Set up seasons (winter-spring, summer-autumn...) and the end-of-season due date for credit sales.',
  'Vụ hiện tại': 'Current season',
  'Đơn bán chịu tự gắn vào vụ bao trùm ngày bán và lấy hạn trả nợ của vụ đó.': 'Credit sales are linked to the season covering the sale date and take that season’s due date.',
  'Thêm mùa vụ': 'Add season',
  'Nhập tên vụ, ngày bắt đầu, ngày kết thúc và hạn trả nợ (thường sau thu hoạch).': 'Enter the season name, start and end dates and the debt due date (usually after harvest).',
  'Danh sách vụ': 'Season list',
  'Các vụ đã khai báo. Người có quyền quản lý mùa vụ bấm vào một dòng để sửa.': 'Seasons set up so far. Users who can manage seasons click a row to edit it.',
  // Tour: Nông hộ & công nợ
  'Nông hộ & công nợ': 'Farmers & debts',
  'Hồ sơ nông hộ, hạn mức nợ, thu nợ, nông sản trừ nợ, in đối chiếu công nợ.': 'Farmer profiles, credit limits, debt collection, produce offsets and printed statements.',
  'Thêm nông hộ': 'Add a farmer',
  'Nhập tên, số điện thoại, vùng / xã / ấp, cây trồng, diện tích và hạn mức nợ; khách đang nợ từ trước thì ghi nợ đầu kỳ. Bán chịu vượt hạn mức cần quản lý duyệt.':
    'Enter the name, phone, area / commune / hamlet, crops, acreage and credit limit; record any existing debt as an opening balance. Credit sales over the limit need a manager’s approval.',
  'Tìm khách': 'Find a customer',
  'Tìm theo tên, số điện thoại, mã khách; lọc theo vùng hoặc chỉ khách đang nợ.': 'Search by name, phone or code; filter by area or show only customers who owe money.',
  'Mở hồ sơ một nông hộ': 'Open a farmer’s profile',
  'Bấm vào một khách để xem các khoản nợ theo vụ và hạn trả. Hướng dẫn sẽ tự đi tiếp khi hồ sơ mở ra.':
    'Click a customer to see debts by season and due date. The guide continues when the profile opens.',
  'Dư nợ và hạn mức': 'Balance and credit limit',
  'Số đang nợ, hạn mức, vùng và cây trồng. Các thẻ bên dưới: khoản nợ & hạn trả, sổ công nợ, lịch sử mua hàng.':
    'Amount owed, credit limit, area and crops. Tabs below: debts & due dates, debt ledger, purchase history.',
  'Thu nợ và đối chiếu': 'Collect and reconcile',
  'Thu nợ (trừ khoản cũ trước), nhận nông sản trừ nợ (chỉ ghi giá trị), ghi phí chậm trả, điều chỉnh nợ và in phiếu đối chiếu công nợ khổ A4 — tùy quyền của tài khoản.':
    'Collect payments (oldest debts first), accept produce against debt (value only), post late fees, adjust debt and print an A4 debt statement — depending on your permissions.',
  // Tour: Bán hàng
  'Bán hàng': 'Sales',
  'Tìm hàng, bán theo bao hoặc lẻ, xuất lô hạn gần trước, bán chịu theo vụ, thanh toán và in lại.':
    'Find products, sell by the bag or loose, earliest expiry first, seasonal credit, payment and reprint.',
  'Mở ca trước khi bán': 'Open a shift before selling',
  'Nhập tiền mặt đang có trong két rồi bấm "Mở ca". Hướng dẫn sẽ tự đi tiếp khi ca đã mở.': 'Enter the cash in the drawer and click "Open shift". The guide continues once the shift is open.',
  'Tìm hàng (F3)': 'Find products (F3)',
  'Quét mã vạch hoặc gõ tên hàng, hoạt chất, mã hàng rồi Enter để thêm vào đơn. Phím F3 đưa con trỏ về ô này.':
    'Scan a barcode or type a product name, active ingredient or code and press Enter to add it. F3 puts the cursor back here.',
  'Nhiều đơn cùng lúc (F2)': 'Several orders at once (F2)',
  'Mỗi tab là một đơn đang bán dở. F2 tạo đơn mới, Ctrl+Tab chuyển đơn: khách chưa xong vẫn phục vụ được khách khác.':
    'Each tab is an order in progress. F2 opens a new one, Ctrl+Tab switches: serve another customer while one is still deciding.',
  'Đơn hàng theo đơn vị và lô': 'Order lines by unit and lot',
  'Đổi đơn vị trên từng dòng (Kg, Bao, Tấn), kho tự quy đổi. Hàng theo lô tự lấy lô hạn gần trước và chặn lô hết hạn, cách ly hoặc thu hồi. Sửa số lượng bằng +/-, bấm vào đơn giá để giảm giá dòng.':
    'Change the unit on each line (Kg, Bag, Tonne) and stock converts automatically. Lot-tracked items take the earliest expiry first and block expired, quarantined or recalled lots. Use +/- for quantity; click the price for a line discount.',
  'Chọn nông hộ (F4)': 'Choose a farmer (F4)',
  'Gắn khách để ghi nợ và theo dõi lịch sử mua. Không chọn = khách lẻ.': 'Attach a customer to sell on credit and track purchases. None = walk-in customer.',
  'Mùa vụ và hạn trả': 'Season and due date',
  'Đơn bán chịu gắn vào vụ hiện tại và lấy hạn trả của vụ; có thể đổi vụ hoặc hạn trả ngay tại đây.': 'A credit sale is linked to the current season and its due date; change the season or due date right here.',
  'Tổng tiền và giảm giá đơn (F8)': 'Total and order discount (F8)',
  'Kiểm tra số tiền khách cần trả. F8 giảm giá cả đơn; vượt hạn mức sẽ cần quản lý nhập PIN.': 'Check the amount due. F8 discounts the whole order; going over the limit needs a manager PIN.',
  'Thanh toán (F9)': 'Pay (F9)',
  'Tiền mặt (tự tính tiền thừa), chuyển khoản VietQR, thẻ, kết hợp hoặc ghi nợ cho nông hộ.': 'Cash (change calculated), VietQR transfer, card, split payment or on credit to the farmer.',
  'In lại đơn trước (F10)': 'Reprint last order (F10)',
  'Khách cần thêm một bản hóa đơn? Bấm đây hoặc F10.': 'Customer needs another copy? Click here or press F10.',
  'Phím tắt': 'Shortcuts',
  'Các phím tắt luôn hiện ở đây. Thuộc vài phím là bán nhanh hơn nhiều.': 'Shortcuts are always shown here. Learning a few makes selling much faster.',
  // Tour: Nợ đến hạn & quá hạn
  'Nợ đến hạn & quá hạn': 'Due & overdue debts',
  'Nợ đến hạn': 'Due debts',
  'Nợ theo nhóm tuổi nợ, theo vụ và vùng; phí chậm trả tạm tính; xuất Excel.': 'Debts by age bucket, season and area; estimated late fees; Excel export.',
  'Lọc theo vụ và vùng': 'Filter by season and area',
  'Chọn mùa vụ, vùng / ấp hoặc chỉ các khoản đã quá hạn để đi thu nợ cuối vụ.': 'Pick a season, area / hamlet or only overdue items to plan end-of-season collection.',
  'Tuổi nợ': 'Debt age',
  'Tổng nợ chưa đến hạn, quá hạn 1–30, 31–90, trên 90 ngày và phí chậm trả tạm tính (chưa ghi sổ). Bấm một dòng bên dưới để mở hồ sơ nông hộ.':
    'Totals not yet due, 1–30, 31–90 and over 90 days overdue, plus estimated late fees (not yet posted). Click a row below to open the farmer’s profile.',
  'Xuất Excel': 'Export to Excel',
  'Tải danh sách nợ đang lọc để đi thu hoặc gửi kế toán.': 'Download the filtered debt list for collection or for your accountant.',
  // Tour: Báo cáo
  'Báo cáo': 'Reports',
  'Doanh thu, lãi gộp, công nợ, đơn hủy, hàng tồn chậm; xuất Excel.': 'Revenue, gross profit, debts, voids, slow-moving stock; Excel export.',
  'Các loại báo cáo': 'Report types',
  'Doanh thu và lãi gộp, công nợ khách hàng, đơn hủy, hàng tồn chậm.': 'Revenue and gross profit, customer debts, voided orders, slow-moving stock.',
  'Khoảng ngày và cách nhóm': 'Date range and grouping',
  'Chọn hôm nay, tuần, tháng hoặc khoảng tùy ý; nhóm theo ngày, sản phẩm, danh mục, nhân viên hoặc hình thức thanh toán.':
    'Pick today, this week, this month or a custom range; group by day, product, category, staff or payment method.',
  'Số liệu tổng': 'Totals',
  'Doanh thu thuần, lãi gộp, bán ghi nợ và đơn hủy trong khoảng đã chọn.': 'Net revenue, gross profit, credit sales and voids in the selected range.',
  'Xuất Excel / CSV': 'Export Excel / CSV',
  'Tải báo cáo về máy để gửi kế toán hoặc lưu trữ.': 'Download the report for your accountant or records.',
  // Tour: In hóa đơn
  'In hóa đơn': 'Receipt printing',
  'Khổ giấy, in im lặng, in lại hóa đơn đã bán.': 'Paper size, silent printing, reprinting past receipts.',
  'Cài đặt in': 'Print settings',
  'Chọn khổ giấy 80 mm hoặc 58 mm. Bật "In im lặng" để in thẳng ra máy in mặc định, không hiện hộp thoại.':
    'Choose 80 mm or 58 mm paper. Turn on "Silent printing" to print straight to the default printer without a dialog.',
  'In lại hóa đơn đã bán': 'Reprint a past receipt',
  'Bấm vào một đơn để xem chi tiết và in lại. Ở màn bán hàng, F10 in lại đơn vừa bán.': 'Click an order to see details and reprint. On the sales screen, F10 reprints the last order.',
  // Hành trình
  'Hướng dẫn đầy đủ': 'Complete walkthrough',
  'Đi lần lượt qua các màn chính, từ cài đặt cửa hàng, nhập hàng theo lô, mùa vụ, công nợ nông hộ tới bán hàng và báo cáo.':
    'Goes through the main screens in order, from store settings, receiving by lot, seasons and farmer debts to selling and reports.',
  'Tổng quan': 'Overview',
  'Tiếp: {screen} →': 'Next: {screen} →',
  'Màn {screen}/{screens} · Bước {current}/{total}': 'Screen {screen}/{screens} · Step {current}/{total}',
  'Bỏ qua': 'Skip',
  'Dừng hướng dẫn': 'Stop the guide',
  'Xem toàn bộ từ đầu': 'Start from the beginning',
  'Tiếp tục từ chỗ dừng': 'Continue where you left off',
  'Đang dừng ở: {screen}': 'Stopped at: {screen}',
  'Từ màn này đến hết': 'From this screen to the end',
  'Chỉ màn này': 'This screen only',
  'Hướng dẫn theo từng màn': 'Guides by screen',
  'Xem lại một màn riêng lẻ.': 'Replay a single screen.',
  'Chạy liền mạch qua {n} màn; màn tài khoản của bạn không dùng sẽ tự bỏ qua.': 'Runs through {n} screens in one go; screens your account cannot use are skipped.',
};

export default en;
