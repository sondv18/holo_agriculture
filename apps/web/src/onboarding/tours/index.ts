// SPDX-License-Identifier: GPL-3.0-or-later
// Nội dung các tour của HOLO Agriculture. Chỉ là dữ liệu: câu tiếng Việt gốc (dịch ở ../i18n.en.ts) + tên data-tour.
// Thêm tour mới: viết một TourDef, thêm vào TOURS, gắn data-tour="..." vào JSX của màn tương ứng,
// thêm bản dịch tiếng Anh vào ../i18n.en.ts. onboarding.test.ts tự kiểm tra selector có trong mã nguồn.
// Nguyên tắc nội dung: phần mềm chỉ ghi nhận, không tư vấn liều lượng / cách dùng thuốc BVTV, phân bón (BR-20).
import type { ChecklistItemDef, JourneyDef, TourDef } from '../types.ts';

const welcome: TourDef = {
  id: 'welcome',
  title: 'Chào mừng đến HOLO Agriculture',
  screen: 'Tổng quan',
  summary: 'Làm quen menu, màn bán hàng và danh sách việc cần làm.',
  routes: ['/'],
  steps: [
    {
      title: 'Chào mừng đến HOLO Agriculture',
      body: 'Hướng dẫn sẽ đi lần lượt qua các màn chính của cửa hàng vật tư nông nghiệp. Bấm "Tiếp" để xem, "Bỏ qua" để dừng; mở lại và tiếp tục bất cứ lúc nào ở mục Hướng dẫn.',
    },
    {
      target: ['nav-main', 'nav-mobile-menu'],
      title: 'Menu chính',
      body: 'Các màn được chia theo nhóm: Bán hàng & công nợ, Vật tư & kho, Quản trị. Bạn chỉ thấy các màn mà tài khoản được phép dùng.',
      side: 'right',
    },
    {
      target: 'nav-pos',
      device: 'desktop',
      optional: true, // kế toán công nợ không có quyền bán hàng => không có nút này
      title: 'Màn bán hàng (F1)',
      body: 'Bấm đây hoặc phím F1 ở bất kỳ đâu để vào màn bán hàng.',
      side: 'bottom',
    },
    {
      target: 'onb-checklist',
      route: '/',
      optional: true,
      title: 'Việc cần làm để bắt đầu',
      body: 'Danh sách 6 việc tự đánh dấu khi bạn làm xong (tính từ dữ liệu cửa hàng). Bấm một việc để được hướng dẫn từng bước.',
      side: 'bottom',
    },
    {
      target: 'onb-help',
      title: 'Cần trợ giúp?',
      body: 'Nút ❓ ở góc màn hình mở hướng dẫn từ màn đang xem đến hết, hoặc chỉ màn đó. Trang Hướng dẫn trong menu cho xem lại toàn bộ hoặc tiếp tục từ chỗ dừng.',
      side: 'left',
    },
  ],
};

const storeInfo: TourDef = {
  id: 'store-info',
  title: 'Cài đặt cửa hàng',
  screen: 'Cài đặt cửa hàng',
  summary: 'Thông tin in trên hóa đơn, số ngày cận hạn, hạn trả nợ và phí chậm trả.',
  routes: ['/settings'],
  perms: ['settings.manage'],
  steps: [
    {
      target: 'settings-store',
      route: '/settings',
      title: 'Thông tin cửa hàng',
      body: 'Điền số điện thoại, địa chỉ, mã số thuế và lời chào cuối hóa đơn. Các thông tin này được in trên hóa đơn và phiếu đối chiếu công nợ.',
      side: 'bottom',
    },
    {
      target: 'settings-agri',
      title: 'Hạn dùng và công nợ mùa vụ',
      body: 'Đặt số ngày báo cận hạn, số ngày hạn trả mặc định khi bán chịu ngoài mùa vụ và mức phí chậm trả (nếu cửa hàng có tính).',
      side: 'top',
    },
    {
      target: 'settings-save',
      title: 'Lưu cài đặt',
      body: 'Bấm "Lưu cài đặt" sau khi sửa. Việc này trong danh sách tự đánh dấu xong khi đã có số điện thoại hoặc địa chỉ.',
      side: 'bottom',
    },
  ],
};

