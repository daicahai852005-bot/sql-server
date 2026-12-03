
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.IO;
using System.Text;
using System.Net.Http;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal sealed class SqlStaffForm : Form
    {
        private readonly SqlStaffClient api;
        private readonly StaffDashboardView overview = new StaffDashboardView();
        private readonly Label breadcrumb = StaffStyle.Caption("", 10F, true);
        private readonly Label description = StaffStyle.Caption("", 10F, false, StaffStyle.Muted);
        private readonly Dictionary<Panel, string> descriptions = new Dictionary<Panel, string>();
        private readonly Dictionary<Panel, Predicate<string[]>> recordFilters = new Dictionary<Panel, Predicate<string[]>>();
        private readonly Dictionary<Panel, StaffReportView> reports = new Dictionary<Panel, StaffReportView>();
        private readonly Panel dashboardPage;
        private readonly Panel qrPage;
        private readonly StaffOrderBoard orderBoard;
        private readonly TreeView navigation = new TreeView();
        private readonly Panel workspace = new Panel { Dock = DockStyle.Fill, Margin = new Padding(0) };
        private readonly Label heading = new Label { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft };
        private readonly Label notice = new Label { Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft };
        private readonly Dictionary<Panel, string> readPages = new Dictionary<Panel, string>();
        private readonly Dictionary<Panel, DataGridView> grids = new Dictionary<Panel, DataGridView>();
        private readonly Timer refreshTimer = new Timer { Interval = 6000 };
        private readonly Panel tablePage;
        private readonly Panel orderPage;
        private readonly Panel accountsPage;
        private readonly StaffAccountDirectory accountDirectory;
        private readonly Dictionary<Panel, string> placeholderSections = new Dictionary<Panel, string>();

        private Panel activePage;
        private bool busy;
        private bool pageLoadPending;

        private static readonly Color Espresso = StaffStyle.Espresso;
        private static readonly Color Cream = StaffStyle.Paper;
        private static readonly Dictionary<string, string> OrderLabels = new Dictionary<string, string>
        {
            ["PENDING"] = "Chờ tiếp nhận", ["ACCEPTED"] = "Đã tiếp nhận", ["PREPARING"] = "Đang pha chế",
            ["READY"] = "Chờ phục vụ", ["SERVED"] = "Đã phục vụ", ["COMPLETED"] = "Hoàn thành", ["CANCELLED"] = "Đã hủy"
        };
        private static readonly Dictionary<string, string> PaymentLabels = new Dictionary<string, string>
        {
            ["UNPAID"] = "Chưa thu", ["PENDING"] = "Chờ xác nhận", ["FAILED"] = "Thanh toán thất bại",
            ["PAID"] = "Đã thu", ["REFUND"] = "Có hoàn tiền", ["PARTIALLY_REFUNDED"] = "Hoàn một phần", ["REFUNDED"] = "Đã hoàn tiền"
        };

        public bool SignInAgain { get; private set; }

        public SqlStaffForm(SqlStaffClient client)
        {
            api = client ?? throw new ArgumentNullException(nameof(client));

            Name = "SqlStaffForm";
            Text = "Hiên Cà Phê — Quản lý SQL Server";
            BackColor = Cream;
            ForeColor = Espresso;
            Font = new Font("Segoe UI", 10F);
            ClientSize = new Size(1130, 680);
            MinimumSize = new Size(860, 510);
            StartPosition = FormStartPosition.CenterScreen;
            BuildLayout();

            var overviewGroup = AddGroup("Tổng quan");
            dashboardPage = AddWorkspacePage(overviewGroup, "Bảng điều khiển",
                "Theo dõi doanh thu, đơn hàng và tình trạng vận hành của quán.");
            dashboardPage.Controls.Add(overview);

            var salesGroup = AddGroup("Bán hàng");
            AddPlaceholder(salesGroup, "Bán tại quầy", "orders");
            orderPage = AddPage(salesGroup, "Đơn hàng", "Mã đơn", "Bàn", "Trạng thái", "Thanh toán", "Tổng tiền", "Thời gian");
            var orders = grids[orderPage];
            AddAction(orderPage, "Chi tiết", ShowOrder);
            AddAction(orderPage, "Chuyển trạng thái", MoveOrder);
            AddAction(orderPage, "Xác nhận thu tiền mặt", CollectCash);
            AddAction(orderPage, "Hoàn tiền", () => Refund(false));
            AddAction(orderPage, "Hoàn tiền và hủy", () => Refund(true));
            AddAction(orderPage, "Hủy đơn chưa thu", CancelUnpaid);
            descriptions[orderPage] = "Theo dõi đơn tại bàn theo từng bước phục vụ và xem lịch sử.";
            orderBoard = new StaffOrderBoard(orders, () => Run(ShowOrder));
            var orderLayout = (TableLayoutPanel)orderPage.Controls[0];
            var orderGridCard = (StaffCard)orderLayout.GetControlFromPosition(0, 1);
            orderGridCard.Controls.Remove(orders);
            orderGridCard.Controls.Add(orderBoard);

            string[] tableHeaders = { "Bàn", "Hoạt động", "Phiên QR", "Hạn phiên", "Đơn chờ", "Đang xử lý" };
            tablePage = AddPage(salesGroup, "Quản lý bàn", tableHeaders);
            descriptions[tablePage] = "Xem tình trạng phục vụ và cập nhật danh sách bàn.";
            AddAction(tablePage, "Thêm bàn", () => Manage(tablePage, "tables", false));
            AddAction(tablePage, "Sửa bàn", () => Manage(tablePage, "tables", true));
            qrPage = AddPage(salesGroup, "Mã QR", tableHeaders);
            descriptions[qrPage] = "Mở, đổi hoặc đóng phiên QR để khách gọi món trên điện thoại.";
            AddAction(qrPage, "Mở hoặc đổi QR", () => EditSession(false));
            AddAction(qrPage, "Đóng phiên", () => EditSession(true));

            var menuGroup = AddGroup("Thực đơn");
            var drinks = AddEditablePage(menuGroup, "Đồ uống", "menu");
            AddAction(drinks, "Quản lý kích cỡ", () => ManageSizes(drinks));
            AddEditablePage(menuGroup, "Danh mục", "categories");
            var toppings = AddReadPage(menuGroup, "Topping", "options");
            recordFilters[toppings] = row => row[0] == "Topping";
            AddAction(toppings, "Thêm", () => Manage(toppings, "options", false, "topping"));
            AddAction(toppings, "Sửa", () => Manage(toppings, "options", true, "topping"));
            var recipes = AddReadPage(menuGroup, "Công thức", "recipes");
            AddAction(recipes, "Lưu công thức", () => Manage(recipes, "recipes", true));
            AddAction(recipes, "Định lượng món mới hoặc topping", () => Manage(recipes, "recipes", false));
            var inventoryGroup = AddGroup("Kho");
            var inventory = AddEditablePage(inventoryGroup, "Nguyên liệu", "inventory");
            AddAction(inventory, "Kiểm kê", () => Manage(inventory, "stock-count", true));
            AddEditablePage(inventoryGroup, "Nhà cung cấp", "suppliers");
            var purchases = AddReadPage(inventoryGroup, "Phiếu nhập", "purchases");
            AddAction(purchases, "Lập phiếu nháp", () => Manage(purchases, "purchase-draft", false));
            AddAction(purchases, "Ghi sổ phiếu", () => Manage(purchases, "purchase-post", true));
            AddAction(purchases, "Hủy phiếu nháp", () => Manage(purchases, "purchase-cancel", true));
            AddReadPage(inventoryGroup, "Biến động kho", "movements");

            var accountingGroup = AddGroup("Kế toán");
            AddReadPage(accountingGroup, "Hóa đơn", "invoices");
            var receipts = AddReadPage(accountingGroup, "Phiếu thu", "vouchers");
            recordFilters[receipts] = row => row[1] == "Thu";
            var disbursements = AddReadPage(accountingGroup, "Phiếu chi", "vouchers");
            recordFilters[disbursements] = row => row[1] == "Chi";
            AddAction(disbursements, "Ghi phiếu chi", () => Manage(disbursements, "disbursement", false));
            var expenses = AddReadPage(accountingGroup, "Chi phí", "expenses");
            AddAction(expenses, "Ghi chi phí", () => Manage(expenses, "expense", false));
            AddAction(expenses, "Chi cho khoản này", () => Manage(expenses, "disbursement", true));
            var reportsGroup = AddGroup("Báo cáo");
            AddReport(reportsGroup, "Doanh thu", "Đối chiếu doanh thu ghi nhận và các khoản giảm trừ.", 2, 3);
            AddReport(reportsGroup, "Giá vốn", "Theo dõi giá vốn đã ghi nhận và hao tổn kho.", 4, 5);
            AddReport(reportsGroup, "Lợi nhuận", "Đối chiếu doanh thu, giá vốn, chi phí và kết quả sau chi phí.", 2, 3, 4, 5, 6, 7);
            AddReadPage(reportsGroup, "Tồn kho", "reconciliation");

            if (api.Staff.Role == "ADMIN")
            {
                var system = AddGroup("Hệ thống");
                accountsPage = AddPage(system, "Quản lý tài khoản", StaffAccountDirectory.Headers);
                descriptions[accountsPage] = "Thông tin quản trị viên ở chế độ chỉ đọc.";
                accountDirectory = new StaffAccountDirectory(grids[accountsPage]);
                AddAction(accountsPage, "Thêm tài khoản", () => EditAccount(false));
                var edit = AddAction(accountsPage, "Sửa tài khoản", () => EditAccount(true));
                var reset = AddAction(accountsPage, "Đặt lại mật khẩu", ResetAccountPassword);
                var changeStatus = AddAction(accountsPage, "Khóa / Mở khóa", ChangeAccountStatus);
                edit.Enabled = reset.Enabled = changeStatus.Enabled = false;
                accountDirectory.SelectionChanged += (sender, args) =>
                {
                    var selected = accountDirectory.Selection;
                    edit.Enabled = reset.Enabled = selected != null && selected.Role != "ADMIN";
                    changeStatus.Enabled = selected != null && !selected.Current;
                };
                AddPlaceholder(system, "Cài đặt", "accounts");
            }

            FilterNavigation();
            navigation.ExpandAll();
            ShowPage(dashboardPage, overviewGroup.FirstNode);
            navigation.SelectedNode = overviewGroup.FirstNode;
            navigation.AfterSelect += NavigationAfterSelect;
            Shown += async (sender, args) =>
            {
                await Run(LoadSelectedPage);
                if (!IsDisposed) refreshTimer.Start();
            };
            refreshTimer.Tick += async (sender, args) =>
            {
                if (activePage == tablePage || activePage == qrPage || activePage == orderPage || activePage == dashboardPage)
                    await Run(LoadSelectedPage);
            };
            FormClosed += (sender, args) => refreshTimer.Dispose();
        }

        private void BuildLayout()
        {
            var shell = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1 };
            shell.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 220F));
            shell.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            shell.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            var sidebar = new TableLayoutPanel
            {
                Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, BackColor = Color.White,
                Margin = new Padding(0, 0, 1, 0), Padding = new Padding(13, 0, 10, 9)
            };
            sidebar.RowStyles.Add(new RowStyle(SizeType.Absolute, 61F));
            sidebar.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            var brand = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, Margin = new Padding(0) };
            brand.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 43F));
            brand.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            var mark = new StaffCard(StaffStyle.Accent, StaffStyle.Accent)
            {
                Size = new Size(34, 34), Anchor = AnchorStyles.Left, Margin = new Padding(0), Padding = new Padding(7)
            };
            var coffee = StaffStyle.Symbol("Coffee", true);
            coffee.Dock = DockStyle.Fill;
            mark.Controls.Add(coffee);
            brand.Controls.Add(mark, 0, 0);
            brand.Controls.Add(new Label
            {
                Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft, Font = new Font("Georgia", 17F, FontStyle.Bold),
                Margin = new Padding(0), Text = "Hiên Cà Phê"
            }, 1, 0);
            sidebar.Controls.Add(brand, 0, 0);

            navigation.Name = "navigation";
            navigation.AccessibleName = "Các phân hệ quản lý";
            navigation.BorderStyle = BorderStyle.None;
            navigation.Dock = DockStyle.Fill;
            navigation.DrawMode = TreeViewDrawMode.OwnerDrawAll;
            navigation.FullRowSelect = true;
            navigation.HideSelection = false;
            navigation.Indent = 15;
            navigation.ItemHeight = 29;
            navigation.Font = new Font("Segoe UI", 10F);
            navigation.BackColor = Color.White;
            navigation.Margin = new Padding(0);
            navigation.ShowLines = false;
            navigation.ShowPlusMinus = false;
            navigation.ShowRootLines = false;
            navigation.BeforeCollapse += (sender, args) => args.Cancel = true;
            navigation.DrawNode += DrawNavigationNode;
            sidebar.Controls.Add(navigation, 0, 1);

            var pageShell = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, Margin = new Padding(0) };
            pageShell.RowStyles.Add(new RowStyle(SizeType.Absolute, 51F));
            pageShell.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            var top = new TableLayoutPanel
            {
                Dock = DockStyle.Fill, ColumnCount = 3, RowCount = 1, BackColor = Color.White,
                Margin = new Padding(0, 0, 0, 1), Padding = new Padding(18, 0, 18, 0)
            };
            top.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 65F));
            top.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 35F));
            top.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            var account = StaffStyle.Caption(api.Staff.Name, 10F, true);
            account.TextAlign = ContentAlignment.MiddleRight;
            account.AutoEllipsis = true;
            top.Controls.Add(breadcrumb, 0, 0);
            top.Controls.Add(account, 1, 0);
            var signOut = StaffStyle.ActionButton("Đăng xuất");
            signOut.Anchor = AnchorStyles.Right;
            signOut.Margin = new Padding(12, 0, 0, 0);
            signOut.Click += async (sender, args) => await Run(async () =>
            {
                await api.SignOut();
                ReturnToSignIn();
            });
            top.Controls.Add(signOut, 2, 0);
            pageShell.Controls.Add(top, 0, 0);

            var content = new TableLayoutPanel
            {
                Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 4, Margin = new Padding(0), Padding = new Padding(18, 11, 18, 4)
            };
            content.RowStyles.Add(new RowStyle(SizeType.Absolute, 45F));
            content.RowStyles.Add(new RowStyle(SizeType.Absolute, 34F));
            content.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            content.RowStyles.Add(new RowStyle(SizeType.Absolute, 27F));
            heading.Font = new Font("Georgia", 23F, FontStyle.Bold);
            heading.Margin = new Padding(0);
            notice.ForeColor = StaffStyle.Muted;
            notice.Font = new Font("Segoe UI", 9F);
            notice.Margin = new Padding(0);
            content.Controls.Add(heading, 0, 0);
            content.Controls.Add(description, 0, 1);
            content.Controls.Add(workspace, 0, 2);
            content.Controls.Add(notice, 0, 3);
            pageShell.Controls.Add(content, 0, 1);

            shell.Controls.Add(sidebar, 0, 0);
            shell.Controls.Add(pageShell, 1, 0);
            Controls.Add(shell);
        }

        private TreeNode AddGroup(string caption) => navigation.Nodes.Add(caption);

        private void DrawNavigationNode(object sender, DrawTreeNodeEventArgs e)
        {
            var row = new Rectangle(0, e.Bounds.Top, navigation.ClientSize.Width, e.Bounds.Height);
            bool active = e.Node.Tag is Panel page && page == activePage;
            if (row.Width < 4 || row.Height < 2) return;
            var background = active ? StaffStyle.Cream : navigation.BackColor;
            using (var blank = new SolidBrush(navigation.BackColor)) e.Graphics.FillRectangle(blank, row);
            if (active)
            {
                using (var shape = StaffStyle.RoundedRectangle(new Rectangle(0, row.Top + 1, row.Width - 1, row.Height - 2), 6))
                using (var fill = new SolidBrush(background))
                using (var stripe = new SolidBrush(StaffStyle.Accent))
                {
                    e.Graphics.FillPath(fill, shape);
                    e.Graphics.FillRectangle(stripe, 1, row.Top + 5, 2, row.Height - 10);
                }
            }

            bool group = e.Node.Parent == null;
            int start = group ? 7 : 38;
            var label = new Rectangle(start, row.Top, Math.Max(0, row.Width - start - 5), row.Height);
            var color = group ? StaffStyle.Muted : Espresso;
            using (var font = new Font("Segoe UI", group ? 8F : 10F, group || active ? FontStyle.Bold : FontStyle.Regular))
            {
                var icon = group ? null : StaffStyle.SectionIcon(e.Node.Text);
                if (icon != null) e.Graphics.DrawImage(icon, new Rectangle(13, row.Top + (row.Height - 16) / 2, 16, 16));
                TextRenderer.DrawText(e.Graphics, group ? e.Node.Text.ToUpper(PreviewOrder.Vietnamese) : e.Node.Text, font, label, color,
                    TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine | TextFormatFlags.EndEllipsis);
            }
            if (e.Node == navigation.SelectedNode && navigation.Focused)
                ControlPaint.DrawFocusRectangle(e.Graphics, row, color, background);
        }

        private void ShowPage(Panel page, TreeNode node)
        {
            if (activePage != null) activePage.Visible = false;
            activePage = page;
            activePage.Visible = true;
            heading.Text = node.Text;
            breadcrumb.Text = node.Parent.Text + "  /  " + node.Text;
            description.Text = descriptions.TryGetValue(page, out string caption) ? caption : "";
            notice.Text = "";
            navigation.Invalidate();
        }

        private async void NavigationAfterSelect(object sender, TreeViewEventArgs e)
        {
            if (!(e.Node.Tag is Panel page) || page == activePage) return;

            ShowPage(page, e.Node);
            if (busy) pageLoadPending = true;
            else await Run(LoadSelectedPage);
        }

        private Panel AddWorkspacePage(TreeNode group, string title, string caption = null)
        {
            var page = new Panel { Dock = DockStyle.Fill, BackColor = Cream, Visible = false, AccessibleName = title };
            if (caption != null) descriptions.Add(page, caption);
            workspace.Controls.Add(page);
            group.Nodes.Add(new TreeNode(title) { Tag = page });
            return page;
        }

        private void AddPlaceholder(TreeNode group, string title, string section)
        {
            var page = AddWorkspacePage(group, title, "Phân hệ chưa mở.");
            placeholderSections.Add(page, section);
            var card = new StaffCard { Dock = DockStyle.Top, Height = 66 };
            card.Controls.Add(StaffStyle.Caption("Tính năng này chưa được mở.", 11F, false, StaffStyle.Muted));
            page.Controls.Add(card);
        }

        private void FilterNavigation()
        {
            if (api.Staff.Sections == null) return;
            var allowed = new HashSet<string>(api.Staff.Sections, StringComparer.Ordinal);
            foreach (var group in navigation.Nodes.Cast<TreeNode>().ToArray())
            {
                foreach (var node in group.Nodes.Cast<TreeNode>().ToArray())
                {
                    var page = (Panel)node.Tag;
                    string section = null;
                    if (page == orderPage) section = "orders";
                    else if (page == tablePage || page == qrPage) section = "tables";
                    else if (page == accountsPage) section = "accounts";
                    else if (readPages.TryGetValue(page, out string key)) section = "records/" + key;
                    else if (placeholderSections.TryGetValue(page, out string placeholder)) section = placeholder;
                    if (section != null && !allowed.Contains(section))
                    {
                        node.Remove();
                        page.Dispose();
                    }
                }
                if (group.Nodes.Count == 0) group.Remove();
            }
        }

        private Panel AddPage(TreeNode group, string title, params string[] headers)
        {
            var page = AddWorkspacePage(group, title);
            var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, Margin = new Padding(0) };
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 46F));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            var buttons = new FlowLayoutPanel
            {
                Dock = DockStyle.Fill, Name = "tools",
                Margin = new Padding(0), Padding = new Padding(0, 1, 0, 0)
            };
            var grid = new DataGridView
            {
                Dock = DockStyle.Fill, ReadOnly = true, Margin = new Padding(0), AllowUserToAddRows = false, AllowUserToDeleteRows = false,
                SelectionMode = DataGridViewSelectionMode.FullRowSelect, AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill,
                AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells, BackgroundColor = Color.White, RowHeadersVisible = false,
                MultiSelect = false, EnableHeadersVisualStyles = false, BorderStyle = BorderStyle.None
            };
            StaffStyle.StyleGrid(grid);
            grid.CellFormatting += FormatGridCell;
            AddColumns(grid, headers);
            var toolsCard = new StaffCard
            {
                Dock = DockStyle.Fill, Margin = new Padding(0, 0, 0, 10), Padding = new Padding(9, 7, 4, 3)
            };
            var gridCard = new StaffCard { Dock = DockStyle.Fill, Margin = new Padding(0), Padding = new Padding(8) };
            toolsCard.Controls.Add(buttons);
            layout.SizeChanged += (sender, args) => FitToolbar(layout, toolsCard, buttons);
            buttons.ControlAdded += (sender, args) => FitToolbar(layout, toolsCard, buttons);
            gridCard.Controls.Add(grid);
            layout.Controls.Add(toolsCard, 0, 0);
            layout.Controls.Add(gridCard, 0, 1);
            page.Controls.Add(layout);
            grids.Add(page, grid);
            AddAction(page, "Tải lại", LoadSelectedPage);
            return page;
        }

        private static void FitToolbar(TableLayoutPanel layout, StaffCard host, FlowLayoutPanel bar)
        {
            int available = layout.ClientSize.Width - host.Padding.Horizontal - bar.Padding.Horizontal;
            if (available <= 0) return;

            int height = 0;
            int width = 0;
            int lineHeight = 0;
            foreach (Control button in bar.Controls)
            {
                var size = button.GetPreferredSize(Size.Empty);
                int buttonWidth = size.Width + button.Margin.Horizontal;
                if (width > 0 && width + buttonWidth > available)
                {
                    height += lineHeight;
                    width = lineHeight = 0;
                }
                width += buttonWidth;
                lineHeight = Math.Max(lineHeight, size.Height + button.Margin.Vertical);
            }
            layout.RowStyles[0].Height = height + lineHeight + host.Padding.Vertical + host.Margin.Vertical + bar.Padding.Vertical;
        }

        private Panel AddReadPage(TreeNode group, string title, string key)
        {
            var page = AddPage(group, title);
            readPages.Add(page, key);
            return page;
        }

        private Panel AddEditablePage(TreeNode group, string title, string key)
        {
            var page = AddReadPage(group, title, key);
            AddAction(page, "Thêm", () => Manage(page, key, false));
            AddAction(page, "Sửa", () => Manage(page, key, true));
            return page;
        }

        private void AddReport(TreeNode group, string title, string caption, params int[] columns)
        {
            var page = AddReadPage(group, title, "accounting");
            descriptions[page] = caption;
            reports[page] = new StaffReportView((TableLayoutPanel)page.Controls[0], columns, data => FillRecords(grids[page], data));
            AddAction(page, "Xuất CSV", () => { ExportReport(grids[page]); return Task.CompletedTask; });
        }

        private SqlStaffAccount SelectedAccount() =>
            accountDirectory.Selection ?? throw new InvalidOperationException("Chọn một tài khoản trước khi tiếp tục.");

        private SqlStaffAccount EditableAccount()
        {
            var account = SelectedAccount();
            if (account.Role == "ADMIN") throw new InvalidOperationException("Thông tin quản trị viên ở chế độ chỉ đọc.");
            return account;
        }

        private Task EditAccount(bool existing)
        {
            var account = existing ? EditableAccount() : null;
            return SaveAccount(account, "update", StaffAccountDirectory.Edit(this, account));
        }

        private Task ResetAccountPassword()
        {
            var account = EditableAccount();
            return SaveAccount(account, "password", StaffAccountDirectory.ResetPassword(this, account));
        }

        private Task ChangeAccountStatus()
        {
            var account = SelectedAccount();
            if (account.Current) throw new InvalidOperationException("Bạn không thể tự khóa tài khoản đang dùng.");
            string operation = account.Active ? "Khóa" : "Mở khóa";
            if (!Confirm(operation + " tài khoản " + account.Email + "?")) return Task.CompletedTask;
            return SaveAccount(account, "active", new Dictionary<string, object> { ["active"] = !account.Active });
        }

        private async Task SaveAccount(SqlStaffAccount account, string operation, Dictionary<string, object> input)
        {
            if (input == null) return;
            input["requestKey"] = Guid.NewGuid().ToString();
            if (account != null) input["revision"] = account.Revision;
            var result = await api.Post<SqlStaffAccountChange>(
                account == null ? "accounts" : "accounts/" + account.Id + "/" + operation, input);
            if (IsDisposed) return;
            if (result.Reauthenticate)
            {
                MessageBox.Show(this, "Thông tin đăng nhập đã được cập nhật. Vui lòng đăng nhập lại.", Text,
                    MessageBoxButtons.OK, MessageBoxIcon.Information);
                ReturnToSignIn();
                return;
            }
            await LoadSelectedPage();
        }

        private void ReturnToSignIn()
        {
            if (IsDisposed) return;
            SignInAgain = true;
            Close();
        }

        private async Task Manage(Panel page, string key, bool fromRow, string optionKind = null)
        {
            var values = fromRow ? SelectedValues(grids[page]) : null;
            if (await SaveEditor(this, key, values, optionKind)) await LoadSelectedPage();
        }

        private static string[] SelectedValues(DataGridView grid)
        {
            var selected = grid.CurrentRow;
            if (selected == null) throw new InvalidOperationException("Chọn dòng trước khi tiếp tục.");
            return selected.Cells.Cast<DataGridViewCell>().Select(cell => Convert.ToString(cell.Value)).ToArray();
        }

        private async Task<bool> SaveEditor(IWin32Window owner, string key, string[] values, string optionKind = null, string product = null)
        {
            var input = SqlStaffEditors.Show(owner, key, values, optionKind, product);
            if (input == null) return false;
            input["requestKey"] = Guid.NewGuid().ToString();
            await api.Post<object>("manage/" + key, input);
            return true;
        }

        private async Task ManageSizes(Panel page)
        {
            string drink = SelectedValues(grids[page])[1];
            var records = await api.Get<SqlDisplayPage>("records/options");
            if (IsDisposed || page != activePage) return;

            using (var dialog = new Form
            {
                Text = "Kích cỡ · " + drink, StartPosition = FormStartPosition.CenterParent,
                ClientSize = new Size(610, 365), MinimumSize = new Size(490, 320), Font = Font,
                ForeColor = Espresso, BackColor = Cream, Padding = new Padding(12), ShowInTaskbar = false
            })
            {
                var grid = new DataGridView
                {
                    Dock = DockStyle.Fill, ReadOnly = true, RowHeadersVisible = false, MultiSelect = false,
                    AllowUserToAddRows = false, AllowUserToDeleteRows = false,
                    SelectionMode = DataGridViewSelectionMode.FullRowSelect, AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill
                };
                StaffStyle.StyleGrid(grid);
                void Bind(SqlDisplayPage data)
                {
                    data.Values = data.Values.Where(row => row[0] == "Kích cỡ" && row[1] == drink).ToArray();
                    FillRecords(grid, data);
                }
                Bind(records);
                var bar = new FlowLayoutPanel { Dock = DockStyle.Top, Height = 42 };
                var add = StaffStyle.ActionButton("Thêm kích cỡ", true);
                var edit = StaffStyle.ActionButton("Sửa kích cỡ");
                var feedback = StaffStyle.Caption("", 9F, false, StaffStyle.Muted);
                feedback.Dock = DockStyle.Bottom;
                feedback.Height = 27;
                var updating = false;
                async Task Edit(bool existing)
                {
                    if (updating) return;
                    updating = true;
                    add.Enabled = edit.Enabled = false;
                    try
                    {
                        feedback.Text = "";
                        if (await SaveEditor(dialog, "options", existing ? SelectedValues(grid) : null, "size", drink))
                        {
                            var result = await api.Get<SqlDisplayPage>("records/options");
                            if (!dialog.IsDisposed) Bind(result);
                        }
                    }
                    catch (InvalidOperationException error) { if (!dialog.IsDisposed) feedback.Text = error.Message; }
                    catch (HttpRequestException) { if (!dialog.IsDisposed) feedback.Text = "Chưa kết nối được API."; }
                    catch (TaskCanceledException) { if (!dialog.IsDisposed) feedback.Text = "API chưa phản hồi."; }
                    finally
                    {
                        updating = false;
                        if (!dialog.IsDisposed) add.Enabled = edit.Enabled = true;
                    }
                }
                add.Click += async (sender, args) => await Edit(false);
                edit.Click += async (sender, args) => await Edit(true);
                dialog.FormClosing += (sender, args) => { if (updating) args.Cancel = true; };
                bar.Controls.Add(add);
                bar.Controls.Add(edit);
                dialog.Controls.Add(grid);
                dialog.Controls.Add(bar);
                dialog.Controls.Add(feedback);
                dialog.ShowDialog(this);
            }
        }

        private static string Csv(string value)
        {
            if (!string.IsNullOrEmpty(value) && "=+-@\t\r".IndexOf(value[0]) >= 0 && !long.TryParse(value, out _)) value = "'" + value;
            return "\"" + (value ?? "").Replace("\"", "\"\"") + "\"";
        }

        private void ExportReport(DataGridView grid)
        {
            if (grid.Rows.Count == 0) throw new InvalidOperationException("Báo cáo hiện chưa có dòng để xuất.");
            using (var dialog = new SaveFileDialog { Filter = "CSV (*.csv)|*.csv", FileName = "hien-coffee-sqlserver.csv" })
            {
                if (dialog.ShowDialog(this) != DialogResult.OK) return;
                try
                {
                    using (var stream = new StreamWriter(dialog.FileName, false, new UTF8Encoding(true)))
                    {
                        stream.WriteLine(string.Join(",", grid.Columns.Cast<DataGridViewColumn>().Select(column => Csv(column.HeaderText))));
                        foreach (DataGridViewRow row in grid.Rows)
                            stream.WriteLine(string.Join(",", row.Cells.Cast<DataGridViewCell>().Select(cell => Csv(Convert.ToString(cell.Value)))));
                    }
                }
                catch (IOException) { throw new InvalidOperationException("Chưa lưu được tệp CSV."); }
                catch (UnauthorizedAccessException) { throw new InvalidOperationException("Thư mục chưa cho phép lưu tệp CSV."); }
            }
        }

        private Button AddAction(Panel page, string text, Func<Task> action)
        {
            var bar = (FlowLayoutPanel)page.Controls.Find("tools", true)[0];
            var button = StaffStyle.ActionButton(text, bar.Controls.Count == 1);
            button.Click += async (sender, args) => await Run(action);
            bar.Controls.Add(button);
            return button;
        }

        private async Task Run(Func<Task> action)
        {
            if (busy || IsDisposed) return;
            busy = true;
            try
            {
                await ExecuteAction(action);
                while (pageLoadPending && !IsDisposed)
                {
                    pageLoadPending = false;
                    await ExecuteAction(LoadSelectedPage);
                }
            }
            finally { busy = false; }
        }

        private async Task ExecuteAction(Func<Task> action)
        {
            var page = activePage;
            try
            {
                await action();
                if (!IsDisposed && page == activePage)
                    notice.Text = "SQL Server · Đã cập nhật lúc " + DateTime.Now.ToString("HH:mm:ss");
            }
            catch (InvalidOperationException issue) { if (!IsDisposed && page == activePage) notice.Text = issue.Message; }
            catch (HttpRequestException) { if (!IsDisposed && page == activePage) notice.Text = "Chưa kết nối được API. Hãy kiểm tra web bản sao đang chạy."; }
            catch (TaskCanceledException) { if (!IsDisposed && page == activePage) notice.Text = "API chưa phản hồi. Bấm Tải lại để kiểm tra."; }
        }

        private async Task LoadSelectedPage()
        {
            var page = activePage;
            if (page == dashboardPage)
            {
                var result = await api.Get<SqlDashboard>("dashboard");
                if (!IsDisposed) overview.Bind(result);
            }
            else if (page == tablePage || page == qrPage)
            {
                var source = await api.Get<SqlTable[]>("tables");
                if (!IsDisposed) Fill(grids[page], source, table => table.Id, table => new object[]
                {
                    table.Code, table.Active ? "Có" : "Ngừng", table.SessionStatus == "open" ? "Đang mở" :
                    table.SessionStatus == "expired" ? "Hết hạn" : "Đã đóng", SqlDisplay.Date(table.ExpiresAt),
                    table.PendingOrders, table.ActiveOrders
                });
            }
            else if (page == orderPage)
            {
                var source = await api.Get<SqlOrderRow[]>("orders");
                if (!IsDisposed) orderBoard.Bind(source);
            }
            else if (page != null && page == accountsPage)
            {
                var result = await api.Get<SqlStaffAccount[]>("accounts");
                if (!IsDisposed) accountDirectory.Bind(result);
            }
            else if (page != null && readPages.TryGetValue(page, out string key))
            {
                var value = await api.Get<SqlDisplayPage>("records/" + key);
                if (IsDisposed) return;
                if (recordFilters.TryGetValue(page, out var matches)) value.Values = value.Values.Where(row => matches(row)).ToArray();
                if (reports.TryGetValue(page, out var report)) value = report.Bind(value);
                FillRecords(grids[page], value);
            }
        }

        private static void FillRecords(DataGridView grid, SqlDisplayPage page)
        {
            grid.Columns.Clear();
            AddColumns(grid, page.Columns);
            foreach (var row in page.Values) grid.Rows.Add(row.Cast<object>().ToArray());
        }

        internal static string OrderLabel(string status) => OrderLabels.TryGetValue(status ?? "", out string label) ? label : status ?? "—";
        internal static string PaymentLabel(string status) => PaymentLabels.TryGetValue(status ?? "", out string label) ? label : status ?? "—";

        private static void AddColumns(DataGridView grid, IEnumerable<string> headers)
        {
            foreach (string header in headers)
            {
                int width = Math.Max(78, TextRenderer.MeasureText(header, grid.Font).Width + 18);
                if (header == "Mã hóa đơn") width = Math.Max(width, 200);
                if (header == "Mã đơn") width = Math.Max(width, 160);
                grid.Columns.Add(new DataGridViewTextBoxColumn { Name = header, HeaderText = header, MinimumWidth = width });
            }
        }

        private static void FormatGridCell(object sender, DataGridViewCellFormattingEventArgs e)
        {
            if (e.RowIndex < 0 || !(e.Value is string value) || value.Length == 0) return;
            string header = ((DataGridView)sender).Columns[e.ColumnIndex].HeaderText;
            if (header.StartsWith("Thời điểm", StringComparison.Ordinal) || header == "Ngày ghi nhận")
            {
                e.Value = SqlDisplay.Date(value);
                e.FormattingApplied = true;
            }
            else if (header.EndsWith("(₫)", StringComparison.Ordinal) && long.TryParse(value, out _))
            {
                e.Value = SqlDisplay.Amount(value);
                e.FormattingApplied = true;
            }
        }

        private static void Fill<T>(DataGridView grid, IEnumerable<T> objects, Func<T, string> id, Func<T, object[]> cells) where T : class
        {
            var previous = grid.CurrentRow?.Tag as T;
            string selection = previous != null ? id(previous) : null;
            grid.Rows.Clear();
            foreach (var record in objects)
            {
                var row = grid.Rows[grid.Rows.Add(cells(record))];
                row.Tag = record;
                if (selection != null && id(record) == selection) grid.CurrentCell = row.Cells[0];
            }
        }

        private async Task EditSession(bool close)
        {
            var selected = grids[qrPage].CurrentRow?.Tag as SqlTable;
            if (selected == null) throw new InvalidOperationException("Chọn bàn trước khi đổi phiên.");
            string intent = close ? "close" : selected.SessionStatus == "open" ? "rotate" : "open";
            if (close && !Confirm("Đóng phiên của bàn " + selected.Code + "?")) return;
            if (intent == "rotate" && !Confirm("Đổi QR của bàn " + selected.Code + "?")) return;
            var qr = await api.Post<SqlQr>("tables/" + selected.Id + "/session", new { intent, expected = selected.SessionId });
            await LoadSelectedPage();
            if (!IsDisposed && !string.IsNullOrEmpty(qr?.Url))
            {
                using (var card = new QrCardForm(qr.Code, qr.Url, SqlDisplay.VietnamDate(qr.ExpiresAt), true))
                    card.ShowDialog(this);
            }
        }

        private SqlOrderRow SelectedOrder()
        {
            return orderBoard.Selected ?? throw new InvalidOperationException("Chọn một đơn hàng trước khi tiếp tục.");
        }

        private async Task ShowOrder()
        {
            var order = SelectedOrder();
            var item = await api.Get<SqlOrderRow>("orders/" + order.Id);
            if (IsDisposed) return;
            string title = item.Code + " · Bàn " + item.Table;
            string note = OrderLabel(item.Status) + " · " + PaymentLabel(item.PaymentStatus) + " · " + SqlDisplay.Amount(item.Total);
            if (item.Invoice != null) note += Environment.NewLine + "Hóa đơn " + item.Invoice.Code + " · " + SqlDisplay.Date(item.Invoice.IssuedAt);
            SampleDialogs.Open(this, new SampleForm(title, note)
            {
                Columns = new[] { "Món", "Kích cỡ", "Số lượng", "Topping và ghi chú", "Thành tiền" },
                Rows = item.Lines.Select(line => new[]
                {
                    line.Name, line.Variant ?? "—", line.Quantity.ToString(),
                    string.Join(", ", (line.Toppings ?? new SqlTopping[0]).Select(topping => topping.Name + " × " + topping.Quantity)) +
                    (string.IsNullOrWhiteSpace(line.Note) ? "" : " · " + line.Note), SqlDisplay.Amount(line.LineTotal)
                }).ToArray()
            });
        }

        private async Task MoveOrder()
        {
            var order = SelectedOrder();
            string target;
            switch (order.Status)
            {
                case "PENDING": target = "ACCEPTED"; break;
                case "ACCEPTED": target = "PREPARING"; break;
                case "PREPARING": target = "READY"; break;
                case "READY": target = "SERVED"; break;
                case "SERVED": target = "COMPLETED"; break;
                default: throw new InvalidOperationException("Đơn đã kết thúc.");
            }
            if (!Confirm(order.Code + " → " + OrderLabels[target] + "?")) return;
            await api.Post<SqlOrderRow>("orders/" + order.Id + "/transition", new { expected = order.Status, target, reason = "" });
            await LoadSelectedPage();
        }

        private async Task CollectCash()
        {
            var order = SelectedOrder();
            if (!Confirm("Đã nhận " + SqlDisplay.Amount(order.Total) + " từ khách cho đơn " + order.Code + "?")) return;
            await api.Post<object>("orders/" + order.Id + "/cash", new { key = Guid.NewGuid().ToString(), confirmed = true });
            await LoadSelectedPage();
        }

        private async Task Refund(bool cancel)
        {
            var order = SelectedOrder();
            string[] details = PromptPayment(cancel ? "Hoàn tiền và hủy" : "Hoàn tiền", order.Code, !cancel);
            if (details == null) return;
            await api.Post<object>("orders/" + order.Id + "/refund", new
            {
                key = Guid.NewGuid().ToString(), confirmed = true, reason = details[0], amount = cancel ? "0" : details[1], cancel
            });
            await LoadSelectedPage();
        }

        private async Task CancelUnpaid()
        {
            var order = SelectedOrder();
            var details = PromptPayment("Hủy đơn chưa thu", order.Code, false);
            if (details == null) return;
            await api.Post<object>("orders/" + order.Id + "/transition",
                new { expected = order.Status, target = "CANCELLED", reason = details[0] });
            await LoadSelectedPage();
        }

        private string[] PromptPayment(string title, string code, bool amount)
        {
            string[] result = null;
            var reason = new SampleField("Lý do", "", 250);
            SampleDialogs.Open(this, new SampleForm(title, "Đơn " + code)
            {
                Fields = amount ? new[] { reason, new SampleField("Số tiền hoàn (₫)", "", 16) } : new[] { reason },
                SaveLabel = "Xác nhận",
                Save = input =>
                {
                    if (string.IsNullOrWhiteSpace(input.Fields[0])) return "Nhập lý do trước khi tiếp tục.";
                    if (amount && (!long.TryParse(input.Fields[1], out long value) || value <= 0))
                        return "Nhập số nguyên VND dương.";
                    result = input.Fields;
                    return null;
                }
            });
            return result;
        }

        private bool Confirm(string text) => MessageBox.Show(this, text, Text, MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes;
    }
}
