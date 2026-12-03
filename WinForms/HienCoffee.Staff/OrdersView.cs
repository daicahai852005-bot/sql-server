using System;
using System.Drawing;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public partial class OrdersView : UserControl
    {
        private static readonly string[] ActiveStates =
        {
            "Chờ tiếp nhận", "Đã tiếp nhận", "Đang pha chế", "Chờ phục vụ", "Đã phục vụ"
        };
        private static readonly string[] HistoryStates = { "Hoàn thành", "Đã hủy" };
        private SampleOperations operations;
        private Func<string, string> tableDisplay;

        public OrdersView()
        {
            InitializeComponent();
            paymentInput.SelectedIndex = 0;
            sortInput.SelectedIndex = 0;
            dateInput.Value = new DateTime(2026, 12, 3);
            dateInput.Checked = false;
            SetStatusChoices();
            RefreshOrders();
        }

        internal void BindOperations(SampleOperations source, Func<string, string> tableDisplay)
        {
            operations = source;
            this.tableDisplay = tableDisplay;
            RefreshOrders();
        }

        private void filterButton_Click(object sender, EventArgs e)
        {
            RefreshOrders();
        }

        private void orderTabs_SelectedIndexChanged(object sender, EventArgs e)
        {
            SetStatusChoices();
            RefreshOrders();
        }

        private void SetStatusChoices()
        {
            statusInput.Items.Clear();
            statusInput.Items.Add("Tất cả");
            statusInput.Items.AddRange(orderTabs.SelectedTab == historyTab ? HistoryStates : ActiveStates);
            statusInput.SelectedIndex = 0;
        }

        internal void RefreshOrders()
        {
            if (operations == null) return;

            bool isHistory = orderTabs.SelectedTab == historyTab;
            string[] states = isHistory ? HistoryStates : ActiveStates;
            string code = codeInput.Text.Trim();
            string table = tableInput.Text.Trim();
            string status = statusInput.SelectedItem as string;
            string payment = paymentInput.SelectedItem as string;
            var matches = operations.Orders.Where(order =>
                states.Contains(order.Status) &&
                order.Code.IndexOf(code, StringComparison.OrdinalIgnoreCase) >= 0 &&
                tableDisplay(order.Table).IndexOf(table, StringComparison.OrdinalIgnoreCase) >= 0 &&
                (statusInput.SelectedIndex <= 0 || order.Status == status) &&
                (paymentInput.SelectedIndex <= 0 || order.Payment == payment) &&
                (!dateInput.Checked || order.CreatedAt.Date == dateInput.Value.Date));
            var orders = (sortInput.SelectedIndex == 1
                ? matches.OrderBy(order => order.CreatedAt)
                : matches.OrderByDescending(order => order.CreatedAt)).ToList();

            resultLabel.Text = orders.Count == 0 ? "Không có đơn phù hợp" : orders.Count + " đơn mẫu";

            if (isHistory)
            {
                ShowHistory(orders);
                return;
            }

            ShowLane(pendingLane, pendingDetails, ActiveStates[0], orders);
            ShowLane(acceptedLane, acceptedDetails, ActiveStates[1], orders);
            ShowLane(preparingLane, preparingDetails, ActiveStates[2], orders);
            ShowLane(readyLane, readyDetails, ActiveStates[3], orders);
            ShowLane(servedLane, servedDetails, ActiveStates[4], orders);
        }

        private void ShowHistory(IReadOnlyList<PreviewOrder> orders)
        {
            historyList.BeginUpdate();
            try
            {
                historyList.Items.Clear();
                foreach (PreviewOrder order in orders)
                {
                    historyList.Items.Add(new ListViewItem(new[]
                    {
                        order.Code, tableDisplay(order.Table), order.Status, order.Payment, PreviewOrder.FormatAmount(order.Total),
                        order.CreatedAt.ToString("HH:mm dd/MM", PreviewOrder.Vietnamese)
                    }) { Tag = order });
                }
            }
            finally
            {
                historyList.EndUpdate();
            }

            historyEmpty.Visible = orders.Count == 0;
            historyList.Visible = orders.Count != 0;
            historyDetailsButton.Visible = orders.Count != 0;
            historyDetailsButton.Enabled = historyList.SelectedItems.Count == 1;
        }

        private void ShowLane(GroupBox lane, LinkLabel details, string status, IEnumerable<PreviewOrder> orders)
        {
            var laneOrders = orders.Where(order => order.Status == status).ToList();
            lane.Text = status + " · " + laneOrders.Count;
            details.Links.Clear();
            details.TabStop = laneOrders.Count != 0;

            if (laneOrders.Count == 0)
            {
                details.Text = "Chưa có đơn";
                FitLane((Panel)details.Parent, details);
                return;
            }

            const string detailLink = "Chi tiết đơn";
            var summary = new StringBuilder();
            var linkStarts = new List<int>(laneOrders.Count);
            foreach (PreviewOrder order in laneOrders)
            {
                if (summary.Length != 0)
                {
                    summary.AppendLine().AppendLine();
                }
                summary.Append(order.Code).Append("  ·  Bàn ").AppendLine(tableDisplay(order.Table));
                summary.AppendLine(order.Payment).AppendLine(PreviewOrder.FormatAmount(order.Total));
                linkStarts.Add(summary.Length);
                summary.Append(detailLink);
            }

            details.Text = summary.ToString();
            for (int index = 0; index < laneOrders.Count; index++)
            {
                details.Links.Add(linkStarts[index], detailLink.Length, laneOrders[index]);
            }
            FitLane((Panel)details.Parent, details);
        }

        private void laneViewport_SizeChanged(object sender, EventArgs e)
        {
            var viewport = (Panel)sender;
            FitLane(viewport, (LinkLabel)viewport.Controls[0]);
        }

        private static void FitLane(Panel viewport, LinkLabel details)
        {
            int width = Math.Max(50, viewport.ClientSize.Width - SystemInformation.VerticalScrollBarWidth);
            int height = TextRenderer.MeasureText(details.Text, details.Font, new Size(width, 0), TextFormatFlags.WordBreak).Height;
            details.Height = Math.Max(viewport.ClientSize.Height, height + 8);
        }

        private void laneDetails_LinkClicked(object sender, LinkLabelLinkClickedEventArgs e)
        {
            ShowOrderDetail((PreviewOrder)e.Link.LinkData);
        }

        private void historyList_SelectedIndexChanged(object sender, EventArgs e)
        {
            historyDetailsButton.Enabled = historyList.SelectedItems.Count == 1;
        }

        private void historyDetails_Click(object sender, EventArgs e)
        {
            if (historyList.SelectedItems.Count == 1)
            {
                ShowOrderDetail((PreviewOrder)historyList.SelectedItems[0].Tag);
            }
        }

        private void ShowOrderDetail(PreviewOrder order)
        {
            using (var dialog = new OrderDetailForm(order, operations, tableDisplay(order.Table)))
            {
                dialog.ShowDialog(FindForm());
            }
            RefreshOrders();
        }
    }
}
