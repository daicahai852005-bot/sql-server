using System;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public partial class OrderDetailForm : Form
    {
        private PreviewOrder order;
        private SampleOperations operations;
        private string tableCode;

        public OrderDetailForm()
        {
            InitializeComponent();
        }

        internal OrderDetailForm(PreviewOrder order, SampleOperations operations, string tableCode) : this()
        {
            this.order = order;
            this.operations = operations;
            this.tableCode = tableCode;
            RefreshOrder();
        }

        private void RefreshOrder()
        {
            orderTitle.Text = "Đơn " + order.Code;
            orderContext.Text = "Bàn " + tableCode + " · " + order.CreatedAt.ToString("HH:mm dd/MM/yyyy", PreviewOrder.Vietnamese) + " · QR";
            orderStatusLabel.Text = order.Status;
            paymentStatusLabel.Text = order.Payment;

            linesGrid.Rows.Clear();
            foreach (PreviewOrderLine line in order.Lines)
            {
                string options = line.Options;
                if (!string.IsNullOrWhiteSpace(line.Note))
                {
                    options += Environment.NewLine + "Ghi chú: " + line.Note;
                }

                linesGrid.Rows.Add(line.Name, options, line.Quantity, PreviewOrder.FormatAmount(line.UnitPrice),
                    PreviewOrder.FormatAmount(line.Total));
            }

            totalValue.Text = PreviewOrder.FormatAmount(order.Total);
            reservationLabel.Text = (order.Status == "Chờ tiếp nhận" || order.Status == "Đã tiếp nhận")
                && order.Payment == "Chưa thanh toán"
                ? "Hạn giữ nguyên liệu · " + order.CreatedAt.AddMinutes(15).ToString("HH:mm dd/MM/yyyy", PreviewOrder.Vietnamese)
                : string.Empty;
            reservationLabel.Visible = reservationLabel.Text.Length > 0;
            paymentSummary.Text = string.IsNullOrEmpty(order.PaymentMethod)
                ? "Chưa ghi nhận khoản thu."
                : order.PaymentMethod + " · Đã thu " + PreviewOrder.FormatAmount(order.Collected);
            if (order.Refunded > 0)
            {
                paymentSummary.Text += " · Đã hoàn " + PreviewOrder.FormatAmount(order.Refunded);
            }

            timelineGrid.Rows.Clear();
            foreach (PreviewOrderEvent entry in order.Timeline)
            {
                timelineGrid.Rows.Add(entry.Status,
                    entry.Time.ToString("HH:mm dd/MM/yyyy", PreviewOrder.Vietnamese), entry.Note);
            }

            orderActionInput.Items.Clear();
            foreach (SampleAction action in operations.OrderActions(order))
            {
                orderActionInput.Items.Add(action);
            }
            orderActionInput.Visible = applyActionButton.Visible = orderActionInput.Items.Count != 0;
            if (orderActionInput.Items.Count > 0)
            {
                orderActionInput.SelectedIndex = 0;
            }
        }

        private void applyActionButton_Click(object sender, EventArgs e)
        {
            if (orderActionInput.SelectedItem is SampleAction selected && selected.Execute(this))
            {
                RefreshOrder();
            }
        }
    }
}
