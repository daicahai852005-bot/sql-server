
using System;
using System.Drawing;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal sealed class StaffOrderBoard : UserControl
    {
        private static readonly string[] states = { "PENDING", "ACCEPTED", "PREPARING", "READY", "SERVED" };
        private static readonly Color[] laneColors =
        {
            Color.FromArgb(248, 238, 221), Color.FromArgb(239, 231, 217), Color.FromArgb(238, 233, 247),
            Color.FromArgb(230, 239, 228), Color.FromArgb(232, 239, 243)
        };

        private readonly FlowLayoutPanel[] lanes = new FlowLayoutPanel[5];
        private readonly Label[] laneTitles = new Label[5];
        private readonly DataGridView history;
        private readonly Panel boardHost;
        private readonly Label pending = StaffStyle.Caption("", 10F, true, StaffStyle.Accent);
        private readonly TextBox code = new TextBox { Width = 125 };
        private readonly TextBox table = new TextBox { Width = 72 };
        private readonly ComboBox state = new ComboBox { Width = 128, DropDownStyle = ComboBoxStyle.DropDownList };
        private readonly ComboBox payment = new ComboBox { Width = 111, DropDownStyle = ComboBoxStyle.DropDownList };
        private readonly DateTimePicker date = new DateTimePicker
        {
            Format = DateTimePickerFormat.Custom, CustomFormat = "dd/MM/yyyy", ShowCheckBox = true, Checked = false, Width = 118
        };
        private readonly ComboBox sort = new ComboBox { Width = 96, DropDownStyle = ComboBoxStyle.DropDownList };
        private readonly Button activeTab = StaffStyle.ActionButton("Đang xử lý", true);
        private readonly Button historyTab = StaffStyle.ActionButton("Lịch sử");
        private readonly Func<Task> openOrder;
        private SqlOrderRow[] entries = new SqlOrderRow[0];
        private SqlOrderRow selected;
        private bool showHistory;

        public SqlOrderRow Selected => showHistory ? history.CurrentRow?.Tag as SqlOrderRow : selected;

        public StaffOrderBoard(DataGridView historyGrid, Func<Task> openOrderDetails)
        {
            Dock = DockStyle.Fill;
            BackColor = Color.Transparent;
            history = historyGrid;
            openOrder = openOrderDetails;
            var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 3, Margin = new Padding(0) };
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 40F));
            layout.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            var tabs = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, Margin = new Padding(2, 0, 0, 0) };
            tabs.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            tabs.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            var toggle = new FlowLayoutPanel { Dock = DockStyle.Fill, AutoSize = true, WrapContents = false };
            toggle.Controls.Add(activeTab);
            toggle.Controls.Add(historyTab);
            tabs.Controls.Add(pending, 0, 0);
            tabs.Controls.Add(toggle, 1, 0);
            layout.Controls.Add(tabs, 0, 0);

            var filters = new FlowLayoutPanel
            {
                Dock = DockStyle.Top, AutoSize = true, Margin = new Padding(2, 4, 0, 9), AutoSizeMode = AutoSizeMode.GrowAndShrink
            };
            sort.Items.AddRange(new object[] { "Mới nhất", "Cũ nhất" });
            sort.SelectedIndex = 0;
            payment.Items.AddRange(new object[] { "Tất cả", "Chưa thu", "Chờ xác nhận", "Đã thu", "Đã hoàn" });
            payment.SelectedIndex = 0;
            SetStates(false);
            AddFilter(filters, "Mã đơn", code);
            AddFilter(filters, "Mã bàn", table);
            AddFilter(filters, "Trạng thái", state);
            AddFilter(filters, "Thanh toán", payment);
            AddFilter(filters, "Ngày đặt", date);
            AddFilter(filters, "Sắp xếp", sort);
            layout.Controls.Add(filters, 0, 1);

            boardHost = new Panel { Dock = DockStyle.Fill, Margin = new Padding(0), AutoScroll = true };
            var board = new TableLayoutPanel { Dock = DockStyle.Top, ColumnCount = 3, RowCount = 2, Margin = new Padding(0), Height = 290 };
            boardHost.SizeChanged += (sender, args) => board.Height = Math.Max(290, boardHost.ClientSize.Height);
            for (int i = 0; i < 3; i++) board.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F / 3F));
            for (int i = 0; i < 2; i++) board.RowStyles.Add(new RowStyle(SizeType.Percent, 50F));
            for (int i = 0; i < states.Length; i++)
            {
                var lane = new StaffCard(laneColors[i])
                {
                    Dock = DockStyle.Fill, Margin = new Padding(3), Padding = new Padding(7)
                };
                var content = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 2, Margin = new Padding(0) };
                content.RowStyles.Add(new RowStyle(SizeType.Absolute, 23F));
                content.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
                laneTitles[i] = StaffStyle.Caption(SqlStaffForm.OrderLabel(states[i]) + "  ·  0", 9F, true);
                var flow = new FlowLayoutPanel
                {
                    Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, AutoScroll = true,
                    WrapContents = false, Margin = new Padding(0), BackColor = Color.Transparent
                };
                lanes[i] = flow;
                flow.Controls.Add(EmptyLane(flow));
                flow.SizeChanged += (sender, args) =>
                {
                    int width = LaneWidth(flow);
                    foreach (var card in flow.Controls.Cast<Control>().ToArray())
                        if (card.Width != width) card.Width = width;
                };
                content.Controls.Add(laneTitles[i], 0, 0);
                content.Controls.Add(flow, 0, 1);
                lane.Controls.Add(content);
                board.Controls.Add(lane, i % 3, i / 3);
            }
            boardHost.Controls.Add(board);
            var results = new Panel { Dock = DockStyle.Fill, Margin = new Padding(0) };
            results.Controls.Add(boardHost);
            results.Controls.Add(history);
            history.Visible = false;
            history.CellDoubleClick += async (sender, args) => { if (args.RowIndex >= 0) await openOrder(); };
            layout.Controls.Add(results, 0, 2);
            Controls.Add(layout);

            activeTab.Click += (sender, args) => SetHistory(false);
            historyTab.Click += (sender, args) => SetHistory(true);
            code.TextChanged += (sender, args) => Render();
            table.TextChanged += (sender, args) => Render();
            state.SelectedIndexChanged += (sender, args) => Render();
            payment.SelectedIndexChanged += (sender, args) => Render();
            sort.SelectedIndexChanged += (sender, args) => Render();
            date.ValueChanged += (sender, args) => Render();
        }

        public void Bind(SqlOrderRow[] source)
        {
            // A refresh with identical data keeps the active card and the lane scroll positions.
            bool same = entries.Length == source.Length && entries.Zip(source, (before, after) =>
                before.Id == after.Id && before.Status == after.Status && before.PaymentStatus == after.PaymentStatus &&
                before.Total == after.Total && before.CashRequested == after.CashRequested && before.Code == after.Code &&
                before.Table == after.Table && before.CreatedAt == after.CreatedAt).All(equal => equal);
            entries = source;
            if (!same || pending.Text.Length == 0) Render();
        }

        private void SetHistory(bool value)
        {
            if (showHistory == value) return;
            showHistory = value;
            boardHost.Visible = !value;
            history.Visible = value;
            activeTab.BackColor = value ? Color.White : StaffStyle.Espresso;
            activeTab.ForeColor = value ? StaffStyle.Espresso : Color.White;
            historyTab.BackColor = value ? StaffStyle.Espresso : Color.White;
            historyTab.ForeColor = value ? Color.White : StaffStyle.Espresso;
            SetStates(value);
        }

        private void SetStates(bool closed)
        {
            state.Items.Clear();
            state.Items.Add("Tất cả");
            foreach (string status in closed ? new[] { "COMPLETED", "CANCELLED" } : states)
                state.Items.Add(SqlStaffForm.OrderLabel(status));
            state.SelectedIndex = 0;
        }

        private static void AddFilter(FlowLayoutPanel filters, string title, Control field)
        {
            var block = new Panel { Width = field.Width, Height = 43, Margin = new Padding(0, 0, 8, 0) };
            var label = StaffStyle.Caption(title, 8.5F, true, StaffStyle.Muted);
            label.Dock = DockStyle.Top;
            label.Height = 17;
            field.Location = new Point(0, 18);
            field.AccessibleName = title;
            block.Controls.Add(field);
            block.Controls.Add(label);
            filters.Controls.Add(block);
        }

        private void Render()
        {
            pending.Text = "Chờ tiếp nhận · " + entries.Count(item => item.Status == "PENDING");
            var source = entries.Where(item =>
                (showHistory ? !states.Contains(item.Status) : states.Contains(item.Status)) &&
                Contains(item.Code, code.Text) && Contains(item.Table, table.Text) &&
                (state.SelectedIndex <= 0 || SqlStaffForm.OrderLabel(item.Status) == (string)state.SelectedItem) &&
                PaymentMatches(item) && (!date.Checked || SqlDisplay.VietnamDate(item.CreatedAt).Date == date.Value.Date));
            source = sort.SelectedIndex == 1 ? source.OrderBy(item => item.CreatedAt, StringComparer.Ordinal) :
                source.OrderByDescending(item => item.CreatedAt, StringComparer.Ordinal);

            if (showHistory)
            {
                string previous = (history.CurrentRow?.Tag as SqlOrderRow)?.Id;
                history.Rows.Clear();
                foreach (var order in source)
                {
                    var row = history.Rows[history.Rows.Add(order.Code, order.Table ?? "—", SqlStaffForm.OrderLabel(order.Status),
                        SqlStaffForm.PaymentLabel(order.PaymentStatus), SqlDisplay.Amount(order.Total), SqlDisplay.Date(order.CreatedAt))];
                    row.Tag = order;
                    if (order.Id == previous) history.CurrentCell = row.Cells[0];
                }
                return;
            }

            var visible = source.ToArray();
            selected = visible.FirstOrDefault(item => item.Id == selected?.Id);
            for (int i = 0; i < lanes.Length; i++)
            {
                var matches = visible.Where(item => item.Status == states[i]).ToArray();
                var flow = lanes[i];
                laneTitles[i].Text = SqlStaffForm.OrderLabel(states[i]) + "  ·  " + matches.Length;
                if (matches.Length == 0 && flow.Controls.Count == 1 && flow.Controls[0] is Label) continue;

                flow.SuspendLayout();
                var previousCards = flow.Controls.Cast<Control>().ToArray();
                flow.Controls.Clear();
                foreach (var previousCard in previousCards) previousCard.Dispose();
                if (matches.Length == 0) flow.Controls.Add(EmptyLane(flow));
                foreach (var order in matches)
                {
                    var card = new Button
                    {
                        Width = LaneWidth(flow), Height = 76, FlatStyle = FlatStyle.Flat, UseVisualStyleBackColor = false,
                        TextAlign = ContentAlignment.MiddleLeft, Padding = new Padding(6, 0, 3, 0), Font = Font,
                        ForeColor = StaffStyle.Espresso, BackColor = order.Id == selected?.Id ? StaffStyle.Cream : Color.White,
                        Margin = new Padding(0, 0, 0, 6), Tag = order,
                        Text = order.Code + " · " + (order.Table ?? "—") + Environment.NewLine +
                            SqlStaffForm.PaymentLabel(order.PaymentStatus) + " · " + SqlDisplay.Amount(order.Total)
                    };
                    card.FlatAppearance.BorderColor = StaffStyle.Border;
                    card.Click += (sender, args) => SelectOrder(order);
                    flow.Controls.Add(card);
                }
                flow.ResumeLayout();
            }
        }

        private void SelectOrder(SqlOrderRow order)
        {
            selected = order;
            foreach (var lane in lanes)
                foreach (Control card in lane.Controls)
                    if (card.Tag is SqlOrderRow entry) card.BackColor = entry.Id == order.Id ? StaffStyle.Cream : Color.White;
        }

        private bool PaymentMatches(SqlOrderRow item)
        {
            switch (payment.SelectedIndex)
            {
                case 1: return item.PaymentStatus == "UNPAID" || item.PaymentStatus == "FAILED";
                case 2: return item.PaymentStatus == "PENDING" || item.CashRequested;
                case 3: return item.PaymentStatus == "PAID";
                case 4: return item.PaymentStatus == "REFUND" || item.PaymentStatus == "REFUNDED" || item.PaymentStatus == "PARTIALLY_REFUNDED";
                default: return true;
            }
        }

        private static Label EmptyLane(FlowLayoutPanel lane)
        {
            var label = StaffStyle.Caption("Chưa có đơn", 9F, false, StaffStyle.Muted);
            label.Dock = DockStyle.None;
            label.Size = new Size(LaneWidth(lane), 24);
            return label;
        }

        private static int LaneWidth(FlowLayoutPanel lane) => Math.Max(25, lane.ClientSize.Width - SystemInformation.VerticalScrollBarWidth);
        private static bool Contains(string value, string filter) => filter.Trim().Length == 0 ||
            (value ?? "").IndexOf(filter.Trim(), StringComparison.OrdinalIgnoreCase) >= 0;
    }
}
