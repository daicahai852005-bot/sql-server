
using System;
using System.Drawing;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal sealed class StaffOrderBoard : UserControl
    {
        private static readonly string[] states = { "PENDING", "PREPARING", "SERVED", "COMPLETED", "CANCELLED" };
        private const int ActiveStateCount = 3;
        private static readonly Color[] laneColors =
        {
            Color.FromArgb(251, 224, 224), Color.FromArgb(255, 240, 197), Color.FromArgb(223, 242, 226),
            Color.FromArgb(223, 242, 226), Color.FromArgb(247, 235, 228)
        };

        private readonly FlowLayoutPanel[] lanes = new FlowLayoutPanel[states.Length];
        private readonly TableLayoutPanel[] emptyLanes = new TableLayoutPanel[states.Length];
        private readonly Label[] laneCounts = new Label[states.Length];
        private readonly TableLayoutPanel activeBoard;
        private readonly TableLayoutPanel historyBoard;
        private readonly Panel boardHost = new Panel { Dock = DockStyle.Fill, AutoScroll = true, Margin = new Padding(0) };
        private readonly Label pending = StaffStyle.Caption("", 10F, true, StaffStyle.Accent);
        private readonly TextBox code = new TextBox { MaxLength = 32 };
        private readonly TextBox table = new TextBox { MaxLength = 20 };
        private readonly ComboBox state = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList };
        private readonly ComboBox payment = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList };
        private readonly DateTimePicker date = new DateTimePicker
        {
            Format = DateTimePickerFormat.Custom, CustomFormat = "dd/MM/yyyy", ShowCheckBox = true, Checked = false
        };
        private readonly ComboBox sort = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList };
        private readonly Button activeTab = StaffStyle.ActionButton("Đang xử lý");
        private readonly Button historyTab = StaffStyle.ActionButton("Lịch sử");
        private readonly Button sound = StaffStyle.ActionButton("Âm báo");
        private readonly Button previous = StaffStyle.ActionButton("Trang trước");
        private readonly Button next = StaffStyle.ActionButton("Trang sau");
        private readonly Label pageLabel = StaffStyle.Caption("Trang 1", 9F, false, StaffStyle.Muted);
        private readonly System.Collections.Generic.Dictionary<string, DateTime> newOrders =
            new System.Collections.Generic.Dictionary<string, DateTime>();
        private const int PageSize = 24;
        private int page = 1;
        private bool audio;
        private readonly Func<SqlOrderRow, Task> openOrder;
        private readonly bool canManageOrders;
        private readonly bool showOrderAmounts;
        private SqlOrderRow[] entries = new SqlOrderRow[0];
        private Func<SqlOrderRow, bool> matchesFilters = order => true;
        private string statusFilter;
        private bool oldestFirst;
        private bool showHistory;

        public event EventHandler AudioChanged;

        public bool AudioEnabled
        {
            get => audio;
            set
            {
                if (audio == value) return;
                audio = value;
                sound.BackColor = audio ? StaffStyle.Cream : Color.White;
                sound.AccessibleDescription = audio ? "Âm báo đang bật" : "Âm báo đang tắt";
                AudioChanged?.Invoke(this, EventArgs.Empty);
            }
        }

        public StaffOrderBoard(string role, Func<SqlOrderRow, Task> openOrder, Func<Task> refresh)
        {
            canManageOrders = SqlOrderDetailForm.CanManageOrders(role);
            showOrderAmounts = SqlOrderDetailForm.CanReadOrderAmounts(role);
            this.openOrder = openOrder;
            Dock = DockStyle.Fill;
            BackColor = StaffStyle.Paper;
            var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 4, Margin = new Padding(0) };
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 51F));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 132F));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 39F));

            var summary = new StaffCard { Dock = DockStyle.Fill, Margin = new Padding(0, 0, 0, 9), Padding = new Padding(10, 4, 6, 4) };
            var tabs = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, Margin = new Padding(0) };
            tabs.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            tabs.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            var toggle = new FlowLayoutPanel { Dock = DockStyle.Fill, AutoSize = true, WrapContents = false, Margin = new Padding(0) };
            toggle.Controls.Add(activeTab);
            toggle.Controls.Add(historyTab);
            sound.AccessibleDescription = "Bật hoặc tắt âm báo đơn mới";
            sound.Click += (sender, args) => AudioEnabled = !AudioEnabled;
            toggle.Controls.Add(sound);
            var refreshButton = StaffStyle.ActionButton("");
            refreshButton.AutoSize = false;
            refreshButton.Width = 35;
            refreshButton.MinimumSize = new Size(35, 0);
            refreshButton.AccessibleName = "Làm mới bảng đơn";
            refreshButton.Image = new Bitmap(StaffStyle.Icon("RefreshCw"), 16, 16);
            refreshButton.Disposed += (sender, args) => refreshButton.Image?.Dispose();
            refreshButton.Click += async (sender, args) => await refresh();
            toggle.Controls.Add(refreshButton);
            tabs.Controls.Add(pending, 0, 0);
            tabs.Controls.Add(toggle, 1, 0);
            summary.Controls.Add(tabs);
            layout.Controls.Add(summary, 0, 0);

            var filterCard = new StaffCard { Dock = DockStyle.Fill, Margin = new Padding(0, 0, 0, 9), Padding = new Padding(10, 6, 10, 5) };
            var filters = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 4, RowCount = 2, Margin = new Padding(0) };
            for (int i = 0; i < 4; i++) filters.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 25F));
            filters.RowStyles.Add(new RowStyle(SizeType.Percent, 50F));
            filters.RowStyles.Add(new RowStyle(SizeType.Percent, 50F));
            sort.Items.AddRange(new object[] { "Mới nhất", "Cũ nhất" });
            sort.SelectedIndex = 0;
            payment.Items.AddRange(new object[] { "Tất cả", "Chưa thu", "Chờ xác nhận", "Đã thu", "Đã hoàn" });
            payment.SelectedIndex = 0;
            SetStates(false);
            AddFilter(filters, "Mã đơn", code, 0, 0);
            AddFilter(filters, "Mã bàn", table, 1, 0);
            AddFilter(filters, "Trạng thái đơn", state, 2, 0);
            AddFilter(filters, "Thanh toán", payment, 3, 0);
            AddFilter(filters, "Ngày đặt", date, 0, 1);
            AddFilter(filters, "Sắp xếp", sort, 1, 1);
            var apply = StaffStyle.ActionButton("Lọc đơn", true);
            apply.AutoSize = false;
            apply.Dock = DockStyle.Bottom;
            apply.Margin = new Padding(0, 0, 8, 3);
            apply.Height = 32;
            apply.Click += (sender, args) => ApplyFilters();
            filters.Controls.Add(apply, 2, 1);
            filterCard.Controls.Add(filters);
            layout.Controls.Add(filterCard, 0, 1);

            activeBoard = CreateBoard(0, ActiveStateCount);
            historyBoard = CreateBoard(ActiveStateCount, states.Length - ActiveStateCount);
            boardHost.Controls.Add(activeBoard);
            boardHost.Controls.Add(historyBoard);
            historyBoard.Visible = false;
            boardHost.ClientSizeChanged += (sender, args) =>
            {
                // The lanes fill the normal viewport and remain readable in shorter windows.
                int height = Math.Max(136, boardHost.ClientSize.Height);
                activeBoard.Height = height;
                historyBoard.Height = height;
            };
            layout.Controls.Add(boardHost, 0, 2);
            var paging = new FlowLayoutPanel
            {
                Dock = DockStyle.Fill, FlowDirection = FlowDirection.RightToLeft,
                Padding = new Padding(0, 4, 0, 0), Margin = new Padding(0)
            };
            pageLabel.Dock = DockStyle.None;
            pageLabel.AutoSize = true;
            pageLabel.Margin = new Padding(8, 8, 8, 0);
            paging.Controls.Add(next);
            paging.Controls.Add(pageLabel);
            paging.Controls.Add(previous);
            previous.Click += (sender, args) => { page--; Render(); };
            next.Click += (sender, args) => { page++; Render(); };
            layout.Controls.Add(paging, 0, 3);
            Controls.Add(layout);
            StyleTabs();

            activeTab.Click += (sender, args) => SetHistory(false);
            historyTab.Click += (sender, args) => SetHistory(true);
            foreach (Control input in new Control[] { code, table, state, payment, date, sort })
                input.KeyDown += (sender, args) =>
                {
                    if (args.KeyCode != Keys.Enter) return;
                    args.SuppressKeyPress = true;
                    ApplyFilters();
                };
        }

        public void Bind(SqlOrderRow[] source)
        {
            bool same = entries.Length == source.Length && entries.Zip(source, (before, after) =>
                before.Id == after.Id && before.Status == after.Status && before.PaymentStatus == after.PaymentStatus &&
                before.Total == after.Total && before.CashRequested == after.CashRequested && before.Code == after.Code &&
                before.Table == after.Table && before.CreatedAt == after.CreatedAt && before.Quantity == after.Quantity &&
                before.SimulatedPayment == after.SimulatedPayment).All(equal => equal);
            if (!same && pending.Text.Length > 0)
            {
                var known = entries.ToDictionary(item => item.Id, item => BoardStatus(item.Status));
                var arriving = source.Where(item => BoardStatus(item.Status) == "PENDING" && !known.ContainsKey(item.Id)
                    || item.Status == "PREPARING" && (!known.TryGetValue(item.Id, out string previous) || previous == "PENDING")).ToArray();
                foreach (var order in arriving) newOrders[order.Id] = DateTime.UtcNow.AddSeconds(90);
                if (audio && arriving.Length > 0) System.Media.SystemSounds.Asterisk.Play();
            }
            var highlighted = new System.Collections.Generic.HashSet<string>(source.Where(item =>
                BoardStatus(item.Status) == "PENDING" || item.Status == "PREPARING").Select(item => item.Id));
            var expired = newOrders.Where(item => item.Value <= DateTime.UtcNow || !highlighted.Contains(item.Key)).Select(item => item.Key).ToArray();
            foreach (var id in expired) newOrders.Remove(id);
            entries = source;
            if (!same || expired.Length > 0 || pending.Text.Length == 0) Render();
        }

        private TableLayoutPanel CreateBoard(int firstState, int count)
        {
            var board = new TableLayoutPanel
            {
                Dock = DockStyle.Top, ColumnCount = count, RowCount = 1, Margin = new Padding(0), Height = 136
            };
            for (int column = 0; column < count; column++) board.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F / count));
            board.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            for (int index = 0; index < count; index++)
            {
                int slot = firstState + index;
                var lane = new StaffCard(laneColors[slot])
                {
                    Dock = DockStyle.Fill, Margin = new Padding(0, 0, index == count - 1 ? 0 : 8, 0), Padding = new Padding(9)
                };
                var content = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, Margin = new Padding(0) };
                content.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
                int headerHeight = TextRenderer.MeasureText("Chờ tiếp nhận", Font).Height + 12;
                content.RowStyles.Add(new RowStyle(SizeType.Absolute, headerHeight));
                content.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
                var bar = new Panel { Dock = DockStyle.Fill, Margin = new Padding(0) };
                var name = StaffStyle.Caption(SqlStaffForm.OrderLabel(states[slot]), 9F, true);
                var badge = new StaffCard { Dock = DockStyle.Right, Margin = new Padding(0), Padding = new Padding(0), Width = headerHeight };
                laneCounts[slot] = StaffStyle.Caption("0", 9F, false);
                laneCounts[slot].TextAlign = ContentAlignment.MiddleCenter;
                badge.Controls.Add(laneCounts[slot]);
                bar.Controls.Add(name);
                bar.Controls.Add(badge);
                var surface = new StaffCard
                {
                    Dock = DockStyle.Fill, Margin = new Padding(0, 6, 0, 0), Padding = new Padding(6)
                };
                var flow = new FlowLayoutPanel
                {
                    Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, AutoScroll = true,
                    WrapContents = false, Margin = new Padding(0), Visible = false, BackColor = Color.Transparent
                };
                lanes[slot] = flow;
                emptyLanes[slot] = EmptyLaneContent();
                surface.Controls.Add(flow);
                surface.Controls.Add(emptyLanes[slot]);
                flow.SizeChanged += (sender, args) =>
                {
                    int width = LaneWidth(flow);
                    foreach (var card in flow.Controls.Cast<Control>().ToArray())
                        if (card.Width != width) card.Width = width;
                };
                content.Controls.Add(bar, 0, 0);
                content.Controls.Add(surface, 0, 1);
                lane.Controls.Add(content);
                board.Controls.Add(lane, index, 0);
            }
            return board;
        }

        private static string BoardStatus(string status)
        {
            if (status == "ACCEPTED") return "PENDING";
            if (status == "READY") return "PREPARING";
            return status;
        }

        private void SetHistory(bool value)
        {
            if (showHistory == value) return;
            showHistory = value;
            boardHost.SuspendLayout();
            activeBoard.Visible = !value;
            historyBoard.Visible = value;
            boardHost.AutoScrollPosition = Point.Empty;
            boardHost.ResumeLayout();
            StyleTabs();
            SetStates(value);
            ApplyFilters();
        }

        private void StyleTabs()
        {
            activeTab.BackColor = showHistory ? Color.White : StaffStyle.Cream;
            historyTab.BackColor = showHistory ? StaffStyle.Cream : Color.White;
        }

        private void SetStates(bool closed)
        {
            state.Items.Clear();
            state.Items.Add("Tất cả");
            foreach (string status in closed ? states.Skip(ActiveStateCount) : states.Take(ActiveStateCount))
                state.Items.Add(SqlStaffForm.OrderLabel(status));
            state.SelectedIndex = 0;
        }

        private static void AddFilter(TableLayoutPanel filters, string title, Control field, int column, int row)
        {
            var block = new Panel { Dock = DockStyle.Fill, Margin = new Padding(0, 0, 8, 3) };
            var label = StaffStyle.Caption(title, 8.5F, true, StaffStyle.Muted);
            label.Dock = DockStyle.Top;
            label.Height = 17;
            field.AccessibleName = title;
            var frame = StaffStyle.InputFrame(field);
            frame.Dock = DockStyle.Bottom;
            block.Controls.Add(frame);
            block.Controls.Add(label);
            filters.Controls.Add(block, column, row);
        }

        private void ApplyFilters()
        {
            string orderCode = code.Text.Trim(), tableCode = table.Text.Trim();
            statusFilter = state.SelectedIndex > 0 ? (string)state.SelectedItem : null;
            DateTime? day = date.Checked ? date.Value.Date : (DateTime?)null;
            int paymentFilter = payment.SelectedIndex;
            oldestFirst = sort.SelectedIndex == 1;
            page = 1;
            matchesFilters = order => Contains(order.Code, orderCode) && Contains(order.Table, tableCode) &&
                (statusFilter == null || SqlStaffForm.OrderLabel(BoardStatus(order.Status)) == statusFilter) &&
                PaymentMatches(order, paymentFilter) && (!day.HasValue || SqlDisplay.VietnamDate(order.CreatedAt).Date == day.Value);
            Render();
        }

        public void ShowServed(string id)
        {
            var row = entries.FirstOrDefault(item => item.Id == id);
            if (row == null || showHistory) return;
            row.Status = "SERVED";
            newOrders.Remove(id);
            // Only relax the applied status filter. Keep the table, date and payment filters.
            if (statusFilter != null && statusFilter != SqlStaffForm.OrderLabel(row.Status))
            {
                state.SelectedIndex = 0;
                statusFilter = null;
            }
            Render(id);
        }

        private void Render(string focusId = null)
        {
            pending.Text = "Chờ tiếp nhận  ·  " + entries.Count(order => BoardStatus(order.Status) == "PENDING");
            var allowed = showHistory ? states.Skip(ActiveStateCount) : states.Take(ActiveStateCount);
            var source = entries.Where(order => allowed.Contains(BoardStatus(order.Status)) && matchesFilters(order));
            var ordered = (oldestFirst ? source.OrderBy(order => order.CreatedAt, StringComparer.Ordinal) :
                source.OrderByDescending(order => order.CreatedAt, StringComparer.Ordinal)).ToArray();
            if (focusId != null)
            {
                int position = Array.FindIndex(ordered, item => item.Id == focusId);
                if (position >= 0) page = position / PageSize + 1;
            }
            int pages = Math.Max(1, (ordered.Length + PageSize - 1) / PageSize);
            page = Math.Min(Math.Max(1, page), pages);
            pageLabel.Text = "Trang " + page;
            previous.Enabled = page > 1;
            next.Enabled = page < pages;
            var visible = ordered.Skip((page - 1) * PageSize).Take(PageSize).ToArray();

            for (int index = showHistory ? ActiveStateCount : 0; index < (showHistory ? states.Length : ActiveStateCount); index++)
            {
                string status = states[index];
                var orders = visible.Where(order => BoardStatus(order.Status) == status).ToArray();
                var flow = lanes[index];
                laneCounts[index].Text = orders.Length.ToString();
                bool hasOrders = orders.Length > 0;
                flow.Visible = hasOrders;
                emptyLanes[index].Visible = !hasOrders;
                if (!hasOrders && flow.Controls.Count == 0) continue;

                flow.SuspendLayout();
                var previousCards = flow.Controls.Cast<Control>().ToArray();
                flow.Controls.Clear();
                foreach (var previousCard in previousCards) previousCard.Dispose();
                Control focusCard = null;
                foreach (var order in orders)
                {
                    var card = CreateOrderCard(order, LaneWidth(flow));
                    flow.Controls.Add(card);
                    if (focusId != null && order.Id == focusId) focusCard = card;
                }
                flow.ResumeLayout();
                if (focusCard != null) flow.ScrollControlIntoView(focusCard);
            }
        }

        private StaffCard CreateOrderCard(SqlOrderRow order, int width)
        {
            bool fresh = newOrders.ContainsKey(order.Id);
            var card = new StaffCard(border: fresh ? StaffStyle.Accent : StaffStyle.Border)
            {
                Width = width, Height = 121, Tag = order, Margin = new Padding(0, 0, 0, 6), Padding = new Padding(8, 5, 8, 6)
            };
            var content = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 4, Margin = new Padding(0) };
            foreach (var height in new[] { 20F, 21F, 21F }) content.RowStyles.Add(new RowStyle(SizeType.Absolute, height));
            content.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            var heading = StaffStyle.Caption(order.Code + " · Bàn " + (order.Table ?? "—"), 9F, true);
            heading.AutoEllipsis = true;
            content.Controls.Add(heading, 0, 0);

            string paymentText = order.CashRequested && order.PaymentStatus == "UNPAID"
                ? "Chờ thu tiền mặt" : SqlStaffForm.PaymentLabel(order.PaymentStatus);
            if (showOrderAmounts)
            {
                if (order.SimulatedPayment) paymentText += " · Tiền mô phỏng";
                paymentText += "  ·  " + SqlDisplay.Amount(order.Total);
            }
            var paymentCaption = StaffStyle.Caption(paymentText, 9F, false, StaffStyle.Accent);
            paymentCaption.AutoEllipsis = true;
            content.Controls.Add(paymentCaption, 0, 1);
            string quantity = order.Quantity > 0 ? order.Quantity + " ly  ·  " : "";
            content.Controls.Add(StaffStyle.Caption((fresh ? "Đơn mới  ·  " : "") + quantity + SqlDisplay.Date(order.CreatedAt), 8.5F, false, StaffStyle.Muted), 0, 2);

            bool pendingOrder = BoardStatus(order.Status) == "PENDING" && canManageOrders;
            var details = StaffStyle.ActionButton(pendingOrder ? "Xem đơn chờ" : "Chi tiết đơn", pendingOrder);
            details.Name = "openOrderDetails";
            details.AccessibleName = details.Text + " " + order.Code;
            details.AutoSize = false;
            details.Dock = DockStyle.Fill;
            details.Margin = new Padding(0);
            details.Click += async (sender, args) => await openOrder(order);
            content.Controls.Add(details, 0, 3);
            card.Controls.Add(content);
            return card;
        }

        private static TableLayoutPanel EmptyLaneContent()
        {
            var hint = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 4, Margin = new Padding(0) };
            hint.RowStyles.Add(new RowStyle(SizeType.Percent, 50F));
            hint.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            hint.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            hint.RowStyles.Add(new RowStyle(SizeType.Percent, 50F));
            var icon = new PictureBox
            {
                Image = StaffStyle.SectionIcon("Đơn hàng"), SizeMode = PictureBoxSizeMode.Zoom,
                Size = new Size(22, 22), Anchor = AnchorStyles.None, Margin = new Padding(0, 0, 0, 9)
            };
            var label = StaffStyle.Caption("Trống trên trang này", 9F, true);
            label.TextAlign = ContentAlignment.MiddleCenter;
            label.AutoSize = true;
            hint.Controls.Add(icon, 0, 1);
            hint.Controls.Add(label, 0, 2);
            return hint;
        }

        private static bool PaymentMatches(SqlOrderRow order, int filter)
        {
            switch (filter)
            {
                case 1: return order.PaymentStatus == "UNPAID" || order.PaymentStatus == "FAILED";
                case 2: return order.PaymentStatus == "PENDING" || (order.CashRequested && order.PaymentStatus == "UNPAID");
                case 3: return order.PaymentStatus == "PAID";
                case 4: return order.PaymentStatus == "REFUND" || order.PaymentStatus == "REFUNDED" || order.PaymentStatus == "PARTIALLY_REFUNDED";
                default: return true;
            }
        }

        private static int LaneWidth(FlowLayoutPanel lane) => Math.Max(25, lane.ClientSize.Width - SystemInformation.VerticalScrollBarWidth);
        private static bool Contains(string value, string filter) =>
            filter.Length == 0 || (value ?? "").IndexOf(filter, StringComparison.OrdinalIgnoreCase) >= 0;
    }
}