const products: TourDef = {
  id: 'products',
  title: 'Vật tư & hàng hóa',
  screen: 'Vật tư & hàng hóa',
  summary: 'Thêm giống, phân bón, thuốc BVTV, vật tư; đơn vị quy đổi Kg / Bao / Tấn; nhập từ Excel.',
  routes: ['/products'],
  perms: ['products.write'],
  steps: [
    {
      target: 'products-tabs',
      route: '/products',
      title: 'Hàng hóa, danh mục, đơn vị',
      body: 'Ba thẻ để quản lý danh sách vật tư, nhóm hàng (danh mục) và đơn vị tính (Kg, Bao, Chai, Gói...).',
      side: 'bottom',
    },
    {
      target: 'products-filter',
      title: 'Tìm và lọc',
      body: 'Gõ tên hàng, hoạt chất, mã hàng hoặc quét mã vạch; lọc theo loại hàng, danh mục, đang bán hoặc ngừng bán.',
      side: 'bottom',
    },
    {
      target: 'products-import',
      title: 'Nhập nhiều mặt hàng từ Excel',
      body: 'Tải file mẫu, điền danh sách hàng, xem trước rồi nhập một lần.',
      side: 'bottom',
    },
    {
      target: 'products-add',
      title: 'Thêm mặt hàng',
      body: 'Bấm "Thêm sản phẩm" để mở form. Hướng dẫn sẽ tự đi tiếp khi form hiện ra.',
      side: 'bottom',
      advanceWhen: { appear: 'product-form' },
    },
    {
      target: 'product-form',
      optional: true,
      title: 'Thông tin mặt hàng',
      body: 'Chọn loại hàng (giống, phân bón, thuốc BVTV, vật tư), nhập tên, đơn vị cơ bản và giá bán. Thêm đơn vị quy đổi (Bao 50 kg = 50 Kg) để bán lẻ hay bán bao đều trừ đúng kho. Bấm Lưu khi xong.',
      side: 'top',
    },
  ],
};

const inventory: TourDef = {
  id: 'inventory',
  title: 'Nhập hàng theo lô',
  screen: 'Nhập hàng & kho',
  summary: 'Phiếu nhập ghi số lô, hạn dùng, hóa đơn đại lý; xem tồn kho.',
  routes: ['/receipts', '/inventory'],
  perms: ['inventory.receive'],
  steps: [
    {
      target: 'receipts-new',
      route: '/receipts',
      title: 'Tạo phiếu nhập',
      body: 'Mỗi lần nhập hàng từ đại lý / nhà cung cấp tạo một phiếu: chọn hàng, số lượng, giá nhập; hàng theo lô thì ghi số lô và hạn dùng. Có thể ghi nợ đại lý ngay trên phiếu.',
      side: 'bottom',
    },
    {
      target: 'receipts-list',
      title: 'Xác nhận nhập kho',
      body: 'Đối chiếu hàng thực nhận với hóa đơn rồi bấm "Xác nhận nhập kho". Phiếu đã nhập kho không sửa được, chỉ hủy (tồn kho được trả lại).',
      side: 'top',
    },
    {
      target: 'inventory-stats',
      route: '/inventory',
      title: 'Tồn kho',
      body: 'Số mặt hàng, giá trị tồn theo giá vốn và số hàng đã hết.',
      side: 'bottom',
    },
    {
      target: 'inventory-filter',
      title: 'Hàng sắp hết',
      body: 'Đánh dấu "Chỉ hàng hết / âm" để biết cần nhập gì trước vụ. Bấm vào một dòng để xem thẻ kho (lịch sử nhập, xuất).',
      side: 'bottom',
    },
  ],
};

const suppliers: TourDef = {
  id: 'suppliers',
  title: 'Đại lý & nhà cung cấp',
  screen: 'Đại lý & NCC',
  summary: 'Nợ phải trả đại lý cấp 1, trả tiền, sổ nợ từng nhà cung cấp.',
  routes: ['/suppliers'],
  perms: ['suppliers.debt'],
  steps: [
    {
      target: 'suppliers-filter',
      route: '/suppliers',
      title: 'Tổng nợ phải trả',
      body: 'Tìm đại lý / nhà cung cấp; dòng bên cạnh cho biết tổng số tiền cửa hàng còn nợ.',
      side: 'bottom',
    },
    {
      target: 'suppliers-list',
      title: 'Sổ nợ từng đại lý',
      body: 'Bấm vào một dòng để xem sổ nợ (phiếu nhập ghi nợ, tiền đã trả, trả hàng) và ghi một lần trả tiền.',
      side: 'top',
    },
  ],
};

