
using System;
using System.Drawing;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal sealed class StaffOrderBoard : UserControl
    {
        private static readonly string[] states = { "PENDING", "ACCEPTED", "PREPARING", "READY", "SERVED", "COMPLETED", "CANCELLED" };
        private static readonly Color[] laneColors =
        {
            Color.FromArgb(247, 234, 222), Color.FromArgb(243, 232, 216), Color.FromArgb(244, 238, 229),
            Color.FromArgb(232, 241, 232), Color.FromArgb(244, 238, 229), Color.FromArgb(232, 241, 232),
            Color.FromArgb(244, 238, 229)
        };

        private readonly FlowLayoutPanel[] lanes = new FlowLayoutPanel[states.Length];
        private readonly Label[] laneTitles = new Label[states.Length];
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
        private readonly Func<SqlOrderRow, Task> openOrder;
        private readonly bool canManageOrders;
        private SqlOrderRow[] entries = new SqlOrderRow[0];
        private Func<SqlOrderRow, bool> matchesFilters = order => true;
        private bool oldestFirst;
        private bool showHistory;

        public StaffOrderBoard(bool canManageOrders, Func<SqlOrderRow, Task> openOrder, Func<Task> refresh)
        {
            this.canManageOrders = canManageOrders;
            this.openOrder = openOrder;
            Dock = DockStyle.Fill;
            BackColor = StaffStyle.Paper;
            var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 3, Margin = new Padding(0) };
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 51F));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 112F));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            var summary = new StaffCard { Dock = DockStyle.Fill, Margin = new Padding(0, 0, 0, 9), Padding = new Padding(10, 4, 6, 4) };
            var tabs = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, Margin = new Padding(0) };
            tabs.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            tabs.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            var toggle = new FlowLayoutPanel { Dock = DockStyle.Fill, AutoSize = true, WrapContents = false, Margin = new Padding(0) };
            toggle.Controls.Add(activeTab);
            toggle.Controls.Add(historyTab);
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
            apply.Height = 26;
            apply.Click += (sender, args) => ApplyFilters();
            filters.Controls.Add(apply, 2, 1);
            filterCard.Controls.Add(filters);
            layout.Controls.Add(filterCard, 0, 1);

            activeBoard = CreateBoard(0, 5, 3);
            historyBoard = CreateBoard(5, 2, 2);
            boardHost.Controls.Add(activeBoard);
            boardHost.Controls.Add(historyBoard);
            boardHost.SizeChanged += (sender, args) => ResizeBoard();
            historyBoard.Visible = false;
            layout.Controls.Add(boardHost, 0, 2);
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
                before.Table == after.Table && before.CreatedAt == after.CreatedAt && before.Quantity == after.Quantity).All(equal => equal);
            entries = source;
            if (!same || pending.Text.Length == 0) Render();
        }

        private TableLayoutPanel CreateBoard(int firstState, int count, int columns)
        {
            int rows = (count + columns - 1) / columns;
            var board = new TableLayoutPanel
            {
                Dock = DockStyle.Top, ColumnCount = columns, RowCount = rows, Margin = new Padding(0), Height = rows * 154
            };
            for (int column = 0; column < columns; column++) board.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F / columns));
            for (int row = 0; row < rows; row++) board.RowStyles.Add(new RowStyle(SizeType.Percent, 100F / rows));

            for (int index = 0; index < count; index++)
            {
                int slot = firstState + index;
                var lane = new StaffCard(laneColors[slot]) { Dock = DockStyle.Fill, Margin = new Padding(0, 0, 8, 8), Padding = new Padding(7) };
                var content = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, Margin = new Padding(0) };
                content.RowStyles.Add(new RowStyle(SizeType.Absolute, 23F));
                content.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
                laneTitles[slot] = StaffStyle.Caption(SqlStaffForm.OrderLabel(states[slot]) + "  ·  0", 9F, true);
                var flow = new FlowLayoutPanel
                {
                    Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, AutoScroll = true,
                    WrapContents = false, Margin = new Padding(0), BackColor = Color.Transparent
                };
                lanes[slot] = flow;
                flow.Controls.Add(EmptyLane(flow));
                flow.SizeChanged += (sender, args) =>
                {
                    int width = LaneWidth(flow);
                    foreach (var card in flow.Controls.Cast<Control>().ToArray())
                        if (card.Width != width) card.Width = width;
                };
                content.Controls.Add(laneTitles[slot], 0, 0);
                content.Controls.Add(flow, 0, 1);
                lane.Controls.Add(content);
                board.Controls.Add(lane, index % columns, index / columns);
            }
            return board;
        }

        private void ResizeBoard()
        {
            activeBoard.Height = Math.Max(308, boardHost.ClientSize.Height);
            historyBoard.Height = Math.Max(154, boardHost.ClientSize.Height);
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
            foreach (string status in closed ? states.Skip(5) : states.Take(5))
                state.Items.Add(SqlStaffForm.OrderLabel(status));
            state.SelectedIndex = 0;
        }

        private static void AddFilter(TableLayoutPanel filters, string title, Control field, int column, int row)
        {
            var block = new Panel { Dock = DockStyle.Fill, Margin = new Padding(0, 0, 8, 3) };
            var label = StaffStyle.Caption(title, 8.5F, true, StaffStyle.Muted);
            label.Dock = DockStyle.Top;
            label.Height = 17;
            field.Dock = DockStyle.Bottom;
            field.AccessibleName = title;
            block.Controls.Add(field);
            block.Controls.Add(label);
            filters.Controls.Add(block, column, row);
        }

        private void ApplyFilters()
        {
            string orderCode = code.Text.Trim(), tableCode = table.Text.Trim();
            string orderStatus = state.SelectedIndex > 0 ? (string)state.SelectedItem : null;
            DateTime? day = date.Checked ? date.Value.Date : (DateTime?)null;
            int paymentFilter = payment.SelectedIndex;
            oldestFirst = sort.SelectedIndex == 1;
            matchesFilters = order => Contains(order.Code, orderCode) && Contains(order.Table, tableCode) &&
                (orderStatus == null || SqlStaffForm.OrderLabel(order.Status) == orderStatus) &&
                PaymentMatches(order, paymentFilter) && (!day.HasValue || SqlDisplay.VietnamDate(order.CreatedAt).Date == day.Value);
            Render();
        }

        private void Render()
        {
            pending.Text = "Chờ tiếp nhận  ·  " + entries.Count(order => order.Status == "PENDING");
            var source = entries.Where(matchesFilters);
            var visible = (oldestFirst ? source.OrderBy(order => order.CreatedAt, StringComparer.Ordinal) :
                source.OrderByDescending(order => order.CreatedAt, StringComparer.Ordinal)).ToArray();

            for (int index = showHistory ? 5 : 0; index < (showHistory ? states.Length : 5); index++)
            {
                string status = states[index];
                var orders = visible.Where(order => order.Status == status).ToArray();
                var flow = lanes[index];
                laneTitles[index].Text = SqlStaffForm.OrderLabel(status) + "  ·  " + orders.Length;
                if (orders.Length == 0 && flow.Controls.Count == 1 && flow.Controls[0] is Label) continue;

                flow.SuspendLayout();
                var previousCards = flow.Controls.Cast<Control>().ToArray();
                flow.Controls.Clear();
                foreach (var previousCard in previousCards) previousCard.Dispose();
                if (orders.Length == 0) flow.Controls.Add(EmptyLane(flow));
                foreach (var order in orders) flow.Controls.Add(CreateOrderCard(order, LaneWidth(flow)));
                flow.ResumeLayout();
            }
        }

        private StaffCard CreateOrderCard(SqlOrderRow order, int width)
        {
            var card = new StaffCard
            {
                Width = width, Height = 111, Tag = order, Margin = new Padding(0, 0, 0, 6), Padding = new Padding(8, 5, 8, 6)
            };
            var content = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 4, Margin = new Padding(0) };
            foreach (var height in new[] { 20F, 21F, 21F }) content.RowStyles.Add(new RowStyle(SizeType.Absolute, height));
            content.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            var heading = StaffStyle.Caption(order.Code + " · Bàn " + (order.Table ?? "—"), 9F, true);
            heading.AutoEllipsis = true;
            content.Controls.Add(heading, 0, 0);

            string paymentText = order.CashRequested && order.PaymentStatus == "UNPAID"
                ? "Chờ thu tiền mặt" : SqlStaffForm.PaymentLabel(order.PaymentStatus);
            content.Controls.Add(StaffStyle.Caption(paymentText + "  ·  " + SqlDisplay.Amount(order.Total), 9F, false, StaffStyle.Accent), 0, 1);
            string quantity = order.Quantity > 0 ? order.Quantity + " ly  ·  " : "";
            content.Controls.Add(StaffStyle.Caption(quantity + SqlDisplay.Date(order.CreatedAt), 8.5F, false, StaffStyle.Muted), 0, 2);

            bool pendingOrder = order.Status == "PENDING" && canManageOrders;
            var details = StaffStyle.ActionButton(pendingOrder ? "Xem để tiếp nhận" : "Chi tiết đơn", pendingOrder);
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

        private static Label EmptyLane(FlowLayoutPanel lane)
        {
            var label = StaffStyle.Caption("Chưa có đơn", 9F, false, StaffStyle.Muted);
            label.Dock = DockStyle.None;
            label.TextAlign = ContentAlignment.MiddleCenter;
            label.Size = new Size(LaneWidth(lane), 48);
            return label;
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
