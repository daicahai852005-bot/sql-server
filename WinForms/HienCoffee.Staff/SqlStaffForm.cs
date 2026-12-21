
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Net.Http;
using System.Threading.Tasks;
using CancellationTokenSource = System.Threading.CancellationTokenSource;
using CancellationToken = System.Threading.CancellationToken;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal sealed partial class SqlStaffForm : Form
    {
        private readonly SqlStaffClient api;
        private readonly StaffDashboardView overview;
        private readonly Label breadcrumb = StaffStyle.Caption("", 10F, true);
        private readonly Label description = StaffStyle.Caption("", 10F, false, StaffStyle.Muted);
        private readonly Dictionary<Panel, string> descriptions = new Dictionary<Panel, string>();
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


        private Panel activePage;
        private bool busy;
        private bool checkingSession;
        private bool pageLoadPending;
        private CancellationTokenSource pageRead;
        private Task refreshTask = Task.CompletedTask;
        private bool needsRefresh;
        private bool waitingForRow;
        private readonly CancellationTokenSource warmup = new CancellationTokenSource();
        private readonly Dictionary<Panel, SqlPage<SqlDisplayPage>> prepared = new Dictionary<Panel, SqlPage<SqlDisplayPage>>();
        private readonly Dictionary<Panel, (string Path, string Payload)> rendered =
            new Dictionary<Panel, (string Path, string Payload)>();
        private readonly Dictionary<Panel, DateTime> updated = new Dictionary<Panel, DateTime>();
        private SqlPage<SqlTable[]> latestTables;
        private DateTime tablesReadAt;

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
            overview = new StaffDashboardView(api.Staff.Role);

            DoubleBuffered = true;
            Name = "SqlStaffForm";
            Text = "Biển Cà Phê — Quản lý SQL Server";
            BackColor = Cream;
            ForeColor = Espresso;
            Font = new Font("Segoe UI", 10F);
            ClientSize = new Size(1130, 680);
            MinimumSize = new Size(860, 510);
            StartPosition = FormStartPosition.CenterScreen;
            BuildLayout();

            var overviewGroup = AddGroup("Tổng quan");
            dashboardPage = AddWorkspacePage(overviewGroup, "Bảng điều khiển",
                "Theo dõi doanh thu, tiền thu và vận hành quán.");
            pageTitles[dashboardPage] = "Tổng quan";
            dashboardPage.Controls.Add(overview);

            if (SqlOrderDetailForm.CanReadOrders(api.Staff.Role))
            {
                var salesGroup = AddGroup("Bán hàng");
                orderPage = AddWorkspacePage(salesGroup, "Đơn hàng", "Theo dõi và xử lý đơn tại quán.");
                orderBoard = new StaffOrderBoard(api.Staff.Role,
                    order => Run(() => ShowOrder(order)), () => Run(LoadSelectedPage));
                orderPage.Controls.Add(orderBoard);

                if (CanEditCatalog)
                {
                    tablePage = AddTablesWorkspace(salesGroup, false);
                    qrPage = AddTablesWorkspace(salesGroup, true);
                }
            }

            var menuGroup = AddGroup("Thực đơn");
            if (CanEditCatalog) AddCatalogWorkspaces(menuGroup);
            if (CanReadStock)
            {
                if (CanEditCatalog) AddRecipeWorkspace(menuGroup);
                AddInventoryWorkspaces(AddGroup("Kho"));
            }

            AddAccountingWorkspaces();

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
                AddSettings(system);
            }

            FilterNavigation();
            api.DataWritten += DiscardPreparedData;
            api.SessionExpired += OnSessionExpired;
            navigation.ExpandAll();
            ShowPage(dashboardPage, overviewGroup.FirstNode);
            navigation.SelectedNode = overviewGroup.FirstNode;
            navigation.AfterSelect += NavigationAfterSelect;
            Shown += async (sender, args) =>
            {
                await Run(LoadSelectedPage);
                if (IsDisposed) return;
                refreshTimer.Start();
                await PrepareLists(warmup.Token);
            };
            refreshTimer.Tick += async (sender, args) =>
            {
                if (checkingSession) return;
                if (!busy && pageRead == null &&
                    (activePage == tablePage || activePage == qrPage || activePage == orderPage || activePage == dashboardPage))
                {
                    await Run(LoadSelectedPage);
                    return;
                }
                // Static pages and modal dialogs also need to observe server-side revocation.
                checkingSession = true;
                try { await api.Get<object>("session"); }
                catch (HttpRequestException) { /* Retry on the next tick. */ }
                catch (OperationCanceledException) { }
                catch (InvalidOperationException) { /* A 401 is handled centrally by the client. */ }
                finally { checkingSession = false; }
            };
            FormClosed += (sender, args) =>
            {
                refreshTimer.Dispose();
                pageRead?.Cancel();
                api.SessionExpired -= OnSessionExpired;
                api.DataWritten -= DiscardPreparedData;
                DiscardPreparedData();
                warmup.Dispose();
                rendered.Clear();
            };
        }

        private void BuildLayout()
        {
            // Keep the workspace at a usable size while Windows minimizes the form.
            var shell = new TableLayoutPanel
            {
                Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1,
                MinimumSize = MinimumSize - (Size - ClientSize)
            };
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
                Margin = new Padding(0), Text = "Biển Cà Phê"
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
            var roleLabel = StaffAccountDirectory.RoleLabel(api.Staff.Role);
            var accountLabel = string.Equals(api.Staff.Name, roleLabel, StringComparison.CurrentCultureIgnoreCase)
                ? roleLabel : roleLabel + " · " + api.Staff.Name;
            var account = StaffStyle.Caption(accountLabel, 10F, true);
            account.TextAlign = ContentAlignment.MiddleRight;
            account.AutoEllipsis = true;
            top.Controls.Add(breadcrumb, 0, 0);
            top.Controls.Add(account, 1, 0);
            var signOut = StaffStyle.ActionButton("Đăng xuất");
            signOut.Anchor = AnchorStyles.Right;
            signOut.Margin = new Padding(12, 0, 0, 0);
            signOut.Click += async (sender, args) => await Run(SignOut);
            top.Controls.Add(signOut, 2, 0);
            pageShell.Controls.Add(top, 0, 0);

            var content = new TableLayoutPanel
            {
                Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 4, Margin = new Padding(0), Padding = new Padding(21, 15, 21, 4)
            };
            content.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 72F));
            content.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 28F));
            content.RowStyles.Add(new RowStyle(SizeType.Absolute, 45F));
            content.RowStyles.Add(new RowStyle(SizeType.Absolute, 34F));
            content.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            content.RowStyles.Add(new RowStyle(SizeType.Absolute, 27F));
            heading.Font = new Font("Segoe UI", 20F, FontStyle.Bold);
            heading.Margin = new Padding(0);
            notice.ForeColor = StaffStyle.Muted;
            notice.Font = new Font("Segoe UI", 9F);
            notice.Margin = new Padding(0);
            content.Controls.Add(heading, 0, 0);
            content.Controls.Add(description, 0, 1);
            content.Controls.Add(pageActions, 1, 0);
            content.SetRowSpan(pageActions, 2);
            content.Controls.Add(workspace, 0, 2);
            content.SetColumnSpan(workspace, 2);
            content.Controls.Add(notice, 0, 3);
            content.SetColumnSpan(notice, 2);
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
            pageRead?.Cancel();
            var content = (TableLayoutPanel)workspace.Parent;
            content.SuspendLayout();
            workspace.SuspendLayout();
            try
            {
                if (activePage != null) activePage.Visible = false;
                activePage = page;
                activePage.Visible = true;
                heading.Text = pageTitles.TryGetValue(page, out string title) ? title : node.Text;
                breadcrumb.Text = page == dashboardPage ? "Tổng quan" : "Tổng quan  ›  " + node.Text;
                description.Text = descriptions.TryGetValue(page, out string caption) ? caption : "";
                content.RowStyles[1].Height = description.Text.Length == 0 ? 8F : 34F;
                foreach (var action in headerButtons) action.Value.Visible = action.Key == page;
                notice.Text = LoadingText(page);
            }
            finally
            {
                content.ResumeLayout();
                workspace.ResumeLayout();
            }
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

        private void AddSettings(TreeNode group)
        {
            var page = AddWorkspacePage(group, "Cài đặt");
            var card = new StaffCard { Dock = DockStyle.Top, Height = 126, Padding = new Padding(15) };
            var content = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 3, Margin = new Padding(0) };
            content.RowStyles.Add(new RowStyle(SizeType.Absolute, 27F));
            content.RowStyles.Add(new RowStyle(SizeType.Absolute, 31F));
            content.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            var audio = new CheckBox
            {
                Text = "Phát âm báo khi có đơn mới", Checked = orderBoard.AudioEnabled,
                AutoSize = true, Anchor = AnchorStyles.Left
            };
            audio.CheckedChanged += (sender, args) => orderBoard.AudioEnabled = audio.Checked;
            orderBoard.AudioChanged += (sender, args) => audio.Checked = orderBoard.AudioEnabled;
            content.Controls.Add(StaffStyle.Caption("Thông báo đơn hàng", 11F, true), 0, 0);
            content.Controls.Add(audio, 0, 1);
            content.Controls.Add(StaffStyle.Caption("Áp dụng trong phiên đăng nhập này.", 9F, false, StaffStyle.Muted), 0, 2);
            card.Controls.Add(content);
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
            if (!Confirm(operation + " tài khoản", account.Email, operation + " tài khoản")) return Task.CompletedTask;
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

        private async Task SignOut()
        {
            pageRead?.Cancel();
            await api.SignOut();
            ReturnToSignIn();
        }

        private void OnSessionExpired()
        {
            // A failed read may come from a background preload or a modal editor.
            if (!IsHandleCreated || IsDisposed || Disposing) return;
            try
            {
                BeginInvoke(new Action(() =>
                {
                    if (IsDisposed || Disposing || SignInAgain) return;
                    refreshTimer.Stop();
                    Hide();
                    foreach (var dialog in Application.OpenForms.Cast<Form>().Reverse().ToArray())
                    {
                        if (dialog == this || !dialog.Modal || dialog.InvokeRequired) continue;
                        dialog.DialogResult = DialogResult.Cancel;
                        dialog.Close();
                    }
                    ReturnToSignIn();
                }));
            }
            catch (InvalidOperationException) when (!IsHandleCreated || IsDisposed || Disposing) { }
        }

        private void ReturnToSignIn()
        {
            if (IsDisposed) return;
            SignInAgain = true;
            Close();
        }

        private async Task<bool> SaveEditor(IWin32Window owner, string key, string[] values, string optionKind = null, string product = null)
        {
            var input = SqlStaffEditors.Show(owner, key, values, optionKind, product);
            if (input == null) return false;
            input["requestKey"] = Guid.NewGuid().ToString();
            await api.Post<object>("manage/" + key, input);
            return true;
        }

        private static string Csv(string value)
        {
            if (!string.IsNullOrEmpty(value) && "=+-@\t\r".IndexOf(value[0]) >= 0 && !long.TryParse(value, out _)) value = "'" + value;
            return "\"" + (value ?? "").Replace("\"", "\"\"") + "\"";
        }

        private Button AddAction(Panel page, string text, Func<Task> action)
        {
            var bar = (FlowLayoutPanel)page.Controls.Find("tools", true)[0];
            var button = StaffStyle.ActionButton(text, bar.Controls.Count == 1);
            button.Click += async (sender, args) => await Run(action);
            bar.Controls.Add(button);
            return button;
        }

        // Each form belongs to one authenticated session. Never preload hidden sections,
        // orders (which process expirations), accounts or financial reports.
        private async Task PrepareLists(CancellationToken cancellation)
        {
            try
            {
                if (tablePage != null && !tablePage.IsDisposed)
                {
                    await Task.Delay(200, cancellation);
                    if (!busy && pageRead == null && latestTables == null)
                    {
                        var tables = await api.GetPage<SqlTable[]>("tables", null, cancellation);
                        cancellation.ThrowIfCancellationRequested();
                        if (latestTables == null && activePage != tablePage && activePage != qrPage)
                        {
                            latestTables = tables;
                            tablesReadAt = DateTime.Now;
                        }
                    }
                }
                foreach (string key in new[] { "categories", "menu", "options", "inventory", "suppliers" })
                {
                    var page = readPages.FirstOrDefault(pair => pair.Value == key).Key;
                    if (page == null || page.IsDisposed) continue;
                    await Task.Delay(200, cancellation);
                    if (busy || pageRead != null || page == activePage || rendered.ContainsKey(page)) continue;
                    var result = await api.GetPage<SqlDisplayPage>("records/" + key, null, cancellation);
                    cancellation.ThrowIfCancellationRequested();
                    if (page != activePage && !rendered.ContainsKey(page)) prepared[page] = result;
                }
            }
            catch (OperationCanceledException) { }
            catch (HttpRequestException) { }
            catch (InvalidOperationException) { } // A foreground read will report the error.
        }

        private void DiscardPreparedData()
        {
            warmup.Cancel();
            prepared.Clear();
            latestTables = null;
        }

        private string LoadingText(Panel page) => updated.TryGetValue(page, out DateTime last)
            ? "Đang cập nhật · Dữ liệu lúc " + last.ToString("HH:mm:ss")
            : "Đang tải dữ liệu…";

        private async Task Run(Func<Task> action)
        {
            if (IsDisposed || busy) return;
            // A read never owns the write lock. Navigation can start a replacement GET
            // immediately, even if the previous HTTP request has not finished cancelling.
            if (action == LoadSelectedPage)
            {
                refreshTask = ExecuteAction(action);
                await refreshTask;
                return;
            }

            if (action != SignOut && (pageRead != null || needsRefresh))
            {
                // Never submit an old row after a failed refresh or a change of selection.
                if (waitingForRow) return;
                waitingForRow = true;
                var page = activePage;
                rendered.TryGetValue(page, out var before);
                try
                {
                    if (pageRead == null) refreshTask = ExecuteAction(LoadSelectedPage);
                    var pending = refreshTask;
                    await pending;
                    if (IsDisposed || busy || needsRefresh || activePage != page || pending != refreshTask) return;
                    if (before.Payload != null && rendered.TryGetValue(page, out var after) &&
                        (before.Path != after.Path || before.Payload != after.Payload))
                    {
                        notice.Text = "Dữ liệu vừa thay đổi. Vui lòng chọn lại thao tác.";
                        return;
                    }
                }
                finally { waitingForRow = false; }
            }
            busy = true;
            try { await ExecuteAction(action); }
            finally { busy = false; }
            if (pageLoadPending && !IsDisposed) await Run(LoadSelectedPage);
        }

        private async Task ExecuteAction(Func<Task> action)
        {
            var page = activePage;
            try { await action(); }
            catch (InvalidOperationException issue) { if (!IsDisposed && page == activePage) notice.Text = issue.Message; }
            catch (HttpRequestException) { if (!IsDisposed && page == activePage) notice.Text = "Chưa kết nối được API. Vui lòng thử lại."; }
            catch (OperationCanceledException) { if (!IsDisposed && page == activePage) notice.Text = "API chưa phản hồi. Vui lòng thử lại."; }
        }

        private async Task LoadSelectedPage()
        {
            if (IsDisposed) return;
            var page = activePage;
            pageLoadPending = false;
            pageRead?.Cancel();
            using (var read = new CancellationTokenSource())
            {
                pageRead = read;
                needsRefresh = true;
                try
                {
                    if (prepared.TryGetValue(page, out var ready))
                    {
                        prepared.Remove(page);
                        BindRecords(page, ready.Data);
                        rendered[page] = ("records/" + readPages[page], ready.Payload);
                    }
                    if ((page == tablePage || page == qrPage) && latestTables != null &&
                        (!updated.TryGetValue(page, out var last) || last < tablesReadAt))
                    {
                        if (!rendered.TryGetValue(page, out var old) || old.Payload != latestTables.Payload)
                            BindTables(page, latestTables.Data);
                        rendered[page] = ("tables", latestTables.Payload);
                        updated[page] = tablesReadAt;
                    }
                    notice.Text = rendered.ContainsKey(page) && !updated.ContainsKey(page)
                        ? "Đang cập nhật dữ liệu…" : LoadingText(page);
                    await LoadPage(page, read.Token);
                    if (read.IsCancellationRequested || IsDisposed) return;
                    needsRefresh = false;
                    updated[page] = DateTime.Now;
                    notice.Text = "SQL Server · Đã cập nhật lúc " + updated[page].ToString("HH:mm:ss");
                }
                catch (Exception issue) when (read.IsCancellationRequested &&
                    (issue is OperationCanceledException || issue is HttpRequestException || issue is InvalidOperationException)) { }
                finally { if (pageRead == read) pageRead = null; }
            }
        }

        private void BindRecords(Panel page, SqlDisplayPage value)
        {
            recordViews[page].Bind(recordHeaders[page], recordProjections[page](value));
            if (recordMetrics.TryGetValue(page, out var measure)) measure(value);
        }

        private async Task Refresh<T>(Panel page, string path, CancellationToken cancellation, Action<T> bind)
        {
            string previous = rendered.TryGetValue(page, out var last) && last.Path == path ? last.Payload : null;
            var result = await api.GetPage<T>(path, previous, cancellation);
            if (IsDisposed || page != activePage || cancellation.IsCancellationRequested) return;
            if (result != null)
            {
                bind(result.Data);
                rendered[page] = (path, result.Payload);
            }
            if (path == "tables")
            {
                if (result is SqlPage<SqlTable[]> tables) latestTables = tables;
                tablesReadAt = DateTime.Now;
            }
        }

        private async Task LoadPage(Panel page, CancellationToken cancellation)
        {
            if (page == dashboardPage)
                await Refresh<SqlDashboard>(page, "dashboard", cancellation, overview.Bind);
            else if (page == tablePage || page == qrPage)
                await Refresh<SqlTable[]>(page, "tables", cancellation, source => BindTables(page, source));
            else if (page == orderPage)
            {
                // The order board also expires its own temporary highlights.
                var source = await api.Get<SqlOrderRow[]>("orders", cancellation);
                if (!IsDisposed && page == activePage && !cancellation.IsCancellationRequested) orderBoard.Bind(source);
            }
            else if (page == accountsPage)
                await Refresh<SqlStaffAccount[]>(page, "accounts", cancellation, accountDirectory.Bind);
            else if (financeViews.TryGetValue(page, out var finance))
                await Refresh<SqlFinancePage>(page, finance.ApiPath, cancellation, finance.Bind);
            else if (readPages.TryGetValue(page, out string key))
                await Refresh<SqlDisplayPage>(page, "records/" + key, cancellation, value => BindRecords(page, value));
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

        private async Task EditSession(SqlTable selected, bool close)
        {
            string intent = close ? "close" : selected.SessionStatus == "open" ? "rotate" : "open";
            if (close && !Confirm("Đóng phiên bàn " + selected.Code,
                "Mã QR của phiên này sẽ hết hiệu lực sau khi đóng.", "Đóng phiên")) return;
            if (intent == "rotate" && !Confirm("Đổi mã QR bàn " + selected.Code,
                "Mã QR hiện tại sẽ hết hiệu lực sau khi tạo mã mới.", "Đổi mã QR")) return;
            var qr = await api.Post<SqlQr>("tables/" + selected.Id + "/session", new { intent, expected = selected.SessionId });
            await LoadSelectedPage();
            if (!IsDisposed && !string.IsNullOrEmpty(qr?.Url))
            {
                using (var card = new QrCardForm(qr.Code, qr.Url, SqlDisplay.VietnamDate(qr.ExpiresAt), true))
                    card.ShowDialog(this);
            }
        }

        private async Task ShowOrder(SqlOrderRow order)
        {
            Task<SqlOrderRow> ReadOrder() => api.Get<SqlOrderRow>("orders/" + order.Id);
            var detail = await ReadOrder();
            if (IsDisposed || activePage != orderPage) return;

            using (var dialog = new SqlOrderDetailForm(detail, api.Staff.Role, ReadOrder, ApplyOrderOperation))
            {
                var result = dialog.ShowDialog(this);
                if (IsDisposed || activePage != orderPage) return;
                if (result == DialogResult.OK) orderBoard.ShowServed(order.Id);
            }
            await LoadSelectedPage();
        }

        private async Task<bool> ApplyOrderOperation(IWin32Window owner, SqlOrderRow order, StaffOrderOperation operation, string target)
        {
            string path = "orders/" + order.Id;
            switch (operation)
            {
                case StaffOrderOperation.Transition:
                    if (!Confirm("Chuyển trạng thái đơn", "Đơn " + order.Code + " sẽ chuyển sang “" +
                        OrderLabel(target) + "”.", "Chuyển trạng thái", owner)) return false;
                    var updated = await api.Post<SqlOrderRow>(path + "/transition", new { expected = order.Status, target, reason = "" });
                    if (target == "SERVED" && (updated?.Id != order.Id || updated.Status != target))
                        throw new InvalidOperationException("Chưa xác nhận được trạng thái phục vụ. Hãy tải lại chi tiết đơn.");
                    return true;
                case StaffOrderOperation.Cash:
                    if (!Confirm("Xác nhận thu tiền mặt", "Đã nhận " + SqlDisplay.Amount(order.Total) +
                        " từ khách cho đơn " + order.Code + ".", "Xác nhận đã thu", owner)) return false;
                    await api.Post<object>(path + "/cash", new { key = Guid.NewGuid().ToString(), confirmed = true });
                    return true;
                case StaffOrderOperation.Refund:
                case StaffOrderOperation.RefundAndCancel:
                    bool cancel = operation == StaffOrderOperation.RefundAndCancel;
                    var refund = PromptPayment(owner, cancel ? "Hoàn tiền và hủy" : "Hoàn tiền", order.Code, !cancel);
                    if (refund == null) return false;
                    await api.Post<object>(path + "/refund", new
                    {
                        key = Guid.NewGuid().ToString(), confirmed = true, reason = refund[0], amount = cancel ? "0" : refund[1], cancel
                    });
                    return true;
                case StaffOrderOperation.Cancel:
                    var reason = PromptPayment(owner, "Hủy đơn chưa thu", order.Code, false);
                    if (reason == null) return false;
                    await api.Post<object>(path + "/transition", new { expected = order.Status, target = "CANCELLED", reason = reason[0] });
                    return true;
                default:
                    throw new InvalidOperationException("Thao tác đơn hàng chưa hợp lệ.");
            }
        }

        private static string[] PromptPayment(IWin32Window owner, string title, string code, bool amount)
        {
            string[] result = null;
            var reason = new SampleField("Lý do", "", 250);
            SampleDialogs.Open(owner, new SampleForm(title, "Đơn " + code)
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

        private bool Confirm(string title, string detail, string action, IWin32Window owner = null)
        {
            using (var dialog = new StaffConfirmationDialog(title, detail, action))
                return dialog.ShowDialog(owner ?? this) == DialogResult.Yes;
        }
    }
}