const lots: TourDef = {
  id: 'lots',
  title: 'Lô và hạn dùng',
  screen: 'Lô & hạn dùng',
  summary: 'Lô hết hạn, cận hạn, cách ly / thu hồi; truy vết lô đã bán cho ai.',
  routes: ['/lots'],
  perms: ['inventory.read'],
  steps: [
    {
      target: 'lots-stats',
      route: '/lots',
      title: 'Lô cần xử lý',
      body: 'Số lô hết hạn còn tồn (không bán được, cần trả đại lý hoặc hủy), lô cận hạn và lô đang cách ly / thu hồi.',
      side: 'bottom',
    },
    {
      target: 'lots-filter',
      title: 'Lọc lô',
      body: 'Xem lô cần chú ý, cận hạn, hết hạn hoặc tất cả lô còn tồn; tìm theo tên hàng, hoạt chất hoặc số lô.',
      side: 'bottom',
    },
    {
      target: 'lots-list',
      title: 'Chi tiết và truy vết lô',
      body: 'Bấm vào một lô để xem lô nhập từ phiếu nào, đã bán cho nông hộ nào; cách ly, thu hồi, trả đại lý hoặc lập biên bản hủy ngay trên lô (cần quyền tương ứng).',
      side: 'top',
    },
    {
      target: 'lots-export',
      title: 'Xuất Excel tồn theo lô',
      body: 'Tải danh sách lô đang lọc về máy để lưu trữ hoặc gửi kiểm tra.',
      side: 'left',
    },
  ],
};

const seasons: TourDef = {
  id: 'seasons',
  title: 'Mùa vụ',
  screen: 'Mùa vụ',
  summary: 'Khai báo vụ (Đông Xuân, Hè Thu...) và hạn trả nợ cuối vụ cho đơn bán chịu.',
  routes: ['/seasons'],
  perms: ['products.read'],
  steps: [
    {
      target: 'seasons-current',
      route: '/seasons',
      title: 'Vụ hiện tại',
      body: 'Đơn bán chịu tự gắn vào vụ bao trùm ngày bán và lấy hạn trả nợ của vụ đó.',
      side: 'bottom',
    },
    {
      target: 'seasons-add',
      optional: true,
      title: 'Thêm mùa vụ',
      body: 'Nhập tên vụ, ngày bắt đầu, ngày kết thúc và hạn trả nợ (thường sau thu hoạch).',
      side: 'bottom',
    },
    {
      target: 'seasons-list',
      title: 'Danh sách vụ',
      body: 'Các vụ đã khai báo. Người có quyền quản lý mùa vụ bấm vào một dòng để sửa.',
      side: 'top',
    },
  ],
};

const customers: TourDef = {
  id: 'customers',
  title: 'Nông hộ & công nợ',
  screen: 'Nông hộ & công nợ',
  summary: 'Hồ sơ nông hộ, hạn mức nợ, thu nợ, nông sản trừ nợ, in đối chiếu công nợ.',
  routes: ['/customers'],
  perms: ['customers.read'],
  steps: [
    {
      target: 'customers-add',
      route: '/customers',
      optional: true,
      title: 'Thêm nông hộ',
      body: 'Nhập tên, số điện thoại, vùng / xã / ấp, cây trồng, diện tích và hạn mức nợ; khách đang nợ từ trước thì ghi nợ đầu kỳ. Bán chịu vượt hạn mức cần quản lý duyệt.',
      side: 'bottom',
    },
    {
      target: 'customers-filter',
      route: '/customers',
      title: 'Tìm khách',
      body: 'Tìm theo tên, số điện thoại, mã khách; lọc theo vùng hoặc chỉ khách đang nợ.',
      side: 'bottom',
    },
    {
      target: 'customers-list',
      title: 'Mở hồ sơ một nông hộ',
      body: 'Bấm vào một khách để xem các khoản nợ theo vụ và hạn trả. Hướng dẫn sẽ tự đi tiếp khi hồ sơ mở ra.',
      side: 'top',
      advanceWhen: { appear: 'customer-detail' },
    },
    {
      target: 'customer-detail',
      optional: true,
      title: 'Dư nợ và hạn mức',
      body: 'Số đang nợ, hạn mức, vùng và cây trồng. Các thẻ bên dưới: khoản nợ & hạn trả, sổ công nợ, lịch sử mua hàng.',
      side: 'bottom',
    },
    {
      target: 'customer-actions',
      optional: true,
      title: 'Thu nợ và đối chiếu',
      body: 'Thu nợ (trừ khoản cũ trước), nhận nông sản trừ nợ (chỉ ghi giá trị), ghi phí chậm trả, điều chỉnh nợ và in phiếu đối chiếu công nợ khổ A4 — tùy quyền của tài khoản.',
      side: 'top',
    },
  ],
};

