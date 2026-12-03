using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public partial class TablesView : UserControl
    {
        private static readonly TimeZoneInfo VietnamTime = TimeZoneInfo.FindSystemTimeZoneById("SE Asia Standard Time");
        private readonly List<PreviewTable> tables = new List<PreviewTable>();
        private bool qrMode;
        private IReadOnlyList<PreviewOrder> orders = new PreviewOrder[0];

        private static DateTime VietnamNow => TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, VietnamTime);

        public TablesView()
        {
            InitializeComponent();
            filterInput.SelectedIndex = 0;
            RefreshTables();
        }

        internal void BindOrders(IReadOnlyList<PreviewOrder> source)
        {
            orders = source;
            CreateSampleTables();
            RefreshTables();
        }

        public void SetQrMode(bool enabled)
        {
            qrMode = enabled;
            addButton.Visible = !enabled;
            editButton.Visible = !enabled;
            ordersColumn.Visible = !enabled;
            viewQrButton.Visible = enabled;
            sessionButton.Visible = enabled;
            closeSessionButton.Visible = enabled;
            RefreshTables();
        }

        private void CreateSampleTables()
        {
            DateTime now = VietnamNow;
            for (int index = 1; index <= 10; index++)
            {
                string code = "B" + index.ToString("00");
                var table = new PreviewTable(code, index != 6) { OrderTableCode = code };

                if (index >= 2 && index <= 4)
                {
                    table.OpenSession(now.AddHours(3).AddMinutes(index));
                }
                if (index == 5)
                {
                    table.OpenSession(now.AddMinutes(-15));
                    table.ExpireIfNeeded(now);
                }

                tables.Add(table);
            }
        }

        internal string SessionSummary()
        {
            DateTime now = VietnamNow;
            int active = tables.Count(table => table.Active);
            int open = tables.Count(table => table.Active && table.Session == SessionState.Open && table.ExpiresAt > now);
            return "Phiên bàn đang mở: " + open + "/" + active + " bàn hoạt động";
        }

        internal string DisplayCode(string orderCode) => tables.FirstOrDefault(table => table.OrderTableCode == orderCode)?.Code ?? orderCode;

        private PreviewTable SelectedTable => tableGrid.CurrentRow?.Tag as PreviewTable;

        private void filters_Changed(object sender, EventArgs e)
        {
            RefreshTables();
        }

        private void RefreshTables(PreviewTable requestedTable = null)
        {
            PreviewTable previous = requestedTable ?? SelectedTable;
            DateTime now = VietnamNow;
            foreach (PreviewTable table in tables)
            {
                table.ExpireIfNeeded(now);
                var currentOrders = orders.Where(order => order.Table == table.OrderTableCode).ToList();
                table.PendingOrders = currentOrders.Count(order => order.Status == "Chờ tiếp nhận");
                table.ActiveOrders = currentOrders.Count(order => order.Status != "Chờ tiếp nhận" &&
                    order.Status != "Hoàn thành" && order.Status != "Đã hủy");
                table.CompletedOrders = currentOrders.Count(order => order.Status == "Hoàn thành");
            }

            string code = searchInput.Text.Trim();
            var filtered = tables
                .Where(table => table.Code.IndexOf(code, StringComparison.OrdinalIgnoreCase) >= 0 && MatchesFilter(table))
                .OrderBy(table => table.Code, StringComparer.OrdinalIgnoreCase)
                .ToList();

            tableGrid.Rows.Clear();
            DataGridViewRow previousRow = null;
            foreach (PreviewTable table in filtered)
            {
                int index = tableGrid.Rows.Add(table.Code, table.Active ? "Hoạt động" : "Đã ngừng",
                    table.SessionLabel, table.ExpiryLabel, table.OrdersLabel);
                var row = tableGrid.Rows[index];
                row.Tag = table;
                row.Cells[1].Style.ForeColor = table.Active ? Color.FromArgb(40, 91, 65) : Color.FromArgb(109, 96, 88);
                if (table == previous)
                {
                    previousRow = row;
                }
            }

            if (previousRow != null)
            {
                tableGrid.CurrentCell = previousRow.Cells[0];
            }

            tableGrid.Visible = filtered.Count != 0;
            emptyState.Visible = filtered.Count == 0;
            resultLabel.Text = filtered.Count == 0 ? "Không tìm thấy bàn" : filtered.Count + " bàn mẫu";
            ShowSelection();
        }

        private bool MatchesFilter(PreviewTable table)
        {
            switch (filterInput.SelectedIndex)
            {
                case 1: return table.Active;
                case 2: return !table.Active;
                case 3: return table.Session == SessionState.Open;
                case 4: return table.Session == SessionState.Expired;
                case 5: return table.Session == SessionState.Closed;
                default: return true;
            }
        }

        private void tableGrid_CurrentCellChanged(object sender, EventArgs e)
        {
            ShowSelection();
        }

        private void ShowSelection()
        {
            PreviewTable table = SelectedTable;
            bool openSession = table?.Session == SessionState.Open;
            bool canChangeSession = table?.CanIssueSession == true;
            editButton.Enabled = table != null;
            viewQrButton.Enabled = openSession;
            sessionButton.Enabled = canChangeSession;
            sessionButton.Text = openSession ? "Đổi mã QR" : "Mở phiên";
            closeSessionButton.Enabled = openSession && canChangeSession;
            selectedTitle.Text = table == null ? "Chi tiết bàn" : "Bàn " + table.Code + " · " + table.SessionLabel;

            if (table == null)
            {
                selectedDetails.Text = "Chọn một bàn để xem thông tin phiên.";
                return;
            }

            string expiry = table.ExpiresAt.HasValue ? "Hạn phiên: " + table.ExpiryLabel : "Bàn chưa có hạn phiên";
            if (!qrMode)
            {
                selectedDetails.Text = expiry + "  ·  " + table.OrdersLabel;
                return;
            }

            selectedDetails.Text = expiry;
            if (!table.Active)
            {
                selectedDetails.Text = "Bàn đã ngừng hoạt động.";
            }
            else if (table.Session != SessionState.Closed && table.HasOpenOrders)
            {
                selectedDetails.Text += Environment.NewLine + "Phiên có đơn đang xử lý.";
            }
            else if (openSession && table.IssuedCode != table.Code)
            {
                selectedDetails.Text += Environment.NewLine + "Thẻ mang mã bàn cũ. Đổi mã QR để cập nhật.";
            }
        }

        private void viewQrButton_Click(object sender, EventArgs e)
        {
            PreviewTable table = SelectedTable;
            if (table != null && ShowCurrentSession(table))
            {
                ShowQrCard(table);
            }
        }

        private void sessionButton_Click(object sender, EventArgs e)
        {
            PreviewTable table = SelectedTable;
            if (table == null)
            {
                return;
            }

            ShowCurrentSession(table);
            if (!table.CanIssueSession)
            {
                return;
            }

            if (table.Session == SessionState.Open &&
                MessageBox.Show(FindForm(), "Đổi mã sẽ thay nội dung trên thẻ QR mẫu hiện tại.",
                    "Đổi mã QR bàn " + table.Code, MessageBoxButtons.OKCancel, MessageBoxIcon.Question)
                    != DialogResult.OK)
            {
                return;
            }

            table.OpenSession(VietnamNow.AddHours(4));
            RefreshTables(table);
            ShowQrCard(table);
        }

        private void closeSessionButton_Click(object sender, EventArgs e)
        {
            PreviewTable table = SelectedTable;
            if (table == null || !ShowCurrentSession(table) || !table.CanIssueSession)
            {
                return;
            }

            if (MessageBox.Show(FindForm(), "Thẻ hiện tại sẽ không còn là thẻ của phiên mẫu đang mở.",
                "Đóng phiên bàn " + table.Code, MessageBoxButtons.OKCancel, MessageBoxIcon.Question)
                == DialogResult.OK)
            {
                table.CloseSession();
                RefreshTables(table);
            }
        }

        private bool ShowCurrentSession(PreviewTable table)
        {
            if (table.ExpireIfNeeded(VietnamNow))
            {
                RefreshTables(table);
            }

            return table.Active && table.Session == SessionState.Open;
        }

        private void ShowQrCard(PreviewTable table)
        {
            using (var card = new QrCardForm(table.IssuedCode, table.QrPayload, table.ExpiresAt.Value))
            {
                card.ShowDialog(FindForm());
            }
        }

        private void addButton_Click(object sender, EventArgs e)
        {
            OpenEditor(null);
        }

        private void editButton_Click(object sender, EventArgs e)
        {
            PreviewTable table = SelectedTable;
            if (table != null)
            {
                OpenEditor(table);
            }
        }

        private void OpenEditor(PreviewTable selected)
        {
            var existingCodes = tables.Where(table => table != selected).Select(table => table.Code);
            using (var editor = new TableEditorForm(selected?.Code, selected?.Active ?? true,
                selected?.HasOpenOrders == true, existingCodes))
            {
                if (editor.ShowDialog(FindForm()) != DialogResult.OK)
                {
                    return;
                }

                PreviewTable table = selected ?? new PreviewTable(editor.TableCode, editor.IsTableActive);
                table.Code = editor.TableCode;
                table.Active = editor.IsTableActive;
                if (!table.Active)
                {
                    table.CloseSession();
                }

                if (selected == null)
                {
                    tables.Add(table);
                }

                searchInput.Clear();
                filterInput.SelectedIndex = 0;
                RefreshTables(table);
            }
        }

        private enum SessionState { Closed, Open, Expired }

        private sealed class PreviewTable
        {
            public PreviewTable(string code, bool active)
            {
                Code = code;
                Active = active;
            }

            public string Code { get; set; }
            public string OrderTableCode { get; set; }
            public bool Active { get; set; }
            public SessionState Session { get; private set; }
            public DateTime? ExpiresAt { get; private set; }
            public string IssuedCode { get; private set; }
            public string QrPayload { get; private set; }
            public int PendingOrders { get; set; }
            public int ActiveOrders { get; set; }
            public int CompletedOrders { get; set; }

            public bool HasOpenOrders => PendingOrders + ActiveOrders > 0;
            public bool CanIssueSession => Active && (Session == SessionState.Closed || !HasOpenOrders);

            public void OpenSession(DateTime expiresAt)
            {
                Session = SessionState.Open;
                ExpiresAt = expiresAt;
                IssuedCode = Code;
                QrPayload = "HIEN-DEMO:" + Code + ":" + Guid.NewGuid().ToString("N");
            }

            public void CloseSession()
            {
                Session = SessionState.Closed;
                ExpiresAt = null;
                IssuedCode = null;
                QrPayload = null;
            }

            public bool ExpireIfNeeded(DateTime now)
            {
                if (Session != SessionState.Open || ExpiresAt > now)
                {
                    return false;
                }

                Session = SessionState.Expired;
                return true;
            }

            public string SessionLabel => Session == SessionState.Open ? "Đang mở" :
                Session == SessionState.Expired ? "Hết hạn" : "Đã đóng";
            public string ExpiryLabel => ExpiresAt?.ToString("HH:mm dd/MM/yyyy", PreviewOrder.Vietnamese) ?? "—";
            public string OrdersLabel =>
                PendingOrders + " chờ tiếp nhận · " + ActiveOrders + " đang xử lý · " + CompletedOrders + " hoàn thành";
        }
    }
}
