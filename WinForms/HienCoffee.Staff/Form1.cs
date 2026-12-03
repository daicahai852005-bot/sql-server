using System;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public partial class Form1 : Form
    {
        private readonly SampleOperations operations;

        public Form1()
        {
            InitializeComponent();
            var catalog = new MenuPreviewCatalog();
            operations = new SampleOperations(catalog);
            tablesView.BindOrders(operations.Orders);
            ordersView.BindOperations(operations, tablesView.DisplayCode);
            categoriesView.BindMenu(catalog);
            productsView.BindMenu(catalog);
            toppingsView.BindOptions(catalog.Toppings, false);
            navigation.ExpandAll();
            navigation.SelectedNode = navigation.Nodes["overviewGroup"].Nodes["dashboard"];
        }

        protected override void OnShown(System.EventArgs e)
        {
            base.OnShown(e);
            navigation.TopNode = navigation.Nodes[0];
        }

        private void navigation_BeforeCollapse(object sender, TreeViewCancelEventArgs e)
        {
            e.Cancel = true;
        }

        private void navigation_AfterSelect(object sender, TreeViewEventArgs e)
        {
            if (operations == null || e.Node.Parent == null)
            {
                return;
            }

            bool showDashboard = e.Node.Name == "dashboard";
            bool showOrders = e.Node.Name == "orders";
            bool showQr = e.Node.Name == "qr";
            bool showTables = e.Node.Name == "tables" || showQr;
            bool showCategories = e.Node.Name == "categories";
            bool showProducts = e.Node.Name == "products";
            bool showToppings = e.Node.Name == "toppings";
            SamplePage samplePage = operations.Page(e.Node.Name);

            pageTitle.Text = showDashboard ? "Tổng quan" : e.Node.Text;
            switch (e.Node.Name)
            {
                case "dashboard":
                    previewStatus.Text = "Dữ liệu mẫu ngày " + SampleOperations.Day.ToString("dd/MM/yyyy");
                    break;
                case "orders":
                    previewStatus.Text = "Theo dõi đơn tại quán · Dữ liệu mẫu";
                    break;
                case "qr":
                    previewStatus.Text = "Theo dõi phiên và thẻ QR · Dữ liệu mẫu";
                    break;
                case "tables":
                    previewStatus.Text = "Theo dõi trạng thái bàn và phiên phục vụ · Dữ liệu mẫu";
                    break;
                case "products":
                    previewStatus.Text = "Giá bán, ảnh, kích cỡ và topping · Dữ liệu mẫu";
                    break;
                case "toppings":
                    previewStatus.Text = "Giá bán và trạng thái topping · Dữ liệu mẫu";
                    break;
                case "categories":
                    previewStatus.Text = "Tìm kiếm, chỉnh sửa và quản lý trạng thái · Dữ liệu mẫu";
                    break;
                default:
                    previewStatus.Text = samplePage?.Description ?? "Bản xem trước giao diện quản lý";
                    break;
            }

            dashboardBody.Visible = showDashboard;
            if (showDashboard) RefreshDashboard();
            ordersView.Visible = showOrders;
            if (showOrders) ordersView.RefreshOrders();
            tablesView.Visible = showTables;
            if (showTables)
            {
                tablesView.SetQrMode(showQr);
            }

            categoriesView.Visible = showCategories;
            productsView.Visible = showProducts;
            if (showProducts)
            {
                productsView.ReloadCatalog();
            }

            toppingsView.Visible = showToppings;
            sampleWorkspace.Visible = samplePage != null;
            if (samplePage != null)
            {
                sampleWorkspace.BindPage(e.Node.Name, samplePage);
            }
            sectionCard.Visible = samplePage == null && !showDashboard && !showOrders && !showTables && !showCategories && !showProducts && !showToppings;

            if (sectionCard.Visible)
            {
                sectionState.Text = e.Node.Name == "pos" || e.Node.Name == "settings"
                    ? "Phân hệ chưa mở."
                    : "Giao diện phân hệ này chưa được dựng trên WinForms.";
            }
        }

        private void RefreshDashboard()
        {
            string[] values = operations.DashboardValues();
            revenueValue.Text = values[0];
            cashValue.Text = values[1];
            ordersValue.Text = values[2];
            costValue.Text = values[3];
            profitValue.Text = values[4];
            recentOrdersState.Text = string.Join(Environment.NewLine, operations.Orders.OrderByDescending(order => order.CreatedAt)
                .Take(3).Select(order => order.Code + "  ·  Bàn " + tablesView.DisplayCode(order.Table) + "  ·  " + order.Status +
                    "  ·  " + PreviewOrder.FormatAmount(order.Total)));
            int activeOrders = operations.Orders.Count(order => order.Status != "Hoàn thành" && order.Status != "Đã hủy");
            operationsState.Text = tablesView.SessionSummary() + Environment.NewLine + "Đơn đang xử lý: " + activeOrders +
                Environment.NewLine + operations.StockAlert();
            revenueTrend.Invalidate();
        }

        private void revenueTrend_Resize(object sender, EventArgs e)
        {
            revenueTrend.Invalidate();
        }

        private void revenueTrend_Paint(object sender, PaintEventArgs e)
        {
            if (operations == null || revenueTrend.ClientSize.Width < 50 || revenueTrend.ClientSize.Height < 42)
            {
                return;
            }

            var days = operations.RecentRevenue();
            long scale = Math.Max(1, days.Max(day => Math.Abs(day.Value)));
            int slot = (revenueTrend.ClientSize.Width - 8) / days.Length;
            int bottom = revenueTrend.ClientSize.Height - Font.Height - 4;
            bool signed = days.Any(day => day.Value < 0);
            int baseline = signed ? (bottom + Font.Height) / 2 : bottom;
            int amplitude = Math.Max(1, signed ? bottom - baseline : baseline - Font.Height - 4);
            var dateAlignment = TextFormatFlags.HorizontalCenter | TextFormatFlags.SingleLine;
            using (var bar = new SolidBrush(Color.FromArgb(122, 82, 57)))
            using (var negative = new SolidBrush(Color.FromArgb(135, 68, 53)))
            using (var line = new Pen(Color.FromArgb(232, 220, 210)))
            {
                e.Graphics.DrawLine(line, 4, baseline, 4 + slot * days.Length, baseline);
                for (int index = 0; index < days.Length; index++)
                {
                    int left = 4 + slot * index;
                    long value = days[index].Value;
                    int height = value == 0 ? 0 : Math.Max(1, (int)(Math.Abs((double)value) * amplitude / scale));
                    int top = value < 0 ? baseline : baseline - height;
                    e.Graphics.FillRectangle(value < 0 ? negative : bar, left + slot / 3, top, Math.Max(1, slot / 3), height);
                    TextRenderer.DrawText(e.Graphics, days[index].Key.ToString("dd/MM"), Font,
                        new Rectangle(left, bottom + 3, slot, Font.Height), operationsState.ForeColor, dateAlignment);
                    if (height > 0)
                    {
                        TextRenderer.DrawText(e.Graphics, value.ToString("N0", PreviewOrder.Vietnamese), Font,
                            new Rectangle(left, Math.Max(0, Math.Min(baseline - Font.Height, top - Font.Height)), slot, Font.Height),
                            ForeColor, dateAlignment | TextFormatFlags.EndEllipsis);
                    }
                }
            }
        }

        private void navigation_DrawNode(object sender, DrawTreeNodeEventArgs e)
        {
            bool selected = (e.State & TreeNodeStates.Selected) != 0;
            bool activeSection = selected && e.Node.Parent != null;
            var rowBounds = new Rectangle(e.Bounds.Left, e.Bounds.Top,
                navigation.ClientSize.Width - e.Bounds.Left, e.Bounds.Height);

            Color background = activeSection ? Color.FromArgb(244, 232, 220) : navigation.BackColor;
            using (var brush = new SolidBrush(background))
            {
                e.Graphics.FillRectangle(brush, rowBounds);
            }

            Color foreground = e.Node.Parent == null ? Color.FromArgb(109, 96, 88) : navigation.ForeColor;
            TextRenderer.DrawText(e.Graphics, e.Node.Text, navigation.Font, rowBounds, foreground,
                TextFormatFlags.Left | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine | TextFormatFlags.EndEllipsis);

            if (selected && navigation.Focused)
            {
                ControlPaint.DrawFocusRectangle(e.Graphics, rowBounds, foreground, background);
            }
        }
    }
}