const sales: TourDef = {
  id: 'sales',
  title: 'Bán hàng',
  screen: 'Bán hàng',
  summary: 'Tìm hàng, bán theo bao hoặc lẻ, xuất lô hạn gần trước, bán chịu theo vụ, thanh toán và in lại.',
  routes: ['/pos'],
  perms: ['sales.create'],
  steps: [
    {
      target: 'pos-open-shift',
      route: '/pos',
      optional: true,
      title: 'Mở ca trước khi bán',
      body: 'Nhập tiền mặt đang có trong két rồi bấm "Mở ca". Hướng dẫn sẽ tự đi tiếp khi ca đã mở.',
      advanceWhen: { appear: 'pos-search' },
    },
    {
      target: 'pos-search',
      route: '/pos',
      title: 'Tìm hàng (F3)',
      body: 'Quét mã vạch hoặc gõ tên hàng, hoạt chất, mã hàng rồi Enter để thêm vào đơn. Phím F3 đưa con trỏ về ô này.',
      side: 'bottom',
    },
    {
      target: 'pos-drafts',
      title: 'Nhiều đơn cùng lúc (F2)',
      body: 'Mỗi tab là một đơn đang bán dở. F2 tạo đơn mới, Ctrl+Tab chuyển đơn: khách chưa xong vẫn phục vụ được khách khác.',
      side: 'bottom',
    },
    {
      target: 'pos-cart',
      title: 'Đơn hàng theo đơn vị và lô',
      body: 'Đổi đơn vị trên từng dòng (Kg, Bao, Tấn), kho tự quy đổi. Hàng theo lô tự lấy lô hạn gần trước và chặn lô hết hạn, cách ly hoặc thu hồi. Sửa số lượng bằng +/-, bấm vào đơn giá để giảm giá dòng.',
      side: 'top',
    },
    {
      target: 'pos-customer',
      title: 'Chọn nông hộ (F4)',
      body: 'Gắn khách để ghi nợ và theo dõi lịch sử mua. Không chọn = khách lẻ.',
      side: 'left',
    },
    {
      target: 'pos-season',
      optional: true,
      title: 'Mùa vụ và hạn trả',
      body: 'Đơn bán chịu gắn vào vụ hiện tại và lấy hạn trả của vụ; có thể đổi vụ hoặc hạn trả ngay tại đây.',
      side: 'left',
    },
    {
      target: 'pos-totals',
      title: 'Tổng tiền và giảm giá đơn (F8)',
      body: 'Kiểm tra số tiền khách cần trả. F8 giảm giá cả đơn; vượt hạn mức sẽ cần quản lý nhập PIN.',
      side: 'left',
    },
    {
      target: 'pos-pay',
      title: 'Thanh toán (F9)',
      body: 'Tiền mặt (tự tính tiền thừa), chuyển khoản VietQR, thẻ, kết hợp hoặc ghi nợ cho nông hộ.',
      side: 'top',
    },
    {
      target: 'pos-reprint',
      title: 'In lại đơn trước (F10)',
      body: 'Khách cần thêm một bản hóa đơn? Bấm đây hoặc F10.',
      side: 'top',
    },
    {
      target: 'pos-shortcuts',
      device: 'desktop',
      title: 'Phím tắt',
      body: 'Các phím tắt luôn hiện ở đây. Thuộc vài phím là bán nhanh hơn nhiều.',
      side: 'top',
    },
  ],
};

const debts: TourDef = {
  id: 'debts',
  title: 'Nợ đến hạn & quá hạn',
  screen: 'Nợ đến hạn',
  summary: 'Nợ theo nhóm tuổi nợ, theo vụ và vùng; phí chậm trả tạm tính; xuất Excel.',
  routes: ['/debts'],
  perms: ['reports.view'],
  steps: [
    {
      target: 'debts-filter',
      route: '/debts',
      title: 'Lọc theo vụ và vùng',
      body: 'Chọn mùa vụ, vùng / ấp hoặc chỉ các khoản đã quá hạn để đi thu nợ cuối vụ.',
      side: 'bottom',
    },
    {
      target: 'debts-buckets',
      optional: true,
      title: 'Tuổi nợ',
      body: 'Tổng nợ chưa đến hạn, quá hạn 1–30, 31–90, trên 90 ngày và phí chậm trả tạm tính (chưa ghi sổ). Bấm một dòng bên dưới để mở hồ sơ nông hộ.',
      side: 'bottom',
    },
    {
      target: 'debts-export',
      title: 'Xuất Excel',
      body: 'Tải danh sách nợ đang lọc để đi thu hoặc gửi kế toán.',
      side: 'left',
    },
  ],
};

