using System.Drawing;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    partial class Form1
    {
        private TableLayoutPanel shell;
        private TableLayoutPanel navigationHost;
        private TreeView navigation;
        private Label brand;
        private Panel workspace;
        private TableLayoutPanel dashboardBody;
        private OrdersView ordersView;
        private TablesView tablesView;
        private CategoriesView categoriesView;
        private ProductsView productsView;
        private MenuOptionsView toppingsView;
        private SampleWorkspaceView sampleWorkspace;
        private GroupBox sectionCard;
        private Label sectionState;
        private TableLayoutPanel overview;
        private Label pageTitle;
        private Label previewStatus;
        private TableLayoutPanel metrics;
        private GroupBox revenueCard;
        private GroupBox cashCard;
        private GroupBox ordersCard;
        private GroupBox costCard;
        private GroupBox profitCard;
        private Label revenueValue;
        private Label cashValue;
        private Label ordersValue;
        private Label costValue;
        private Label profitValue;
        private TableLayoutPanel dashboardMiddle;
        private GroupBox trendCard;
        private Panel revenueTrend;
        private GroupBox operationsCard;
        private Label operationsState;
        private GroupBox recentOrdersCard;
        private Label recentOrdersState;

        private void InitializeComponent()
        {
            TreeNode dashboardNode = new TreeNode("Bảng điều khiển");
            TreeNode overviewGroupNode = new TreeNode("Tổng quan", new TreeNode[]
            {
                dashboardNode
            });
            TreeNode posNode = new TreeNode("Bán tại quầy");
            TreeNode ordersNode = new TreeNode("Đơn hàng");
            TreeNode tablesNode = new TreeNode("Quản lý bàn");
            TreeNode qrNode = new TreeNode("Mã QR");
            TreeNode salesGroupNode = new TreeNode("Bán hàng", new TreeNode[]
            {
                posNode, ordersNode, tablesNode, qrNode
            });
            TreeNode productsNode = new TreeNode("Đồ uống");
            TreeNode categoriesNode = new TreeNode("Danh mục");
            TreeNode toppingsNode = new TreeNode("Topping");
            TreeNode recipesNode = new TreeNode("Công thức");
            TreeNode menuGroupNode = new TreeNode("Thực đơn", new TreeNode[]
            {
                productsNode, categoriesNode, toppingsNode, recipesNode
            });
            TreeNode ingredientsNode = new TreeNode("Nguyên liệu");
            TreeNode suppliersNode = new TreeNode("Nhà cung cấp");
            TreeNode purchasesNode = new TreeNode("Phiếu nhập");
            TreeNode stockMovementsNode = new TreeNode("Biến động kho");
            TreeNode inventoryGroupNode = new TreeNode("Kho", new TreeNode[]
            {
                ingredientsNode, suppliersNode, purchasesNode, stockMovementsNode
            });
            TreeNode invoicesNode = new TreeNode("Hóa đơn");
            TreeNode cashReceiptsNode = new TreeNode("Phiếu thu");
            TreeNode cashPaymentsNode = new TreeNode("Phiếu chi");
            TreeNode expensesNode = new TreeNode("Chi phí");
            TreeNode accountingGroupNode = new TreeNode("Kế toán", new TreeNode[]
            {
                invoicesNode, cashReceiptsNode, cashPaymentsNode, expensesNode
            });
            TreeNode revenueNode = new TreeNode("Doanh thu");
            TreeNode costOfGoodsNode = new TreeNode("Giá vốn");
            TreeNode profitNode = new TreeNode("Lợi nhuận");
            TreeNode inventoryReportNode = new TreeNode("Tồn kho");
            TreeNode reportsGroupNode = new TreeNode("Báo cáo", new TreeNode[]
            {
                revenueNode, costOfGoodsNode, profitNode, inventoryReportNode
            });
            TreeNode employeesNode = new TreeNode("Danh sách nhân viên");
            TreeNode settingsNode = new TreeNode("Cài đặt");
            TreeNode systemGroupNode = new TreeNode("Hệ thống", new TreeNode[]
            {
                employeesNode, settingsNode
            });
            this.shell = new TableLayoutPanel();
            this.navigationHost = new TableLayoutPanel();
            this.navigation = new TreeView();
            this.brand = new Label();
            this.workspace = new Panel();
            this.dashboardBody = new TableLayoutPanel();
            this.ordersView = new OrdersView();
            this.tablesView = new TablesView();
            this.categoriesView = new CategoriesView();
            this.productsView = new ProductsView();
            this.toppingsView = new MenuOptionsView();
            this.sampleWorkspace = new SampleWorkspaceView();
            this.sectionCard = new GroupBox();
            this.sectionState = new Label();
            this.overview = new TableLayoutPanel();
            this.pageTitle = new Label();
            this.previewStatus = new Label();
            this.metrics = new TableLayoutPanel();
            this.revenueCard = new GroupBox();
            this.cashCard = new GroupBox();
            this.ordersCard = new GroupBox();
            this.costCard = new GroupBox();
            this.profitCard = new GroupBox();
            this.revenueValue = new Label();
            this.cashValue = new Label();
            this.ordersValue = new Label();
            this.costValue = new Label();
            this.profitValue = new Label();
            this.dashboardMiddle = new TableLayoutPanel();
            this.trendCard = new GroupBox();
            this.revenueTrend = new Panel();
            this.operationsCard = new GroupBox();
            this.operationsState = new Label();
            this.recentOrdersCard = new GroupBox();
            this.recentOrdersState = new Label();
            this.shell.SuspendLayout();
            this.navigationHost.SuspendLayout();
            this.workspace.SuspendLayout();
            this.dashboardBody.SuspendLayout();
            this.sectionCard.SuspendLayout();
            this.overview.SuspendLayout();
            this.metrics.SuspendLayout();
            this.revenueCard.SuspendLayout();
            this.cashCard.SuspendLayout();
            this.ordersCard.SuspendLayout();
            this.costCard.SuspendLayout();
            this.profitCard.SuspendLayout();
            this.recentOrdersCard.SuspendLayout();
            this.SuspendLayout();

            this.shell.ColumnCount = 2;
            this.shell.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 218F));
            this.shell.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.shell.Controls.Add(this.navigationHost, 0, 0);
            this.shell.Controls.Add(this.overview, 1, 0);
            this.shell.Dock = DockStyle.Fill;
            this.shell.Name = "shell";
            this.shell.RowCount = 1;
            this.shell.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            this.navigationHost.BackColor = Color.White;
            this.navigationHost.ColumnCount = 1;
            this.navigationHost.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.navigationHost.Controls.Add(this.brand, 0, 0);
            this.navigationHost.Controls.Add(this.navigation, 0, 1);
            this.navigationHost.Dock = DockStyle.Fill;
            this.navigationHost.Margin = new Padding(0);
            this.navigationHost.Name = "navigationHost";
            this.navigationHost.Padding = new Padding(12, 10, 8, 9);
            this.navigationHost.RowCount = 2;
            this.navigationHost.RowStyles.Add(new RowStyle(SizeType.Absolute, 55F));
            this.navigationHost.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            this.brand.Dock = DockStyle.Fill;
            this.brand.Font = new Font("Georgia", 17F, FontStyle.Bold);
            this.brand.Margin = new Padding(4, 0, 0, 7);
            this.brand.Name = "brand";
            this.brand.Text = "Biển Cà Phê";
            this.brand.TextAlign = ContentAlignment.MiddleLeft;

            dashboardNode.Name = "dashboard";
            overviewGroupNode.Name = "overviewGroup";
            posNode.Name = "pos";
            ordersNode.Name = "orders";
            tablesNode.Name = "tables";
            qrNode.Name = "qr";
            salesGroupNode.Name = "salesGroup";
            productsNode.Name = "products";
            categoriesNode.Name = "categories";
            toppingsNode.Name = "toppings";
            recipesNode.Name = "recipes";
            menuGroupNode.Name = "menuGroup";
            ingredientsNode.Name = "ingredients";
            suppliersNode.Name = "suppliers";
            purchasesNode.Name = "purchases";
            stockMovementsNode.Name = "stockMovements";
            inventoryGroupNode.Name = "inventoryGroup";
            invoicesNode.Name = "invoices";
            cashReceiptsNode.Name = "cashReceipts";
            cashPaymentsNode.Name = "cashPayments";
            expensesNode.Name = "expenses";
            accountingGroupNode.Name = "accountingGroup";
            revenueNode.Name = "revenue";
            costOfGoodsNode.Name = "costOfGoods";
            profitNode.Name = "profit";
            inventoryReportNode.Name = "inventoryReport";
            reportsGroupNode.Name = "reportsGroup";
            employeesNode.Name = "employees";
            settingsNode.Name = "settings";
            systemGroupNode.Name = "systemGroup";
            this.navigation.AccessibleName = "Các phân hệ quản lý";
            this.navigation.BorderStyle = BorderStyle.None;
            this.navigation.Dock = DockStyle.Fill;
            this.navigation.DrawMode = TreeViewDrawMode.OwnerDrawText;
            this.navigation.ForeColor = Color.FromArgb(62, 39, 35);
            this.navigation.FullRowSelect = true;
            this.navigation.HideSelection = false;
            this.navigation.Indent = 15;
            this.navigation.ItemHeight = 32;
            this.navigation.Margin = new Padding(0);
            this.navigation.Name = "navigation";
            this.navigation.Nodes.AddRange(new TreeNode[]
            {
                overviewGroupNode,
                salesGroupNode,
                menuGroupNode,
                inventoryGroupNode,
                accountingGroupNode,
                reportsGroupNode,
                systemGroupNode
            });
            this.navigation.ShowLines = false;
            this.navigation.ShowPlusMinus = false;
            this.navigation.BeforeCollapse += new System.Windows.Forms.TreeViewCancelEventHandler(this.navigation_BeforeCollapse);
            this.navigation.AfterSelect += new System.Windows.Forms.TreeViewEventHandler(this.navigation_AfterSelect);
            this.navigation.DrawNode += new System.Windows.Forms.DrawTreeNodeEventHandler(this.navigation_DrawNode);

            this.workspace.Controls.Add(this.dashboardBody);
            this.workspace.Controls.Add(this.ordersView);
            this.workspace.Controls.Add(this.tablesView);
            this.workspace.Controls.Add(this.categoriesView);
            this.workspace.Controls.Add(this.productsView);
            this.workspace.Controls.Add(this.toppingsView);
            this.workspace.Controls.Add(this.sampleWorkspace);
            this.workspace.Controls.Add(this.sectionCard);
            this.workspace.Dock = DockStyle.Fill;
            this.workspace.Margin = new Padding(0);
            this.workspace.Name = "workspace";

            this.dashboardBody.ColumnCount = 1;
            this.dashboardBody.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.dashboardBody.Controls.Add(this.metrics, 0, 0);
            this.dashboardBody.Controls.Add(this.dashboardMiddle, 0, 1);
            this.dashboardBody.Controls.Add(this.recentOrdersCard, 0, 2);
            this.dashboardBody.Dock = DockStyle.Fill;
            this.dashboardBody.Margin = new Padding(0);
            this.dashboardBody.Name = "dashboardBody";
            this.dashboardBody.RowCount = 3;
            this.dashboardBody.RowStyles.Add(new RowStyle(SizeType.Absolute, 102F));
            this.dashboardBody.RowStyles.Add(new RowStyle(SizeType.Percent, 62F));
            this.dashboardBody.RowStyles.Add(new RowStyle(SizeType.Percent, 38F));

            this.dashboardMiddle.ColumnCount = 2;
            this.dashboardMiddle.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 60F));
            this.dashboardMiddle.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 40F));
            this.dashboardMiddle.Controls.Add(this.trendCard, 0, 0);
            this.dashboardMiddle.Controls.Add(this.operationsCard, 1, 0);
            this.dashboardMiddle.Dock = DockStyle.Fill;
            this.dashboardMiddle.Margin = new Padding(0);
            this.dashboardMiddle.Name = "dashboardMiddle";
            this.dashboardMiddle.RowCount = 1;
            this.dashboardMiddle.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            this.trendCard.BackColor = Color.White;
            this.trendCard.Controls.Add(this.revenueTrend);
            this.trendCard.Dock = DockStyle.Fill;
            this.trendCard.Margin = new Padding(4, 5, 4, 3);
            this.trendCard.Name = "trendCard";
            this.trendCard.Padding = new Padding(8, 5, 8, 6);
            this.trendCard.Text = "Doanh thu thuần · 7 ngày mẫu";

            this.revenueTrend.Dock = DockStyle.Fill;
            this.revenueTrend.Name = "revenueTrend";
            this.revenueTrend.Paint += new PaintEventHandler(this.revenueTrend_Paint);
            this.revenueTrend.Resize += new System.EventHandler(this.revenueTrend_Resize);
            this.revenueTrend.AccessibleName = "Doanh thu thuần theo ngày";

            this.operationsCard.BackColor = Color.White;
            this.operationsCard.Controls.Add(this.operationsState);
            this.operationsCard.Dock = DockStyle.Fill;
            this.operationsCard.Margin = new Padding(4, 5, 4, 3);
            this.operationsCard.Name = "operationsCard";
            this.operationsCard.Text = "Bàn và cảnh báo kho";

            this.operationsState.Dock = DockStyle.Fill;
            this.operationsState.ForeColor = Color.FromArgb(86, 72, 61);
            this.operationsState.Name = "operationsState";
            this.operationsState.Padding = new Padding(12, 0, 8, 0);
            this.operationsState.TextAlign = ContentAlignment.MiddleLeft;

            this.ordersView.Dock = DockStyle.Fill;
            this.ordersView.Name = "ordersView";
            this.ordersView.Visible = false;

            this.tablesView.Dock = DockStyle.Fill;
            this.tablesView.Name = "tablesView";
            this.tablesView.Visible = false;

            this.categoriesView.Dock = DockStyle.Fill;
            this.categoriesView.Name = "categoriesView";
            this.categoriesView.Visible = false;

            this.productsView.Dock = DockStyle.Fill;
            this.productsView.Name = "productsView";
            this.productsView.Visible = false;

            this.toppingsView.Dock = DockStyle.Fill;
            this.toppingsView.Name = "toppingsView";
            this.toppingsView.Visible = false;

            this.sampleWorkspace.Dock = DockStyle.Fill;
            this.sampleWorkspace.Name = "sampleWorkspace";
            this.sampleWorkspace.Visible = false;

            this.sectionCard.BackColor = Color.White;
            this.sectionCard.Controls.Add(this.sectionState);
            this.sectionCard.Dock = DockStyle.Top;
            this.sectionCard.Height = 146;
            this.sectionCard.Name = "sectionCard";
            this.sectionCard.Text = "Trạng thái phân hệ";
            this.sectionCard.Visible = false;

            this.sectionState.Dock = DockStyle.Fill;
            this.sectionState.ForeColor = Color.FromArgb(109, 96, 88);
            this.sectionState.Name = "sectionState";
            this.sectionState.TextAlign = ContentAlignment.MiddleCenter;

            this.overview.AutoScroll = true;
            this.overview.BackColor = Color.FromArgb(251, 248, 243);
            this.overview.ColumnCount = 1;
            this.overview.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.overview.Controls.Add(this.pageTitle, 0, 0);
            this.overview.Controls.Add(this.previewStatus, 0, 1);
            this.overview.Controls.Add(this.workspace, 0, 2);
            this.overview.Dock = DockStyle.Fill;
            this.overview.Margin = new Padding(0);
            this.overview.Name = "overview";
            this.overview.Padding = new Padding(24, 20, 24, 22);
            this.overview.RowCount = 3;
            this.overview.RowStyles.Add(new RowStyle(SizeType.Absolute, 49F));
            this.overview.RowStyles.Add(new RowStyle(SizeType.Absolute, 36F));
            this.overview.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            this.pageTitle.Dock = DockStyle.Fill;
            this.pageTitle.Font = new Font("Segoe UI", 24F, FontStyle.Bold);
            this.pageTitle.Name = "pageTitle";
            this.pageTitle.Text = "Tổng quan";
            this.pageTitle.TextAlign = ContentAlignment.MiddleLeft;

            this.previewStatus.Dock = DockStyle.Fill;
            this.previewStatus.ForeColor = Color.FromArgb(109, 96, 88);
            this.previewStatus.Name = "previewStatus";
            this.previewStatus.Text = "Bản xem trước giao diện quản lý";
            this.previewStatus.TextAlign = ContentAlignment.MiddleLeft;

            this.metrics.ColumnCount = 5;
            this.metrics.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 20F));
            this.metrics.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 20F));
            this.metrics.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 20F));
            this.metrics.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 20F));
            this.metrics.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 20F));
            this.metrics.Controls.Add(this.revenueCard, 0, 0);
            this.metrics.Controls.Add(this.cashCard, 1, 0);
            this.metrics.Controls.Add(this.ordersCard, 2, 0);
            this.metrics.Controls.Add(this.costCard, 3, 0);
            this.metrics.Controls.Add(this.profitCard, 4, 0);
            this.metrics.Dock = DockStyle.Fill;
            this.metrics.Margin = new Padding(0);
            this.metrics.Name = "metrics";
            this.metrics.RowCount = 1;
            this.metrics.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            this.revenueCard.BackColor = Color.FromArgb(62, 39, 35);
            this.revenueCard.Controls.Add(this.revenueValue);
            this.revenueCard.Dock = DockStyle.Fill;
            this.revenueCard.ForeColor = Color.White;
            this.revenueCard.Margin = new Padding(4, 6, 4, 10);
            this.revenueCard.Name = "revenueCard";
            this.revenueCard.Text = "Doanh thu ghi nhận";

            this.revenueValue.Dock = DockStyle.Fill;
            this.revenueValue.Font = new Font("Segoe UI", 20F, FontStyle.Bold);
            this.revenueValue.Name = "revenueValue";
            this.revenueValue.Padding = new Padding(10, 0, 0, 0);
            this.revenueValue.Text = "—";
            this.revenueValue.TextAlign = ContentAlignment.MiddleLeft;

            this.cashCard.BackColor = Color.White;
            this.cashCard.Controls.Add(this.cashValue);
            this.cashCard.Dock = DockStyle.Fill;
            this.cashCard.ForeColor = Color.FromArgb(62, 39, 35);
            this.cashCard.Margin = new Padding(4, 6, 4, 10);
            this.cashCard.Name = "cashCard";
            this.cashCard.Text = "Tiền thực thu";

            this.cashValue.Dock = DockStyle.Fill;
            this.cashValue.Font = new Font("Segoe UI", 20F, FontStyle.Bold);
            this.cashValue.Name = "cashValue";
            this.cashValue.Padding = new Padding(10, 0, 0, 0);
            this.cashValue.Text = "—";
            this.cashValue.TextAlign = ContentAlignment.MiddleLeft;

            this.ordersCard.BackColor = Color.White;
            this.ordersCard.Controls.Add(this.ordersValue);
            this.ordersCard.Dock = DockStyle.Fill;
            this.ordersCard.ForeColor = Color.FromArgb(62, 39, 35);
            this.ordersCard.Margin = new Padding(4, 6, 4, 10);
            this.ordersCard.Name = "ordersCard";
            this.ordersCard.Text = "Số đơn hàng";

            this.ordersValue.Dock = DockStyle.Fill;
            this.ordersValue.Font = new Font("Segoe UI", 20F, FontStyle.Bold);
            this.ordersValue.Name = "ordersValue";
            this.ordersValue.Padding = new Padding(10, 0, 0, 0);
            this.ordersValue.Text = "—";
            this.ordersValue.TextAlign = ContentAlignment.MiddleLeft;

            this.costCard.BackColor = Color.White;
            this.costCard.Controls.Add(this.costValue);
            this.costCard.Dock = DockStyle.Fill;
            this.costCard.ForeColor = Color.FromArgb(62, 39, 35);
            this.costCard.Margin = new Padding(4, 6, 4, 10);
            this.costCard.Name = "costCard";
            this.costCard.Text = "Giá vốn hàng bán";

            this.costValue.Dock = DockStyle.Fill;
            this.costValue.Font = new Font("Segoe UI", 20F, FontStyle.Bold);
            this.costValue.Name = "costValue";
            this.costValue.Padding = new Padding(10, 0, 0, 0);
            this.costValue.Text = "—";
            this.costValue.TextAlign = ContentAlignment.MiddleLeft;

            this.profitCard.BackColor = Color.White;
            this.profitCard.Controls.Add(this.profitValue);
            this.profitCard.Dock = DockStyle.Fill;
            this.profitCard.ForeColor = Color.FromArgb(62, 39, 35);
            this.profitCard.Margin = new Padding(4, 6, 4, 10);
            this.profitCard.Name = "profitCard";
            this.profitCard.Text = "Lợi nhuận gộp";

            this.profitValue.Dock = DockStyle.Fill;
            this.profitValue.Font = new Font("Segoe UI", 20F, FontStyle.Bold);
            this.profitValue.Name = "profitValue";
            this.profitValue.Padding = new Padding(10, 0, 0, 0);
            this.profitValue.Text = "—";
            this.profitValue.TextAlign = ContentAlignment.MiddleLeft;

            this.recentOrdersCard.BackColor = Color.White;
            this.recentOrdersCard.Controls.Add(this.recentOrdersState);
            this.recentOrdersCard.Dock = DockStyle.Fill;
            this.recentOrdersCard.Margin = new Padding(4, 8, 4, 0);
            this.recentOrdersCard.Name = "recentOrdersCard";
            this.recentOrdersCard.Text = "Đơn gần đây";

            this.recentOrdersState.Dock = DockStyle.Fill;
            this.recentOrdersState.ForeColor = Color.FromArgb(109, 96, 88);
            this.recentOrdersState.Name = "recentOrdersState";
            this.recentOrdersState.Text = "Chưa có đơn để hiển thị";
            this.recentOrdersState.Padding = new Padding(12, 0, 8, 0);
            this.recentOrdersState.TextAlign = ContentAlignment.MiddleLeft;

            this.AutoScaleMode = AutoScaleMode.Dpi;
            this.AutoScaleDimensions = new SizeF(96F, 96F);
            this.BackColor = Color.FromArgb(251, 248, 243);
            this.ClientSize = new Size(1140, 660);
            this.Controls.Add(this.shell);
            this.Font = new Font("Segoe UI", 10F);
            this.ForeColor = Color.FromArgb(62, 39, 35);
            this.MinimumSize = new Size(950, 500);
            this.Name = "Form1";
            this.StartPosition = FormStartPosition.CenterScreen;
            this.Text = "Biển Cà Phê — Quản lý";
            this.recentOrdersCard.ResumeLayout(false);
            this.profitCard.ResumeLayout(false);
            this.costCard.ResumeLayout(false);
            this.ordersCard.ResumeLayout(false);
            this.cashCard.ResumeLayout(false);
            this.revenueCard.ResumeLayout(false);
            this.metrics.ResumeLayout(false);
            this.overview.ResumeLayout(false);
            this.sectionCard.ResumeLayout(false);
            this.dashboardBody.ResumeLayout(false);
            this.workspace.ResumeLayout(false);
            this.navigationHost.ResumeLayout(false);
            this.shell.ResumeLayout(false);
            this.ResumeLayout(false);
        }
    }
}
