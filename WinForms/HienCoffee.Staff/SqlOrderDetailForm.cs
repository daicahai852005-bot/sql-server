
using System;
using System.Drawing;
using System.Linq;
using System.Net.Http;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal enum StaffOrderOperation
    {
        Transition, Cash, Refund, RefundAndCancel, Cancel
    }

    internal sealed class SqlOrderDetailForm : Form
    {
        private readonly string role;
        private readonly Func<Task<SqlOrderRow>> reload;
        private readonly Func<IWin32Window, SqlOrderRow, StaffOrderOperation, string, Task<bool>> execute;
        private readonly TableLayoutPanel body = new TableLayoutPanel
        {
            Dock = DockStyle.Top, ColumnCount = 1, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, Margin = new Padding(0)
        };
        private readonly Label info = StaffStyle.Caption("", 10F, false, StaffStyle.Muted);
        private readonly Label feedback = StaffStyle.Caption("", 9F, false, StaffStyle.Muted);
        private readonly Button retry = StaffStyle.ActionButton("Tải lại chi tiết");
        private SqlOrderRow order;
        private bool loading;

        public static bool CanManageOrders(string role) => role == "ADMIN" || role == "MANAGER";

        public static bool CanReadOrderAmounts(string role) => CanManageOrders(role) || role == "CASHIER";

        public static bool CanReadOrders(string role) => CanReadOrderAmounts(role) || role == "STAFF";

        private bool CanMoveTo(string target) => CanManageOrders(role) ||
            (role == "STAFF" && (target == "PREPARING" || target == "SERVED"));

        public SqlOrderDetailForm(SqlOrderRow order, string role, Func<Task<SqlOrderRow>> reload,
            Func<IWin32Window, SqlOrderRow, StaffOrderOperation, string, Task<bool>> execute)
        {
            this.order = order;
            this.role = role;
            this.reload = reload;
            this.execute = execute;
            Text = "Đơn " + order.Code;
            StartPosition = FormStartPosition.CenterParent;
            ClientSize = new Size(650, 575);
            MinimumSize = new Size(490, 420);
            MaximizeBox = false;
            MinimizeBox = false;
            ShowInTaskbar = false;
            BackColor = StaffStyle.Paper;
            Font = new Font("Segoe UI", 10F);

            var shell = new TableLayoutPanel
            {
                Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 4, Padding = new Padding(15, 9, 15, 7), Margin = new Padding(0)
            };
            shell.RowStyles.Add(new RowStyle(SizeType.Absolute, 44F));
            shell.RowStyles.Add(new RowStyle(SizeType.Absolute, 29F));
            shell.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            shell.RowStyles.Add(new RowStyle(SizeType.Absolute, 43F));
            var title = StaffStyle.Caption(Text, 19F, true);
            title.Font = new Font("Georgia", 18F, FontStyle.Bold);
            shell.Controls.Add(title, 0, 0);
            shell.Controls.Add(info, 0, 1);
            var scroll = new Panel { Dock = DockStyle.Fill, AutoScroll = true, Margin = new Padding(0) };
            scroll.Controls.Add(body);
            shell.Controls.Add(scroll, 0, 2);
            var footer = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 1, Margin = new Padding(0) };
            footer.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            footer.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
            var close = StaffStyle.ActionButton("Đóng");
            close.DialogResult = DialogResult.Cancel;
            close.Anchor = AnchorStyles.Right;
            CancelButton = close;
            footer.Controls.Add(feedback, 0, 0);
            footer.Controls.Add(close, 1, 0);
            shell.Controls.Add(footer, 0, 3);
            Controls.Add(shell);

            retry.Visible = false;
            retry.Click += async (sender, args) => await RunChange(() => Task.FromResult(true));
            Render();
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (loading && e.CloseReason == CloseReason.UserClosing) e.Cancel = true;
            base.OnFormClosing(e);
        }

        private void Render()
        {
            info.Text = "Bàn " + (order.Table ?? "—") + "  ·  " + SqlDisplay.Date(order.CreatedAt) + "  ·  QR";
            body.SuspendLayout();
            // The retry button can be offered again if the refreshed request fails.
            retry.Parent?.Controls.Remove(retry);
            foreach (Control previous in body.Controls.Cast<Control>().ToArray()) previous.Dispose();
            body.RowStyles.Clear();
            body.RowCount = 0;

            bool showAmounts = CanReadOrderAmounts(role);
            var items = AddSection("Món trong đơn");
            AddLine(items, SqlStaffForm.OrderLabel(order.Status) + "  ·  " + SqlStaffForm.PaymentLabel(order.PaymentStatus), true);
            foreach (var line in order.Lines ?? new SqlLine[0])
            {
                string size = string.IsNullOrWhiteSpace(line.Variant) ? "" : " (" + line.Variant + ")";
                string amount = showAmounts ? "  ·  " + SqlDisplay.Amount(line.LineTotal) : "";
                AddLine(items, line.Quantity + " × " + line.Name + size + amount);
                var notes = new[] { SugarLabel(line.Sugar), IceLabel(line.Ice) }.Where(label => !string.IsNullOrEmpty(label))
                    .Concat((line.Toppings ?? new SqlTopping[0]).Select(topping => topping.Name + " × " + topping.Quantity));
                if (!string.IsNullOrWhiteSpace(line.Note)) notes = notes.Concat(new[] { "Ghi chú " + line.Note });
                string extra = string.Join(" · ", notes);
                if (extra.Length > 0) AddLine(items, extra, false, StaffStyle.Muted);
            }
            var confirmed = showAmounts
                ? (order.Payment?.Entries ?? new SqlPaymentEntry[0]).Where(item => item.Status == "CONFIRMED").ToArray()
                : new SqlPaymentEntry[0];
            if (showAmounts)
            {
                AddLine(items, "Tổng tiền đơn  " + SqlDisplay.Amount(order.Total), true);
                AddPaymentDetails(confirmed);
            }

            if (order.Timeline != null && order.Timeline.Length > 0)
            {
                var timeline = AddSection("Lịch sử đơn");
                foreach (var step in order.Timeline)
                    AddLine(timeline, (step.Expired ? "Đã hủy do hết hạn giữ nguyên liệu" : SqlStaffForm.OrderLabel(step.Status)) +
                        "  ·  " + SqlDisplay.Date(step.At));
            }

            AddWorkflowActions(confirmed);
            var retryRow = new FlowLayoutPanel { AutoSize = true, Dock = DockStyle.Top, Margin = new Padding(0) };
            retryRow.Controls.Add(retry);
            body.Controls.Add(retryRow, 0, body.RowCount++);
            body.ResumeLayout();
        }

        private void AddPaymentDetails(SqlPaymentEntry[] confirmed)
        {
            var payment = AddSection("Thu và hoàn tiền");
            foreach (var item in confirmed)
            {
                string direction = item.Kind == "REFUND" ? "Hoàn tiền" : "Đã thu";
                string method = item.Method == "CASH" ? "Tiền mặt" : "QR";
                string voucher = string.IsNullOrEmpty(item.Voucher) ? "" : "  ·  " + item.Voucher;
                AddLine(payment, direction + "  ·  " + method + "  ·  " + SqlDisplay.Amount(item.Amount) + voucher);
            }
            if (confirmed.Length == 0) AddLine(payment, "Chưa có giao dịch xác nhận.", false, StaffStyle.Muted);
            AddPaymentActions(payment, confirmed);

            if (order.Invoice == null) return;
            var invoice = AddSection("Hóa đơn nội bộ");
            AddLine(invoice, order.Invoice.Code + "  ·  " + SqlDisplay.Amount(order.Invoice.Total), true);
            AddLine(invoice, SqlDisplay.Date(order.Invoice.IssuedAt), false, StaffStyle.Muted);
        }

        private void AddPaymentActions(TableLayoutPanel panel, SqlPaymentEntry[] confirmed)
        {
            bool canConfirmCash = role == "ADMIN" || role == "CASHIER";
            bool canRefund = CanManageOrders(role);
            bool beforePreparation = order.Status == "PENDING" || order.Status == "ACCEPTED";
            bool completed = order.Status == "COMPLETED";
            bool cashRequested = order.Payment?.CashRequested ?? order.CashRequested;
            var charges = confirmed.Where(item => item.Kind == "CHARGE").ToArray();

            if (order.Payment?.PayOsPending == true)
                AddLine(panel, "Đơn đang chờ đối soát QR. Không thu thêm tiền mặt.", true, StaffStyle.Muted);
            else if (cashRequested && beforePreparation && (order.PaymentStatus == "UNPAID" || order.PaymentStatus == "FAILED"))
            {
                AddLine(panel, "Khách chọn trả tiền mặt.", false, StaffStyle.Muted);
                if (canConfirmCash && charges.Length == 0)
                    AddOperation(panel, "Ghi nhận thu tiền mặt", true, StaffOrderOperation.Cash);
            }

            long remaining = charges.Length == 1 ? RemainingBalance(confirmed) : 0;
            // refundSqlOrder rejects payOS charges for both refund operations.
            if (remaining > 0 && charges[0].Method == "PAYOS")
            {
                AddLine(panel, "Ứng dụng không thể hoàn tiền qua payOS.", true, StaffStyle.Muted);
                AddLine(panel, "Nếu cần hoàn tiền, hãy đối soát giao dịch và xử lý bên ngoài ứng dụng.", false, StaffStyle.Muted);
                return;
            }
            if (canRefund && remaining > 0 && (completed || (beforePreparation && remaining > 1)))
                AddOperation(panel, completed ? "Hoàn tiền" : "Hoàn một phần", false, StaffOrderOperation.Refund);
            if (canRefund && remaining > 0 && !completed && order.Status != "CANCELLED")
                AddOperation(panel, "Hoàn tiền và hủy đơn", false, StaffOrderOperation.RefundAndCancel);
        }

        private void AddWorkflowActions(SqlPaymentEntry[] confirmed)
        {
            string title;
            string target;
            switch (order.Status)
            {
                case "PENDING":
                case "ACCEPTED": title = "Bắt đầu pha chế"; target = "PREPARING"; break;
                case "PREPARING":
                case "READY": title = "Xác nhận đã phục vụ"; target = "SERVED"; break;
                case "SERVED": title = "Hoàn thành đơn"; target = "COMPLETED"; break;
                default: return;
            }

            if (!CanMoveTo(target)) return;
            var workflow = AddSection("Xử lý đơn");
            if (order.PaymentStatus != "PAID")
                AddLine(workflow, "Cần xác nhận đủ tiền trước khi chuyển trạng thái.", false, StaffStyle.Muted);
            else
                AddOperation(workflow, title, true, StaffOrderOperation.Transition, target);

            if (order.Payment?.PayOsPending != true && CanManageOrders(role) && (order.Status == "PENDING" || order.Status == "ACCEPTED") &&
                RemainingBalance(confirmed) <= 0)
                AddOperation(workflow, "Hủy đơn chưa thu", false, StaffOrderOperation.Cancel);
        }

        private static string SugarLabel(string choice)
        {
            switch (choice)
            {
                case "NONE": return "Không thêm đường";
                case "PCT_30": return "Đường 30%";
                case "PCT_50": return "Đường 50%";
                case "PCT_70": return "Đường 70%";
                case "PCT_100": return "Đường 100%";
                case "LESS": return "Ít đường";
                case "MORE": return "Thêm đường";
                default: return "";
            }
        }

        private static string IceLabel(string choice)
        {
            switch (choice)
            {
                case "NONE": return "Không đá";
                case "LESS": return "Ít đá";
                case "REGULAR": return "Đá thường";
                case "MORE": return "Thêm đá";
                default: return "";
            }
        }

        private static long RemainingBalance(SqlPaymentEntry[] confirmed)
        {
            return confirmed.Sum(item => long.TryParse(item.Amount, out long amount)
                ? (item.Kind == "REFUND" ? -amount : amount) : 0);
        }

        private TableLayoutPanel AddSection(string title)
        {
            var card = new StaffCard
            {
                AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, Dock = DockStyle.Top,
                Padding = new Padding(10, 7, 10, 8), Margin = new Padding(0, 0, 0, 8)
            };
            var section = new TableLayoutPanel
            {
                ColumnCount = 1, Dock = DockStyle.Top, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, Margin = new Padding(0)
            };
            AddLine(section, title, true);
            card.Controls.Add(section);
            body.Controls.Add(card, 0, body.RowCount++);
            return section;
        }

        private static void AddLine(TableLayoutPanel section, string text, bool bold = false, Color? color = null)
        {
            var label = StaffStyle.Caption(text, 9.5F, bold, color);
            label.AutoSize = true;
            label.Margin = new Padding(0, 2, 0, 4);
            section.Controls.Add(label, 0, section.RowCount++);
        }

        private void AddOperation(TableLayoutPanel panel, string name, bool primary, StaffOrderOperation operation, string target = "")
        {
            var button = StaffStyle.ActionButton(name, primary);
            button.Anchor = AnchorStyles.Left;
            button.Click += async (sender, args) => await RunChange(() => execute(this, order, operation, target),
                operation == StaffOrderOperation.Transition && target == "SERVED");
            panel.Controls.Add(button, 0, panel.RowCount++);
        }

        private async Task RunChange(Func<Task<bool>> action, bool closeOnSuccess = false)
        {
            if (loading || IsDisposed) return;
            loading = true;
            body.Enabled = false;
            feedback.Text = "";
            retry.Visible = false;
            try
            {
                if (!await action() || IsDisposed) return;
                if (closeOnSuccess)
                {
                    DialogResult = DialogResult.OK;
                    return;
                }
                order = await reload();
                if (!IsDisposed)
                {
                    Render();
                    feedback.Text = "Đã cập nhật đơn.";
                }
            }
            catch (InvalidOperationException issue) { ReportError(issue.Message); }
            catch (HttpRequestException) { ReportError("Chưa kết nối được API."); }
            catch (TaskCanceledException) { ReportError("API chưa phản hồi. Hãy tải lại chi tiết trước khi thử lại."); }
            finally
            {
                loading = false;
                if (!IsDisposed) body.Enabled = true;
            }
        }

        private void ReportError(string message)
        {
            if (IsDisposed) return;
            feedback.Text = message;
            retry.Visible = true;
        }
    }
}