const reports: TourDef = {
  id: 'reports',
  title: 'Báo cáo',
  screen: 'Báo cáo',
  summary: 'Doanh thu, lãi gộp, công nợ, đơn hủy, hàng tồn chậm; xuất Excel.',
  routes: ['/reports'],
  perms: ['reports.view'],
  steps: [
    {
      target: 'reports-tabs',
      route: '/reports',
      title: 'Các loại báo cáo',
      body: 'Doanh thu và lãi gộp, công nợ khách hàng, đơn hủy, hàng tồn chậm.',
      side: 'bottom',
    },
    {
      target: 'reports-filter',
      optional: true,
      title: 'Khoảng ngày và cách nhóm',
      body: 'Chọn hôm nay, tuần, tháng hoặc khoảng tùy ý; nhóm theo ngày, sản phẩm, danh mục, nhân viên hoặc hình thức thanh toán.',
      side: 'bottom',
    },
    {
      target: 'reports-stats',
      optional: true,
      title: 'Số liệu tổng',
      body: 'Doanh thu thuần, lãi gộp, bán ghi nợ và đơn hủy trong khoảng đã chọn.',
      side: 'bottom',
    },
    {
      target: 'reports-export',
      title: 'Xuất Excel / CSV',
      body: 'Tải báo cáo về máy để gửi kế toán hoặc lưu trữ.',
      side: 'left',
    },
  ],
};

const printing: TourDef = {
  id: 'printing',
  title: 'In hóa đơn',
  summary: 'Khổ giấy, in im lặng, in lại hóa đơn đã bán.',
  routes: ['/sales'],
  perms: ['settings.manage'],
  steps: [
    {
      target: 'settings-print',
      route: '/settings',
      title: 'Cài đặt in',
      body: 'Chọn khổ giấy 80 mm hoặc 58 mm. Bật "In im lặng" để in thẳng ra máy in mặc định, không hiện hộp thoại.',
      side: 'top',
    },
    {
      target: 'sales-list',
      route: '/sales',
      title: 'In lại hóa đơn đã bán',
      body: 'Bấm vào một đơn để xem chi tiết và in lại. Ở màn bán hàng, F10 in lại đơn vừa bán.',
      side: 'top',
    },
  ],
};

// Chưa có tour "Có gì mới": 0.1.0 là bản đầu tiên. Bản sau thêm TourDef với whatsNewVersion (xem docs/onboarding.md).
export const TOURS: TourDef[] = [welcome, storeInfo, products, inventory, suppliers, lots, seasons, customers, sales, debts, reports, printing];

/**
 * Hành trình đầy đủ theo thứ tự nghiệp vụ cửa hàng vật tư nông nghiệp: cài đặt → vật tư → nhập hàng theo lô
 * → nợ đại lý → lô & hạn dùng → mùa vụ → nông hộ & công nợ → bán hàng → nợ đến hạn → báo cáo.
 * Màn người dùng không có quyền thì tự bỏ qua (xem onboarding.test.ts cho thứ tự theo từng vai trò).
 */
export const FULL_JOURNEY: JourneyDef = {
  id: 'journey-full',
  title: 'Hướng dẫn đầy đủ',
  summary: 'Đi lần lượt qua các màn chính, từ cài đặt cửa hàng, nhập hàng theo lô, mùa vụ, công nợ nông hộ tới bán hàng và báo cáo.',
  tourIds: ['welcome', 'store-info', 'products', 'inventory', 'suppliers', 'lots', 'seasons', 'customers', 'sales', 'debts', 'reports'],
  autoStartRoles: ['admin'],
};
export const JOURNEYS: JourneyDef[] = [FULL_JOURNEY];

/** Checklist người mới (chỉ hiện cho chủ cửa hàng, xem CHECKLIST_PERM). */
export const CHECKLIST: ChecklistItemDef[] = [
  { id: 'store-info', title: 'Điền thông tin cửa hàng', tourId: 'store-info', fact: 'storeInfo' },
  { id: 'first-product', title: 'Thêm mặt hàng đầu tiên', tourId: 'products', fact: 'hasProduct' },
  { id: 'stock', title: 'Nhập hàng theo lô', tourId: 'inventory', fact: 'hasReceipt' },
  { id: 'season', title: 'Khai báo mùa vụ', tourId: 'seasons', fact: 'hasSeason' },
  { id: 'first-sale', title: 'Bán đơn hàng đầu tiên', tourId: 'sales', fact: 'hasSale' },
  { id: 'reports', title: 'Xem báo cáo', tourId: 'reports', events: ['visit:/reports'] },
];

/** Quyền cần có để thấy checklist người mới (chủ cửa hàng). */
export const CHECKLIST_PERM = 'settings.manage';
